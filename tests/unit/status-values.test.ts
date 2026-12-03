import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type * as z from "zod";
import agentConfig from "../../agent.config";
import { reduce, reduceAll } from "@/lib/run/reducer";
import {
  contextCard,
  gateCard,
  LOOP_STEPS,
  loopPhase,
  loopSteps,
  type RunConfig,
  runStateLabel,
  toolCard,
} from "@/lib/run/selectors";
import { initialState, type RunState } from "@/lib/run/state";
import {
  AgentEventSchema,
  type AgentEvent,
  ApprovalStatusSchema,
  CallStatusSchema,
  ContextCardIdSchema,
  ContextCardStatusSchema,
  GateStatusSchema,
  LoopStepSchema,
  LoopStepStatusSchema,
  RunLabelStatusSchema,
  RunStatusSchema,
  ToolCardStatusSchema,
  ToolNameSchema,
  VerdictSchema,
} from "@/lib/schema";
import {
  contactApproved,
  contactDenied,
  contactRun,
  contactSendFailed,
  evaluatedRun,
  evalWith,
  fitRun,
  indexOf,
  mcpRun,
  refusedRun,
  toolErrorRun,
} from "./helpers/runs";

// Issue #145. Spec 01 §1.2's schemas are the one list of each status; spec 02 §7's selectors return
// their types and spec 02 §2 writes them as `data-run` and `data-s`. The type checker stops a
// selector from returning a value its schema lacks; this test stops the other drift: a schema value
// no selector or reducer can produce, a value produced at run time that the schema refuses (a cast,
// say), and a status the pinned boards style that the schema does not list.

const config: RunConfig = agentConfig;

// Every state of every stand-in run, from the first event on, plus the cases no whole run reaches:
// a run-error mid-run, a run-error between a passing gate and context-ready, and a call left open
// by run-finish.
function corpus(): RunState[] {
  const runs: AgentEvent[][] = [
    fitRun(),
    evaluatedRun(),
    evaluatedRun(evalWith("grounding", "cited project-x, which no tool returned")),
    evaluatedRun(evalWith("tool-use", "no tool was called")),
    refusedRun(),
    toolErrorRun(),
    mcpRun(),
    contactRun(),
    contactApproved(),
    contactDenied(),
    contactSendFailed(),
  ];
  const states: RunState[] = [initialState()];
  for (const events of runs) {
    let state = initialState();
    for (const event of events) {
      state = reduce(state, event);
      states.push(state);
    }
  }
  const fit = fitRun();
  const midRun = reduceAll(initialState(), fit.slice(0, indexOf(fit, "step-start") + 1));
  states.push(
    reduce(
      midRun,
      AgentEventSchema.parse({ type: "run-error", seq: 50, atMs: 999, message: "it broke" }),
    ),
  );
  const gatePassed = reduceAll(initialState(), fit.slice(0, indexOf(fit, "gate-result") + 1));
  states.push(
    reduce(
      gatePassed,
      AgentEventSchema.parse({ type: "run-error", seq: 51, atMs: 60, message: "it broke" }),
    ),
  );
  const oneCall = reduceAll(initialState(), fit.slice(0, indexOf(fit, "tool-call") + 1));
  states.push(
    reduce(
      oneCall,
      AgentEventSchema.parse({
        type: "run-finish",
        seq: 40,
        atMs: 500,
        usage: { inputTokens: null, outputTokens: null, steps: 0, finishReason: null },
        totalMs: 500,
      }),
    ),
  );
  return states;
}

// The ask text the gate's island may pass: empty, a question being typed, a slash command.
const ASK_TEXTS = ["", "Is he a fit", "/whoami"];

type Produced = Record<
  | "run"
  | "call"
  | "approval"
  | "runLabel"
  | "gate"
  | "loopPhase"
  | "loopStep"
  | "contextCard"
  | "toolCard"
  | "verdict",
  Set<string>
>;

function produced(): Produced {
  const out: Produced = {
    run: new Set(),
    call: new Set(),
    approval: new Set(),
    runLabel: new Set(),
    gate: new Set(),
    loopPhase: new Set(),
    loopStep: new Set(),
    contextCard: new Set(),
    toolCard: new Set(),
    verdict: new Set(),
  };
  for (const state of corpus()) {
    out.run.add(state.status);
    for (const call of Object.values(state.calls)) out.call.add(call.status);
    if (state.approval !== null) out.approval.add(state.approval.state);
    if (state.eval !== null) out.verdict.add(state.eval.verdict);
    out.runLabel.add(runStateLabel(state).s);
    for (const ask of ASK_TEXTS) out.gate.add(gateCard(state, ask).s);
    const phase = loopPhase(state);
    if (phase !== null) out.loopPhase.add(phase);
    for (const status of Object.values(loopSteps(state))) out.loopStep.add(status);
    for (const id of ContextCardIdSchema.options)
      out.contextCard.add(contextCard(state, id, config).s);
    for (const tool of ToolNameSchema.options) out.toolCard.add(toolCard(state, tool, config).s);
  }
  return out;
}

const PAIRS: ReadonlyArray<[keyof Produced, z.ZodEnum]> = [
  ["run", RunStatusSchema],
  ["call", CallStatusSchema],
  ["approval", ApprovalStatusSchema],
  ["runLabel", RunLabelStatusSchema],
  ["gate", GateStatusSchema],
  ["loopPhase", LoopStepSchema],
  ["loopStep", LoopStepStatusSchema],
  ["contextCard", ContextCardStatusSchema],
  ["toolCard", ToolCardStatusSchema],
  ["verdict", VerdictSchema],
];

const sorted = (values: Iterable<string>): string[] => [...values].sort();

describe("status values: the schemas and what produces them (spec 01 §1.2, spec 02 §7)", () => {
  const seen = produced();

  it.each(PAIRS)(
    "%s: every value produced is in its schema, and every value is produced",
    (key, schema) => {
      for (const value of seen[key]) expect(schema.safeParse(value).success, value).toBe(true);
      expect(sorted(seen[key])).toEqual(sorted(schema.options.map(String)));
    },
  );

  it("LOOP_STEPS is the loop step schema, in its order", () => {
    expect(LOOP_STEPS).toEqual(LoopStepSchema.options);
  });
});

// The pinned v19 boards (design/source/canvas, spec 08). Read only: nothing here re-pins them.
const CANVAS = path.resolve(import.meta.dirname, "..", "..", "design", "source", "canvas");

// Which schema a board element's `data-s` belongs to, by the class v19 gives the element.
const BOARD_KINDS: ReadonlyArray<[string, z.ZodEnum]> = [
  ["gate", GateStatusSchema],
  ["step", LoopStepStatusSchema],
  ["state", RunLabelStatusSchema],
  ["tool", ToolCardStatusSchema],
  ["cx", ContextCardStatusSchema],
];

// v19 puts `data-s` on the agent card; the app does not (spec 02 §2), and spec 07 §3.5 styles the
// card from the board's `data-run` instead. This is that table's mapping, so a new agent state on a
// board fails here until spec 07 names it.
const AGENT_BOARD_TO_RUN: Readonly<Record<string, string>> = {
  active: "running",
  awaiting: "awaiting-approval",
  done: "finished",
  error: "error",
};

function boardStatuses(): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  const add = (kind: string, value: string): void => {
    const set = found.get(kind) ?? new Set<string>();
    set.add(value);
    found.set(kind, set);
  };
  const kinds = ["agent", ...BOARD_KINDS.map(([kind]) => kind)];
  const files = [
    ...readdirSync(CANVAS)
      .filter((name) => name.endsWith(".dc.html"))
      .map((name) => path.join(CANVAS, name)),
    ...readdirSync(path.join(CANVAS, "assets"))
      .filter((name) => name.endsWith(".css"))
      .map((name) => path.join(CANVAS, "assets", name)),
  ];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    // CSS: `.gate[data-s="refuse"]` and the like.
    for (const match of text.matchAll(/\.([a-z]+)\[data-s="([a-z-]+)"\]/g)) {
      const [, kind = "", value = ""] = match;
      if (kinds.includes(kind)) add(kind, value);
    }
    // HTML: an element's class tokens and its `data-s`.
    for (const match of text.matchAll(/<[a-z]+\b[^>]*>/g)) {
      const tag = match[0];
      const value = /\bdata-s="([a-z-]+)"/.exec(tag)?.[1];
      const classes = /\bclass="([^"]*)"/.exec(tag)?.[1]?.split(/\s+/) ?? [];
      const kind = kinds.find((name) => classes.includes(name));
      if (value !== undefined && kind !== undefined) add(kind, value);
    }
  }
  return found;
}

describe("status values: the pinned boards (spec 07 §3, D-037)", () => {
  const boards = boardStatuses();

  it("the boards carry statuses for every card kind", () => {
    expect(sorted(boards.keys())).toEqual(sorted(["agent", ...BOARD_KINDS.map(([kind]) => kind)]));
  });

  it.each(BOARD_KINDS)(
    "every %s status a board shows or styles is in its schema",
    (kind, schema) => {
      for (const value of boards.get(kind) ?? []) {
        expect(schema.safeParse(value).success, `${kind} ${value}`).toBe(true);
      }
    },
  );

  it("every agent state a board shows is a run status, by spec 07 §3.5's table", () => {
    for (const value of boards.get("agent") ?? []) {
      const run = AGENT_BOARD_TO_RUN[value];
      expect(run, `agent ${value}`).toBeDefined();
      expect(RunStatusSchema.safeParse(run).success).toBe(true);
    }
  });
});
