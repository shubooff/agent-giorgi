import type {
  AgentEvent,
  ContactDraft,
  EvalCheck,
  FinishReason,
  GateCheck,
  RunUsage,
  StepUsage,
  ToolName,
  Verdict,
} from "@/lib/schema";

export type RunStatusValue = "idle" | "running" | "awaiting-approval" | "finished" | "error";
export type CallStatus = "open" | "done" | "error" | "awaiting-approval" | "sending" | "denied";
export type ApprovalStatus = "pending" | "sending" | "sent" | "failed" | "denied";

export type StepState = {
  readonly step: number;
  readonly startMs: number;
  readonly finishMs: number | null;
  readonly finishReason: FinishReason | null;
  // step-finish's usage, as carried.
  readonly usage: StepUsage | null;
};

export type CallState = {
  readonly callId: string;
  readonly tool: ToolName;
  // Null for an MCP call, which has no model and so no step (spec 01 §1.5).
  readonly step: number | null;
  readonly seq: number;
  readonly input: unknown;
  readonly status: CallStatus;
  // The tool-call's atMs, and the tool-result's or tool-error's: recorded, never a clock read (rule 3).
  readonly startMs: number;
  readonly endMs: number | null;
  readonly durationMs: number | null;
  readonly summary: string | null;
  readonly itemCount: number | null;
  readonly sourceIds: readonly string[];
  readonly message: string | null;
};

export type RunState = {
  readonly runId: string | null;
  // Read by the REPLAY badge only (rule 4).
  readonly mode: "replay" | "live" | null;
  readonly source: "web" | "mcp" | null;
  readonly prompt: string | null;
  readonly queryId: string | null;
  readonly status: RunStatusValue;
  readonly gate: {
    readonly verdict: "pass" | "refuse";
    readonly checks: readonly GateCheck[];
    readonly atMs: number;
  } | null;
  readonly context: {
    readonly promptChars: number;
    readonly toolCount: number;
    readonly atMs: number;
  } | null;
  readonly steps: readonly StepState[];
  readonly calls: Readonly<Record<string, CallState>>;
  readonly callOrder: readonly string[];
  readonly approval: {
    readonly callId: string;
    readonly draft: ContactDraft;
    readonly state: ApprovalStatus;
  } | null;
  readonly eval: { readonly checks: readonly EvalCheck[]; readonly verdict: Verdict } | null;
  readonly usage: RunUsage | null;
  readonly totalMs: number | null;
  readonly finishedAtMs: number | null;
  readonly errorMessage: string | null;
  // Events the reducer could not place; shown in the Trace tab so a malformed run is visible.
  readonly dropped: number;
  // Every event the reducer accepted, in order. Never text-delta or block (rule 2).
  readonly events: readonly AgentEvent[];
};

const NO_STEPS: readonly StepState[] = [];
const NO_CALL_IDS: readonly string[] = [];
const NO_EVENTS: readonly AgentEvent[] = [];

export function initialState(): RunState {
  return {
    runId: null,
    mode: null,
    source: null,
    prompt: null,
    queryId: null,
    status: "idle",
    gate: null,
    context: null,
    steps: NO_STEPS,
    calls: {},
    callOrder: NO_CALL_IDS,
    approval: null,
    eval: null,
    usage: null,
    totalMs: null,
    finishedAtMs: null,
    errorMessage: null,
    dropped: 0,
    events: NO_EVENTS,
  };
}

export function lastStep(state: RunState): StepState | null {
  return state.steps.at(-1) ?? null;
}

export function callsInOrder(state: RunState): readonly CallState[] {
  const calls: CallState[] = [];
  for (const callId of state.callOrder) {
    const call = state.calls[callId];
    if (call !== undefined) calls.push(call);
  }
  return calls;
}

// After run-finish or run-error: the source has said its last word (spec 02 §6).
export function hasEnded(state: RunState): boolean {
  return (
    state.status === "finished" || state.status === "awaiting-approval" || state.status === "error"
  );
}
