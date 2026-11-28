import * as z from "zod";
import {
  toolSchemas,
  UiBlockSchema,
  type EvalCheck,
  type EvalVerdict,
  type UiBlock,
  type Usage,
} from "@/lib/schema";
import type { RunLedgerSnapshot } from "./ledger";
import { resultFacts } from "./results";

// eval://engineering-standards as a pure function over the run (D-004, amended by D-019). No model
// call, no clock, no network: the same inputs give the same four checks, which is what lets the
// interface show a verdict that can actually fail.

export type EvaluatorInput = {
  readonly blocks: readonly UiBlock[];
  // The model's prose, accumulated from `text-delta`. The one part of the answer the model authors,
  // which is why `grounding` judges it rather than a block's own ids (D-019).
  readonly text: string;
  readonly ledger: RunLedgerSnapshot;
  readonly usage: Usage;
  // Read from the config by the caller, never chosen here, so the limit a check reports against is
  // the limit the call was made with.
  readonly limits: { readonly maxSteps: number; readonly maxOutputTokens: number };
};

export type EvaluatorResult = {
  readonly checks: readonly EvalCheck[];
  readonly verdict: EvalVerdict;
};

// `[adr-003]`: the citation form the system prompt asks for (spec 04 section 10, instruction 4).
// The inner pattern is IdSchema's, so an id the corpus could not hold is not read as a citation.
const CITATION = /\[([a-z][a-z0-9-]*)\]/g;

export function citedIds(text: string): readonly string[] {
  return [...new Set([...text.matchAll(CITATION)].map((match) => match[1] ?? ""))].filter(
    (id) => id !== "",
  );
}

/** Every content id a tool returned in this run, from the ledger's own outputs. */
export function returnedIds(ledger: RunLedgerSnapshot): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const entry of ledger) {
    if (!entry.ok) continue;
    const facts = resultFacts(entry.tool, entry.output);
    for (const id of facts?.sourceIds ?? []) ids.add(id);
  }
  return ids;
}

function firstFailure(error: z.ZodError): string {
  const issue = error.issues[0];
  if (issue === undefined) return "an unnamed path";
  const where = issue.path.length === 0 ? "the value itself" : issue.path.join(".");
  return `${where}: ${issue.message}`;
}

function schemaCheck(input: EvaluatorInput): EvalCheck {
  let outputs = 0;
  for (const entry of input.ledger) {
    if (!entry.ok) continue;
    outputs += 1;
    const parsed = toolSchemas[entry.tool].output.safeParse(entry.output);
    if (!parsed.success) {
      return {
        name: "schema",
        pass: false,
        detail: `${entry.tool}'s output failed its schema at ${firstFailure(parsed.error)}`,
      };
    }
  }
  for (const block of input.blocks) {
    const parsed = UiBlockSchema.safeParse(block);
    if (!parsed.success) {
      return {
        name: "schema",
        pass: false,
        detail: `a ${block.block} block failed its schema at ${firstFailure(parsed.error)}`,
      };
    }
  }
  return {
    name: "schema",
    pass: true,
    detail: `${String(outputs)} tool outputs and ${String(input.blocks.length)} blocks re-parsed`,
  };
}

function groundingCheck(input: EvaluatorInput): EvalCheck {
  const cited = citedIds(input.text);
  const returned = returnedIds(input.ledger);
  const unreturned = cited.filter((id) => !returned.has(id));

  if (unreturned.length > 0) {
    return {
      name: "grounding",
      pass: false,
      detail: `cited ${cited.join(", ")}; ${unreturned.join(", ")} was not returned in this run`,
    };
  }
  if (returned.size > 0 && cited.length === 0) {
    return {
      name: "grounding",
      pass: false,
      detail: `${String(returned.size)} ids were returned and the text cites none of them`,
    };
  }
  return {
    name: "grounding",
    pass: true,
    detail:
      cited.length === 0
        ? "nothing was retrieved and nothing is cited"
        : `every cited id was returned: ${cited.join(", ")}`,
  };
}

function toolUseCheck(input: EvaluatorInput): EvalCheck {
  // A contact run has no retrieval and no `tool-result` of its own: the draft is validated, the
  // adapter raises `approval-request`, and the human decides afterwards (D-018). Counting only tool
  // results would call that run ungrounded, which would be a lie about a run that did what it was
  // asked to do (spec 04, section 6).
  const retrievals = input.ledger.filter(
    (entry) => entry.ok && entry.tool !== "contact_dispatch",
  ).length;
  const contactDraft = input.ledger.some((entry) => entry.ok && entry.tool === "contact_dispatch");

  if (retrievals > 0) {
    return { name: "tool-use", pass: true, detail: `${String(retrievals)} tool results` };
  }
  if (contactDraft) {
    return {
      name: "tool-use",
      pass: true,
      detail: "the contact call is awaiting approval and no retrieval ran",
    };
  }
  return { name: "tool-use", pass: false, detail: "no tool returned anything in this run" };
}

function completionCheck(input: EvaluatorInput): EvalCheck {
  const { finishReason, steps, outputTokens } = input.usage;
  const { maxSteps, maxOutputTokens } = input.limits;
  const reasons: string[] = [];

  if (finishReason !== "stop") reasons.push(`the run stopped on '${finishReason}'`);
  if (steps >= maxSteps) {
    reasons.push(`steps reached the limit of ${String(maxSteps)}`);
  }
  if (outputTokens !== null && outputTokens >= maxOutputTokens) {
    reasons.push(`output tokens reached the limit of ${String(maxOutputTokens)}`);
  }

  const tokens =
    outputTokens === null
      ? "the output token count was missing"
      : `${String(outputTokens)} of ${String(maxOutputTokens)} output tokens`;
  const counted = `${String(steps)} of ${String(maxSteps)} steps, ${tokens}`;

  return reasons.length > 0
    ? { name: "completion", pass: false, detail: `${reasons.join("; ")} (${counted})` }
    : { name: "completion", pass: true, detail: `finished on '${finishReason}' with ${counted}` };
}

export function evaluate(input: EvaluatorInput): EvaluatorResult {
  const checks: readonly EvalCheck[] = [
    schemaCheck(input),
    groundingCheck(input),
    toolUseCheck(input),
    completionCheck(input),
  ];

  const toolUse = checks.find((check) => check.name === "tool-use");
  const verdict: EvalVerdict =
    toolUse?.pass === false
      ? "ungrounded"
      : checks.every((check) => check.pass)
        ? "verified"
        : "failed";

  return { checks, verdict };
}
