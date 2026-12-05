import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluate } from "../../src/lib/agent/evaluator";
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
import { drawerStatus, runStateLabel } from "../../src/lib/run/selectors";
import config from "../../agent.config";
import {
  EvalCheckNameSchema,
  TraceSchema,
  toolSchemas,
  type AgentEvent,
  type AnswerCard,
  type FinishReason,
  type ToolName,
} from "../../src/lib/schema";

// Rule 24, the evaluator's half (spec 09 section 7.5, S-3's "done when"): each `eval-<check>-run`
// fixture is tied to the real evaluator, so a fixture cannot claim a failure the code would not
// produce, and the failure is then folded through the reducer and the selectors to what the board
// shows. The gate's half is S-4's (the gate is a function only from S-4).
//
// The evaluator reads a ledger, which a trace does not carry: a trace holds what the board showed,
// not what the tools returned. So the ledger is rebuilt by running the real tools over the fixture's
// own call inputs, against the committed content, and each rebuilt output must give the `sourceIds`
// the fixture's `tool-result` shows. One kind of call is planted rather than run: a `tool-error`
// whose message is the adapter's for an output that failed its schema. The tools parse their own
// outputs and never return such a value, so the test breaks the real output's `itemCount`, which is
// the value the adapter would have read.
//
// `contact-run` is not here: its details are written by hand until #174 builds the scripted contact
// sequence from the real gate and evaluator (spec 03 section 8.1, D-057), and its call input is the
// empty object the tool would refuse.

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
  draft_contact: draftContact,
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

  it.each(["fit-run", "tool-error-run"])(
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
