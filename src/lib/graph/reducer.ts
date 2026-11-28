import type {
  AgentEvent,
  AgentPhase,
  ApprovalRequestEvent,
  ApprovalResponseEvent,
  BlockEvent,
  EvalResultEvent,
  RunErrorEvent,
  RunFinishEvent,
  RunStartEvent,
  SynthesisStartEvent,
  ToolCallEvent,
  ToolErrorEvent,
  ToolResultEvent,
} from "@/lib/schema";
import {
  AWAITING_APPROVAL_TELEMETRY,
  DENIED_TELEMETRY,
  SENDING_TELEMETRY,
  toolCallTelemetry,
  toolErrorTelemetry,
  toolResultTelemetry,
  verdictTelemetry,
} from "@/lib/telemetry/events";
import {
  anyAwaiting,
  type CallState,
  deriveStatus,
  emptyRun,
  type FocusKind,
  type NodeState,
  OUTPUT_ID,
  type RunState,
} from "./state";

const RUNNING_PHASES: readonly AgentPhase[] = ["PLANNING", "ROUTING", "SYNTHESIZING"];

function isRunning(phase: AgentPhase): boolean {
  return RUNNING_PHASES.includes(phase);
}

// A mutable copy of the state, written by the helpers below and returned as the next state. Every
// record is copied one level, so an untouched node, edge or call keeps its own object identity and a
// selector subscribed to it does not re-render (rule 2).
type Draft = {
  -readonly [K in keyof RunState]: RunState[K];
};

function draftOf(state: RunState): Draft {
  return {
    ...state,
    calls: { ...state.calls },
    nodes: { ...state.nodes },
    edges: { ...state.edges },
    items: { ...state.items },
    checks: { ...state.checks },
    events: state.events,
  };
}

function appendEvent(draft: Draft, event: AgentEvent): void {
  draft.events = [...draft.events, event];
}

function dropped(state: RunState): RunState {
  return { ...state, dropped: state.dropped + 1 };
}

function patchCall(draft: Draft, callId: string, patch: Partial<CallState>): void {
  const call = draft.calls[callId];
  if (call === undefined) return;
  draft.calls = { ...draft.calls, [callId]: { ...call, ...patch } };
}

// A node whose status and telemetry are unchanged keeps its own object, so a selector subscribed to
// that one node does not re-render when another node moves (rule 2).
function setNode(draft: Draft, slug: string, patch: Partial<NodeState>): void {
  const node = draft.nodes[slug] ?? { status: "idle", telemetry: null };
  const next = { ...node, ...patch };
  if (next.status === node.status && next.telemetry === node.telemetry) return;
  draft.nodes = { ...draft.nodes, [slug]: next };
}

function reStatus(draft: Draft, slug: string): void {
  setNode(draft, slug, { status: deriveStatus(draft.calls, slug) });
}

function bumpEdge(draft: Draft, slug: string, key: "outbound" | "inbound"): boolean {
  const edgeId = draft.graph.edgeIdByTarget[slug];
  if (edgeId === undefined) return false;
  const edge = draft.edges[edgeId];
  if (edge === undefined) return false;
  draft.edges = { ...draft.edges, [edgeId]: { ...edge, [key]: edge[key] + 1 } };
  return true;
}

function focusOn(draft: Draft, kind: FocusKind, ids: readonly string[]): void {
  draft.focus = { kind, ids, at: draft.events.length };
}

// The three events the contact run still emits after `run-finish`, plus the block that carries the
// card's own later state (D-018, ruling P3). Everything else that arrives after a run has finished
// is a late arrival, not a malformed run, so it is ignored without being counted.
function acceptedAfterFinish(state: RunState, event: AgentEvent): boolean {
  if (event.type === "run-start") return true;
  if (event.type === "block") return true;
  if (event.type === "approval-response") {
    return state.calls[event.callId]?.state === "awaiting-approval";
  }
  if (event.type === "tool-result" || event.type === "tool-error") {
    return state.calls[event.callId]?.approvalId !== null;
  }
  return false;
}

function onRunStart(state: RunState, event: RunStartEvent): RunState {
  if (state.runId === event.runId) return state;

  const draft = draftOf(emptyRun(state.graph));
  draft.phase = "PLANNING";
  draft.source = event.mode;
  draft.runId = event.runId;
  draft.queryId = event.queryId;
  draft.prompt = event.prompt;
  draft.events = [event];
  focusOn(draft, "run-start", [state.graph.agentSlug]);
  return draft;
}

function onToolCall(state: RunState, event: ToolCallEvent): RunState {
  const { nodeSlug } = event;
  const known = state.nodes[nodeSlug] !== undefined;
  const edgeId = state.graph.edgeIdByTarget[nodeSlug];
  if (!known || edgeId === undefined || !isRunning(state.phase) || state.calls[event.callId]) {
    return dropped(state);
  }

  const draft = draftOf(state);
  draft.calls = {
    ...draft.calls,
    [event.callId]: {
      callId: event.callId,
      nodeSlug,
      tool: event.tool,
      state: "open",
      approvalId: null,
      draft: null,
      seq: event.seq,
      startMs: event.atMs,
      durationMs: null,
    },
  };
  reStatus(draft, nodeSlug);
  setNode(draft, nodeSlug, { telemetry: toolCallTelemetry(event) });
  bumpEdge(draft, nodeSlug, "outbound");
  draft.phase = "ROUTING";
  appendEvent(draft, event);
  focusOn(draft, "tool-call", [state.graph.agentSlug, nodeSlug]);
  return draft;
}

function onToolResult(state: RunState, event: ToolResultEvent): RunState {
  const call = state.calls[event.callId];
  if (call === undefined) return dropped(state);
  // A repeated result is idempotent, so a duplicate cannot fire a second packet. A `denied` call is
  // never reopened (spec 03, section 5): approving after a denial needs a new call.
  if (call.state === "done" || call.state === "error" || call.state === "denied") return state;

  const draft = draftOf(state);
  patchCall(draft, event.callId, { state: "done", durationMs: event.durationMs });
  reStatus(draft, call.nodeSlug);
  setNode(draft, call.nodeSlug, {
    telemetry: toolResultTelemetry(event, state.graph.kindBySlug[call.nodeSlug]),
  });
  bumpEdge(draft, call.nodeSlug, "inbound");

  // The content ids this result returned are lit for the rest of the run, in the order the result
  // lists them, which is the order the camera frames them in.
  const litIds: string[] = [];
  for (const id of event.sourceIds) {
    if (draft.items[id] !== true) draft.items = { ...draft.items, [id]: true };
    litIds.push(id);
  }

  // The contact run's own path: the send is the last thing the run was waiting for (ruling P3).
  if (draft.finished && call.approvalId !== null && !anyAwaiting(draft.calls)) {
    draft.phase = "VERIFIED";
  }

  appendEvent(draft, event);
  focusOn(draft, "tool-result", [state.graph.agentSlug, call.nodeSlug, ...litIds]);
  return draft;
}

function onToolError(state: RunState, event: ToolErrorEvent): RunState {
  const call = state.calls[event.callId];
  if (call === undefined) return dropped(state);
  if (call.state === "error" || call.state === "denied") return state;

  const draft = draftOf(state);
  patchCall(draft, event.callId, { state: "error" });
  reStatus(draft, call.nodeSlug);
  setNode(draft, call.nodeSlug, { telemetry: toolErrorTelemetry(event) });

  // The human approved and the send did not happen, which is the one way a contact run fails
  // (D-018, ruling P3). A tool error inside a run is not a failed run: the run continues.
  if (draft.finished && call.approvalId !== null && !anyAwaiting(draft.calls)) {
    draft.phase = "FAILED";
  }

  appendEvent(draft, event);
  focusOn(draft, "tool-error", [state.graph.agentSlug, call.nodeSlug]);
  return draft;
}

function onApprovalRequest(state: RunState, event: ApprovalRequestEvent): RunState {
  const call = state.calls[event.callId];
  if (call === undefined || call.state !== "open") return dropped(state);

  const draft = draftOf(state);
  // The draft is optional: empty on the replay path, the model's on the live path (ruling P1).
  patchCall(draft, event.callId, {
    state: "awaiting-approval",
    approvalId: event.approvalId,
    draft: event.draft ?? null,
  });
  reStatus(draft, call.nodeSlug);
  setNode(draft, call.nodeSlug, { telemetry: AWAITING_APPROVAL_TELEMETRY });
  appendEvent(draft, event);
  focusOn(draft, "approval-request", [state.graph.agentSlug, call.nodeSlug]);
  return draft;
}

function onApprovalResponse(state: RunState, event: ApprovalResponseEvent): RunState {
  const call = state.calls[event.callId];
  if (call === undefined || call.state !== "awaiting-approval") return dropped(state);

  const draft = draftOf(state);
  if (event.approved) {
    patchCall(draft, event.callId, { state: "open" });
    reStatus(draft, call.nodeSlug);
    setNode(draft, call.nodeSlug, { telemetry: SENDING_TELEMETRY });
  } else {
    // A denial ends the run **neutral** (ruling P3, revised after the design QA). Nothing was
    // sent, so `VERIFIED` would overclaim and `FAILED` would blame the visitor for a decision they
    // made on purpose: the phase goes back to `IDLE`, which is a grey pill and a neutral strip
    // dot. The evaluator's verdict is a fact about the answer and is left exactly as it was.
    patchCall(draft, event.callId, { state: "denied" });
    reStatus(draft, call.nodeSlug);
    setNode(draft, call.nodeSlug, { telemetry: DENIED_TELEMETRY });
    if (draft.finished) draft.phase = "IDLE";
  }
  appendEvent(draft, event);
  focusOn(draft, "approval-response", [state.graph.agentSlug, call.nodeSlug]);
  return draft;
}

function onSynthesisStart(state: RunState, event: SynthesisStartEvent): RunState {
  // A multi-step run that writes text in two steps is normal, not malformed.
  if (state.phase === "SYNTHESIZING") return state;
  if (state.phase !== "PLANNING" && state.phase !== "ROUTING") return dropped(state);

  const draft = draftOf(state);
  draft.phase = "SYNTHESIZING";
  appendEvent(draft, event);
  focusOn(draft, "synthesis-start", [state.graph.agentSlug]);
  return draft;
}

function onBlock(state: RunState, event: BlockEvent): RunState {
  // `IDLE` means "no run has started" before a run and "the visitor denied the send" after one
  // (ruling P3, revised). A block before a run is a dropped event; the form the contact card
  // returns to after a denial is not, so the guard asks whether a run happened at all.
  if (state.phase === "IDLE" && !state.finished) return dropped(state);

  const draft = draftOf(state);
  const blocks = state.output.blocks + 1;
  draft.output = { status: state.finished ? "done" : "active", blocks };
  appendEvent(draft, event);
  focusOn(draft, "block", [state.graph.agentSlug, OUTPUT_ID]);
  return draft;
}

function onEvalResult(state: RunState, event: EvalResultEvent): RunState {
  if (state.phase === "IDLE") return dropped(state);

  const draft = draftOf(state);
  draft.evalChecks = event.checks;
  draft.verdict = event.verdict;

  const focusIds: string[] = [];
  const checks = { ...draft.checks };
  for (const check of event.checks) {
    checks[check.name] = { status: check.pass ? "pass" : "fail", detail: check.detail };
    focusIds.push(check.name);
  }
  draft.checks = checks;

  const { evaluatorSlug } = state.graph;
  if (evaluatorSlug !== null) {
    setNode(draft, evaluatorSlug, {
      status: event.verdict,
      telemetry: verdictTelemetry(event.checks, event.verdict),
    });
    focusIds.push(evaluatorSlug);
  }

  appendEvent(draft, event);
  focusOn(draft, "eval-result", [...focusIds, state.graph.agentSlug]);
  return draft;
}

function onRunFinish(state: RunState, event: RunFinishEvent): RunState {
  if (state.phase === "IDLE") return dropped(state);

  const draft = draftOf(state);
  const awaiting = anyAwaiting(state.calls);
  for (const call of Object.values(state.calls)) {
    if (call.state === "open") patchCall(draft, call.callId, { state: "done" });
  }
  for (const slug of Object.keys(draft.nodes)) {
    if (draft.graph.kindBySlug[slug] === "evaluator") continue;
    reStatus(draft, slug);
  }

  draft.phase = awaiting
    ? "AWAITING_APPROVAL"
    : state.verdict === "verified"
      ? "VERIFIED"
      : "FAILED";
  draft.usage = event.usage;
  draft.totalMs = event.totalMs;
  draft.finished = true;
  // A run that produced no block leaves the output idle: nothing arrived, so nothing is shown.
  if (state.output.blocks > 0) draft.output = { ...state.output, status: "done" };
  appendEvent(draft, event);
  focusOn(draft, "run-finish", []);
  return draft;
}

function onRunError(state: RunState, event: RunErrorEvent): RunState {
  const draft = draftOf(state);
  for (const call of Object.values(state.calls)) {
    if (call.state === "open" || call.state === "awaiting-approval") {
      patchCall(draft, call.callId, { state: "error" });
    }
  }
  for (const slug of Object.keys(draft.nodes)) {
    if (draft.graph.kindBySlug[slug] === "evaluator") continue;
    reStatus(draft, slug);
  }
  draft.phase = "ERROR";
  draft.errorMessage = event.message;
  draft.finished = true;
  appendEvent(draft, event);
  focusOn(draft, "run-error", [state.graph.agentSlug]);
  return draft;
}

// The one way graph state changes (rule 2). Pure, total over every state × event pair, and the same
// object by reference whenever an event changes nothing. The transition table is spec 02, section
// 4.2; `text-delta` is the stage's channel and never reaches the graph.
export function reduce(state: RunState, event: AgentEvent): RunState {
  if (state.finished && !acceptedAfterFinish(state, event)) return state;

  switch (event.type) {
    case "run-start":
      return onRunStart(state, event);
    case "tool-call":
      return onToolCall(state, event);
    case "tool-result":
      return onToolResult(state, event);
    case "tool-error":
      return onToolError(state, event);
    case "approval-request":
      return onApprovalRequest(state, event);
    case "approval-response":
      return onApprovalResponse(state, event);
    case "synthesis-start":
      return onSynthesisStart(state, event);
    case "text-delta":
      return state;
    case "block":
      return onBlock(state, event);
    case "eval-result":
      return onEvalResult(state, event);
    case "run-finish":
      return onRunFinish(state, event);
    case "run-error":
      return onRunError(state, event);
  }
}

export function reduceAll(state: RunState, events: readonly AgentEvent[]): RunState {
  return events.reduce(reduce, state);
}
