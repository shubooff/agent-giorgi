import type * as z from "zod";
import {
  AnswerCardSchema,
  toolSchemas,
  type EvalCheck,
  type EvalCheckName,
  type Verdict,
} from "@/lib/schema";
import type { RunLedgerSnapshot } from "./ledger";
import type { Evaluate, EvaluateInput } from "./live-adapter";
import { resultFacts } from "./results";

// S-3 · `eval://engineering-standards` (spec 04 section 6, D-004 as amended by D-019), ported from
// `archive/a-agent-runtime`. A pure function over what the run did: no model call, no clock, no
// network, so the same run gives the same four checks, and each of them can fail on a run a real
// model can produce (rule 24).
//
// Two changes from the archive. The completion check judges each step against the per-step token
// limit and reads the finish reasons, instead of comparing the run's total output with a per-step
// limit (finding R3). And the input is the adapter's seam (`cards`, `text`, `ledger`, `steps`,
// `final`), with the config's limits added by `createEvaluate` in the route, never chosen here.
//
// Every `detail` is built by this code from counts, finish reasons and content ids, never from the
// model's prose or a provider's text, and is capped to the event's 300 characters (spec 04 3.5).

export type EvaluatorLimits = { readonly maxSteps: number; readonly maxOutputTokens: number };

export type EvaluatorInput = EvaluateInput & { readonly limits: EvaluatorLimits };

export type EvaluatorResult = { readonly checks: EvalCheck[]; readonly verdict: Verdict };

const DETAIL_MAX = 300;

// `[project-checkout]`: the citation form the system prompt asks for (spec 04 section 10,
// instruction 4). Only a content id is a citation (correctness 4 of the review of batch b-19): the
// about item's `about` and its contact block's `contact`, exactly, which get_about shows (#248,
// D-075), or one of the five kinds' prefixes (spec 01 section 1.1, `src/lib/schema/content.ts`)
// then IdSchema's characters, at most its 64 in all. A markdown link's text (`[project-a](…)`), a
// checkbox (`[x]`) and a bracketed word are not, so an honest answer that uses them does not fail
// grounding.
const CITATION = /\[(about|contact|(?:principle|skill|project|role|lab)-[a-z0-9-]+)\](?!\()/g;
const ID_MAX = 64;

/** The content ids the text cites, each once, in the order they first appear. */
export function citedIds(text: string): string[] {
  const ids: string[] = [];
  for (const match of text.matchAll(CITATION)) {
    const id = match[1];
    if (id !== undefined && id.length <= ID_MAX && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/**
 * Every content id a tool returned in this run, read from the ledger's own outputs with the same
 * reader that fills `tool-result.sourceIds`, so the ids a check compares against are the ids the
 * board lit up. An output that fails its schema returned nothing (the adapter shows a tool-error).
 */
export function returnedIds(ledger: RunLedgerSnapshot): Set<string> {
  const ids = new Set<string>();
  for (const entry of ledger) {
    if (!entry.ok) continue;
    for (const id of resultFacts(entry.tool, entry.output)?.sourceIds ?? []) ids.add(id);
  }
  return ids;
}

function cap(detail: string): string {
  return detail.length > DETAIL_MAX ? `${detail.slice(0, DETAIL_MAX - 1)}…` : detail;
}

function count(n: number, one: string, many: string): string {
  return `${String(n)} ${n === 1 ? one : many}`;
}

function check(name: EvalCheckName, pass: boolean, detail: string): EvalCheck {
  return { name, pass, detail: cap(detail) };
}

function where(error: z.ZodError): string {
  const issue = error.issues[0];
  if (issue === undefined || issue.path.length === 0) return "the value itself";
  return issue.path.map((key) => String(key)).join(".");
}

// A card is typed, and a type says nothing about the value that reached it (rule 1): its id is read
// as a value, so a card broken enough to lose its id is still named.
function cardName(card: unknown, index: number): string {
  const id =
    typeof card === "object" && card !== null && "id" in card && typeof card.id === "string"
      ? card.id
      : null;
  return id === null ? `card ${String(index + 1)}` : `card ${id}`;
}

// Every tool output in the ledger and every card, re-parsed at run time against its own schema.
function schemaCheck(input: EvaluatorInput): EvalCheck {
  let outputs = 0;
  let failure: string | null = null;
  for (const entry of input.ledger) {
    if (!entry.ok) continue;
    outputs += 1;
    const parsed = toolSchemas[entry.tool].output.safeParse(entry.output);
    if (!parsed.success && failure === null) {
      failure = `${entry.tool} output ${entry.callId} failed at ${where(parsed.error)}`;
    }
  }
  input.cards.forEach((card, index) => {
    const parsed = AnswerCardSchema.safeParse(card);
    if (!parsed.success && failure === null) {
      failure = `${cardName(card, index)} failed at ${where(parsed.error)}`;
    }
  });
  const counted = `${count(outputs, "output", "outputs")} and ${count(input.cards.length, "card", "cards")}`;
  return failure === null
    ? check("schema", true, `${counted} re-parsed`)
    : check("schema", false, `${counted} checked; ${failure}`);
}

/**
 * How many `draft_contact` calls passed a message the draft did not keep (#261, D-078). The tool
 * keeps a message only as the visitor's own words from the question; the ledger holds what the
 * model passed beside what the tool returned, so a message passed and an empty one returned is a
 * message the model wrote for the visitor. A call whose input or output does not parse is the
 * schema and tool-use checks' to report.
 */
export function droppedMessages(ledger: RunLedgerSnapshot): number {
  let dropped = 0;
  for (const entry of ledger) {
    if (!entry.ok || entry.tool !== "draft_contact") continue;
    const passed = toolSchemas.draft_contact.input.safeParse(entry.input);
    const returned = toolSchemas.draft_contact.output.safeParse(entry.output);
    if (!passed.success || !returned.success) continue;
    if (passed.data.message !== undefined && returned.data.draft.message === "") dropped += 1;
  }
  return dropped;
}

// Every id the text cites was returned in this run, and the text cites one when any was returned.
// The text is the one part of the answer the model authors, which is why this judges it (D-019).
// A draft's message is the other part a model could author, and its only source is the visitor's
// question: a message that was not the visitor's words, which `draft_contact` dropped, fails the
// check too (#261, D-078).
function groundingCheck(input: EvaluatorInput): EvalCheck {
  const cited = citedIds(input.text);
  const returned = returnedIds(input.ledger);
  const unreturned = cited.filter((id) => !returned.has(id));
  const dropped = droppedMessages(input.ledger);
  const drafts =
    dropped === 0
      ? ""
      : dropped === 1
        ? " · a draft message not in the question was dropped"
        : ` · ${String(dropped)} draft messages not in the question were dropped`;

  if (unreturned.length > 0) {
    return check(
      "grounding",
      false,
      `cited ${cited.join(", ")}; not returned: ${unreturned.join(", ")}${drafts}`,
    );
  }
  if (cited.length === 0) {
    return returned.size === 0
      ? check("grounding", dropped === 0, `nothing cited and no tool returned ids${drafts}`)
      : check(
          "grounding",
          false,
          `${count(returned.size, "id", "ids")} returned and none cited${drafts}`,
        );
  }
  return check("grounding", dropped === 0, `cited ${cited.join(", ")}; all returned${drafts}`);
}

// At least one read tool returned an output that parses, or `draft_contact` returned a draft that
// parses, which is exactly when the adapter raises `approval-request` (D-018). A contact run has no
// retrieval of its own, and calling it ungrounded would misreport a run that did what it was asked.
// A call the SDK refused never reached the ledger; the adapter counts it in `refused`.
function toolUseCheck(input: EvaluatorInput): EvalCheck {
  let results = 0;
  let errors = input.refused;
  let draft = false;
  for (const entry of input.ledger) {
    if (!entry.ok) {
      errors += 1;
    } else if (entry.tool === "draft_contact") {
      if (toolSchemas.draft_contact.output.safeParse(entry.output).success) draft = true;
      else errors += 1;
    } else if (resultFacts(entry.tool, entry.output) === null) {
      // The adapter showed this call as a tool-error: its output did not match its schema.
      errors += 1;
    } else {
      results += 1;
    }
  }
  const failed = errors > 0 ? ` · ${count(errors, "tool error", "tool errors")}` : "";
  if (results > 0) {
    const awaiting = draft ? " · a draft awaits a person" : "";
    return check(
      "tool-use",
      true,
      `${count(results, "tool result", "tool results")}${failed}${awaiting}`,
    );
  }
  if (draft) return check("tool-use", true, `a draft awaits a person${failed}`);
  return check("tool-use", false, `0 tool results and no draft${failed}`);
}

// Finding R3. `maxOutputTokens` limits each model call, that is each step; it is not a budget for
// the run. So the check reads each step's own count and the finish reasons: a step that finished on
// `length`, or whose output reached the per-step limit, was cut off; a final reason other than
// `stop` (`tool-calls` when the step limit stopped a model that still wanted to work) did not
// complete. A run that uses every step and stops normally passes. A missing count (null) fails
// nothing: the detail says it was missing, and the reasons still decide.
function completionCheck(input: EvaluatorInput): EvalCheck {
  const { maxSteps, maxOutputTokens } = input.limits;
  const counts = input.steps.flatMap((step) =>
    step.outputTokens === null ? [] : [step.outputTokens],
  );
  const missing = input.steps.length - counts.length;
  const largest = counts.length === 0 ? null : Math.max(...counts);

  const cutOff = input.steps.some((step) => step.finishReason === "length");
  const atLimit = largest !== null && largest >= maxOutputTokens;
  const pass = input.final === "stop" && !cutOff && !atLimit;

  const tokens =
    largest === null
      ? "no step reported its output tokens"
      : `largest step ${String(largest)} / ${String(maxOutputTokens)} tokens${
          missing > 0 ? ` · ${count(missing, "count", "counts")} missing` : ""
        }`;
  const steps = `${String(input.steps.length)} / ${String(maxSteps)} steps`;
  return check("completion", pass, `final reason ${input.final} · ${steps} · ${tokens}`);
}

// The verdict the event schema also derives (spec 01 section 1.5): `ungrounded` when tool-use
// failed, whatever else did; `failed` when any other check failed; `verified` when all four passed.
export function verdictOf(checks: readonly EvalCheck[]): Verdict {
  if (checks.some((one) => one.name === "tool-use" && !one.pass)) return "ungrounded";
  return checks.every((one) => one.pass) ? "verified" : "failed";
}

export function evaluate(input: EvaluatorInput): EvaluatorResult {
  const checks = [
    schemaCheck(input),
    groundingCheck(input),
    toolUseCheck(input),
    completionCheck(input),
  ];
  return { checks, verdict: verdictOf(checks) };
}

/** The adapter's seam with the config's limits bound, so a check reports the limit the call had. */
export function createEvaluate(limits: EvaluatorLimits): Evaluate {
  return (input) => evaluate({ ...input, limits });
}
