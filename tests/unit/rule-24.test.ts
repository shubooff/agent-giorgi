import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluate } from "../../src/lib/agent/evaluator";
import { gate } from "../../src/lib/agent/gate";
import { createRunLedger, type RunLedger } from "../../src/lib/agent/ledger";
import { type EvaluateInput, INPUT_REFUSED, ONE_DRAFT } from "../../src/lib/agent/live-adapter";
import { resultFacts } from "../../src/lib/agent/results";
import {
  draftContact,
  getAbout,
  getProjects,
  getRoles,
  getSkills,
} from "../../src/lib/agent/tools";
import { reduceAll } from "../../src/lib/run/reducer";
import { initialState } from "../../src/lib/run/state";
import { drawerStatus, gateCard, runStateLabel } from "../../src/lib/run/selectors";
import config from "../../agent.config";
import {
  EvalCheckNameSchema,
  GateCheckNameSchema,
  TraceSchema,
  toolSchemas,
  type AgentEvent,
  type AnswerCard,
  type FinishReason,
  type ToolName,
} from "../../src/lib/schema";

// Rule 24 (spec 09 section 7.5). The gate's half (S-4's "done when"): each `gate-<check>-run`
// fixture's `gate-result` is exactly what the real gate returns for the fixture's prompt, and the
// refusal reaches the gate card, the top bar and the drawer's status. The evaluator's half (S-3's
// "done when"): each `eval-<check>-run` fixture is tied to the real evaluator, so a fixture cannot
// claim a failure the code would not produce, and the failure is then folded through the reducer
// and the selectors to what the board shows.
//
// The evaluator reads a ledger, which a trace does not carry: a trace holds what the board showed,
// not what the tools returned. So the ledger is rebuilt by running the real tools over the fixture's
// own call inputs, against the committed content, and each rebuilt output must give the `sourceIds`
// the fixture's `tool-result` shows. One kind of call is planted rather than run: a `tool-error`
// whose message is the adapter's for an output that failed its schema. The tools parse their own
// outputs and never return such a value, so the test breaks the real output's `itemCount`, which is
// the value the adapter would have read.
//
// `contact-run` is here too: it is the scripted contact sequence written down (#174,
// `tests/unit/contact-sequence.test.ts`), whose gate and evaluator results are the functions' own.

const OUTPUT_MISMATCH = "the tool's output did not match its schema";

const LIMITS = {
  maxSteps: config.model.maxSteps,
  maxOutputTokens: config.model.maxOutputTokens,
} as const;

const RUNS: Record<Exclude<ToolName, "get_lab">, (input: never) => Promise<unknown>> = {
  get_about: getAbout,
  get_skills: getSkills,
  get_projects: getProjects,
  get_roles: getRoles,
  // The traces' drafts carry no message (`contact-run` is the scripted sequence), so the question
  // the runtime would give the tool changes nothing here (#261, D-078).
  draft_contact: (input: Parameters<typeof draftContact>[0]) =>
    draftContact(input, { question: "" }),
};

function trace(name: string): readonly AgentEvent[] {
  const raw: unknown = JSON.parse(
    readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), "utf8"),
  );
  return TraceSchema.parse(raw).events;
}

async function run(tool: ToolName, input: unknown): Promise<unknown> {
  if (tool === "get_lab") throw new Error("get_lab has no function while it is 'later'");
  const parsed = toolSchemas[tool].input.parse(input);
  return RUNS[tool](parsed as never);
}

// What the adapter's `evaluate` seam received for this run, rebuilt from its events.
async function seamInput(events: readonly AgentEvent[]): Promise<EvaluateInput> {
  const ledger: RunLedger = createRunLedger();
  const calls = new Map<string, { tool: ToolName; input: unknown }>();
  const cards: AnswerCard[] = [];
  const steps: { finishReason: FinishReason; outputTokens: number | null }[] = [];
  let text = "";
  let refused = 0;
  let final: FinishReason | null = null;

  for (const event of events) {
    switch (event.type) {
      case "tool-call":
        calls.set(event.callId, { tool: event.tool, input: event.input });
        break;
      case "tool-result":
      case "approval-request": {
        const call = calls.get(event.callId);
        if (call === undefined) throw new Error(`${event.callId} has no call`);
        const output = await run(call.tool, call.input);
        if (event.type === "tool-result") {
          // The rebuilt output is the one the board showed.
          expect(resultFacts(call.tool, output)?.sourceIds, event.callId).toEqual(event.sourceIds);
        }
        const durationMs = event.type === "tool-result" ? event.durationMs : 0;
        ledger.record(event.callId, call.tool, call.input, output, durationMs);
        break;
      }
      case "tool-error": {
        const call = calls.get(event.callId);
        if (call === undefined) throw new Error(`${event.callId} has no call`);
        if (event.message === INPUT_REFUSED) {
          // The SDK refused the input before the tool ran: no ledger entry, only the count.
          refused += 1;
        } else if (event.message === ONE_DRAFT) {
          // The tool drafted; the adapter refused a second approval in one run.
          refused += 1;
          ledger.record(
            event.callId,
            call.tool,
            call.input,
            await run(call.tool, call.input),
            event.durationMs,
          );
        } else if (event.message === OUTPUT_MISMATCH) {
          const output = await run(call.tool, call.input);
          if (typeof output !== "object" || output === null) throw new Error("not an object");
          ledger.record(
            event.callId,
            call.tool,
            call.input,
            { ...output, itemCount: -1 },
            event.durationMs,
          );
        } else {
          ledger.fail(
            event.callId,
            call.tool,
            call.input,
            new Error(event.message),
            event.durationMs,
          );
        }
        break;
      }
      case "block":
        cards.push(event.block);
        break;
      case "text-delta":
        text += event.text;
        break;
      case "step-finish":
        steps.push({ finishReason: event.finishReason, outputTokens: event.usage.outputTokens });
        break;
      case "run-finish":
        final = event.usage.finishReason;
        break;
      default:
        break;
    }
  }
  if (final === null) throw new Error("the run has no final finish reason");
  return { cards, text, ledger: ledger.snapshot(), steps, final, refused };
}

function evalResult(events: readonly AgentEvent[]): Extract<AgentEvent, { type: "eval-result" }> {
  const found = events.find(
    (event): event is Extract<AgentEvent, { type: "eval-result" }> => event.type === "eval-result",
  );
  if (found === undefined) throw new Error("the run has no eval-result");
  return found;
}

function gateResult(events: readonly AgentEvent[]): Extract<AgentEvent, { type: "gate-result" }> {
  const found = events.find(
    (event): event is Extract<AgentEvent, { type: "gate-result" }> => event.type === "gate-result",
  );
  if (found === undefined) throw new Error("the run has no gate-result");
  return found;
}

function promptOf(events: readonly AgentEvent[]): string {
  const start = events[0];
  if (start?.type !== "run-start") throw new Error("the run does not open with run-start");
  return start.prompt;
}

const GATE_LIMITS = { maxPromptChars: config.model.maxPromptChars } as const;

// Which checks each fixture fails. The length fixture is a whitespace-only prompt, which holds no
// topic word either (spec 03 section 9.1, spec 04 section 7.2); every other fails its check alone.
const GATE_FAILS: Record<string, readonly string[]> = {
  length: ["length", "on-topic"],
  injection: ["injection"],
  "on-topic": ["on-topic"],
  "personal-data": ["personal-data"],
};

describe("rule 24 · the gate", () => {
  it.each(GateCheckNameSchema.options)(
    "gate-%s-run: the gate over its prompt returns exactly its gate-result",
    (check) => {
      const events = trace(`gate-${check}-run`);
      const shown = gateResult(events);
      const result = gate(promptOf(events), GATE_LIMITS);
      expect(result).toEqual({ verdict: shown.verdict, checks: shown.checks });
      expect(result.verdict).toBe("refuse");
      expect(result.checks.filter((one) => !one.pass).map((one) => one.name)).toEqual(
        GATE_FAILS[check],
      );
    },
  );

  it.each([
    "fit-run",
    "tool-error-run",
    "contact-run",
    ...EvalCheckNameSchema.options.map((c) => `eval-${c}-run`),
  ])("%s: a fixture whose gate passed is what the gate returns too", (name) => {
    const events = trace(name);
    const shown = gateResult(events);
    expect(gate(promptOf(events), GATE_LIMITS)).toEqual({
      verdict: shown.verdict,
      checks: shown.checks,
    });
    expect(shown.verdict).toBe("pass");
  });

  it.each(GateCheckNameSchema.options)(
    "gate-%s-run: the board refuses the run and names the first failing check",
    (check) => {
      const events = trace(`gate-${check}-run`);
      const state = reduceAll(initialState(), events);
      const first = gateResult(events).checks.find((one) => !one.pass);
      if (first === undefined) throw new Error("no failing check");
      expect(first.name).toBe(check);
      expect(gateCard(state)).toMatchObject({ s: "refuse", verdict: `refused · ${check}` });
      expect(runStateLabel(state)).toEqual({ s: "done", text: "refused" });
      expect(drawerStatus(state)).toBe(`refused · ${check}: ${first.detail}`);
    },
  );
});

describe("rule 24 · the evaluator", () => {
  it.each(EvalCheckNameSchema.options)(
    "eval-%s-run: the evaluator over its events returns exactly its eval-result",
    async (check) => {
      const events = trace(`eval-${check}-run`);
      const shown = evalResult(events);
      const result = evaluate({ ...(await seamInput(events)), limits: LIMITS });
      expect(result).toEqual({ checks: shown.checks, verdict: shown.verdict });
      expect(result.checks.filter((one) => !one.pass).map((one) => one.name)).toEqual([check]);
    },
  );

  it.each(["fit-run", "tool-error-run", "contact-run"])(
    "%s: a verified fixture is what the evaluator returns too",
    async (name) => {
      const events = trace(name);
      const shown = evalResult(events);
      const result = evaluate({ ...(await seamInput(events)), limits: LIMITS });
      expect(result).toEqual({ checks: shown.checks, verdict: shown.verdict });
      expect(result.verdict).toBe("verified");
    },
  );

  it.each(EvalCheckNameSchema.options)(
    "eval-%s-run: the board names the failing check and says what it found",
    (check) => {
      const events = trace(`eval-${check}-run`);
      const state = reduceAll(initialState(), events);
      const failed = evalResult(events).checks.find((one) => !one.pass);
      if (failed === undefined) throw new Error("no failing check");
      expect(state.eval?.verdict).toBe(check === "tool-use" ? "ungrounded" : "failed");
      expect(runStateLabel(state)).toEqual({
        s: "error",
        text: check === "tool-use" ? "answered · ungrounded" : "answered · failed checks",
      });
      expect(drawerStatus(state)).toBe(
        check === "tool-use"
          ? `ungrounded · ${failed.detail}`
          : `failed · ${check}: ${failed.detail}`,
      );
    },
  );
});
