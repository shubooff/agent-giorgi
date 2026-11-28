import type {
  AgentConfig,
  AgentEvent,
  AgentPhase,
  ContactDraft,
  EvalCheck,
  EvaluatorStatus,
  EvalVerdict,
  MemoryStatus,
  NodeKind,
  ToolStatus,
  Usage,
} from "@/lib/schema";

export type NodeStatus = MemoryStatus | ToolStatus | EvaluatorStatus;
export type CallOutcome = "open" | "done" | "error" | "awaiting-approval" | "denied";
export type EvalCheckName = EvalCheck["name"];
export type RunAttr = "idle" | "running" | "awaiting-approval" | "finished";

export const EVAL_CHECK_NAMES: readonly EvalCheckName[] = [
  "schema",
  "grounding",
  "tool-use",
  "completion",
];

// The focus id of the answer output. The graph grew a world with a camera (D-026) and the output is
// the one framed thing that is not a config node yet, so the camera resolves this id itself.
export const OUTPUT_ID = "output";

export type CallState = {
  readonly callId: string;
  readonly nodeSlug: string;
  readonly tool: string;
  readonly state: CallOutcome;
  readonly approvalId: string | null;
  readonly draft: ContactDraft | null;
  // The waterfall's row: where the call started in run time and how long it took. Both are recorded
  // event fields, never a clock read here (rule 3).
  readonly seq: number;
  readonly startMs: number;
  readonly durationMs: number | null;
};

export type NodeState = {
  readonly status: NodeStatus;
  readonly telemetry: string | null;
};

export type EdgeState = { readonly outbound: number; readonly inbound: number };

export type CheckState = {
  readonly status: "idle" | "pass" | "fail";
  readonly detail: string | null;
};

export type OutputState = {
  readonly status: "idle" | "active" | "done";
  readonly blocks: number;
};

export type FocusKind = "idle" | AgentEvent["type"];

// `ids` holds node slugs, content ids and check names together, because the camera frames whatever
// is active and those three are what can be active. An empty `ids` is the overview: frame the whole
// world, which is the idle state and the state after a run has finished.
export type Focus = {
  readonly kind: FocusKind;
  readonly ids: readonly string[];
  readonly at: number;
};

export type StepRow = {
  readonly index: number;
  readonly seq: number;
  readonly atMs: number;
  readonly type: AgentEvent["type"];
  readonly nodeSlug: string | null;
  readonly detail: string | null;
};

// Built once from the config by `initialState` and carried through every transition, so `reduce`
// keeps the signature spec 02 section 4.2 gives it — `(state, event) => state`, with no second
// argument — and a restart can rebuild a fresh run without being handed the config again.
export type GraphIndex = {
  readonly agentSlug: string;
  readonly evaluatorSlug: string | null;
  readonly kindBySlug: Readonly<Record<string, NodeKind>>;
  readonly edgeIds: readonly string[];
  readonly edgeIdByTarget: Readonly<Record<string, string>>;
};

export type RunState = {
  readonly phase: AgentPhase;
  readonly source: "replay" | "live" | null;
  readonly runId: string | null;
  readonly queryId: string | null;
  readonly prompt: string | null;
  readonly finished: boolean;
  readonly calls: Readonly<Record<string, CallState>>;
  readonly nodes: Readonly<Record<string, NodeState>>;
  readonly edges: Readonly<Record<string, EdgeState>>;
  readonly items: Readonly<Record<string, boolean>>;
  readonly checks: Readonly<Record<EvalCheckName, CheckState>>;
  readonly output: OutputState;
  readonly focus: Focus;
  readonly events: readonly AgentEvent[];
  readonly evalChecks: readonly EvalCheck[] | null;
  readonly verdict: EvalVerdict | null;
  readonly usage: Usage | null;
  readonly totalMs: number | null;
  readonly errorMessage: string | null;
  readonly dropped: number;
  readonly graph: GraphIndex;
};

const IDLE_CHECK: CheckState = { status: "idle", detail: null };
const IDLE_FOCUS: Focus = { kind: "idle", ids: [], at: 0 };
const IDLE_OUTPUT: OutputState = { status: "idle", blocks: 0 };

export function buildGraphIndex(config: AgentConfig): GraphIndex {
  const kindBySlug: Record<string, NodeKind> = {};
  let agentSlug = "";
  let evaluatorSlug: string | null = null;

  for (const node of config.graph.nodes) {
    kindBySlug[node.slug] = node.kind;
    if (node.kind === "agent") agentSlug = node.slug;
    if (node.kind === "evaluator") evaluatorSlug = node.slug;
  }

  // Only the agent's outbound edges carry packets, so the index holds one edge per target and the
  // reducer never searches the edge list.
  const edgeIdByTarget: Record<string, string> = {};
  for (const edge of config.graph.edges) {
    if (edge.from === agentSlug) edgeIdByTarget[edge.to] = edge.id;
  }

  return {
    agentSlug,
    evaluatorSlug,
    kindBySlug,
    edgeIds: config.graph.edges.map((edge) => edge.id),
    edgeIdByTarget,
  };
}

function idleChecks(): Record<EvalCheckName, CheckState> {
  return {
    schema: IDLE_CHECK,
    grounding: IDLE_CHECK,
    "tool-use": IDLE_CHECK,
    completion: IDLE_CHECK,
  };
}

export function emptyRun(graph: GraphIndex): RunState {
  const nodes: Record<string, NodeState> = {};
  for (const slug of Object.keys(graph.kindBySlug)) {
    nodes[slug] = { status: "idle", telemetry: null };
  }

  const edges: Record<string, EdgeState> = {};
  for (const id of graph.edgeIds) edges[id] = { outbound: 0, inbound: 0 };

  return {
    phase: "IDLE",
    source: null,
    runId: null,
    queryId: null,
    prompt: null,
    finished: false,
    calls: {},
    nodes,
    edges,
    items: {},
    checks: idleChecks(),
    output: IDLE_OUTPUT,
    focus: IDLE_FOCUS,
    events: [],
    evalChecks: null,
    verdict: null,
    usage: null,
    totalMs: null,
    errorMessage: null,
    dropped: 0,
    graph,
  };
}

export function initialState(config: AgentConfig): RunState {
  return emptyRun(buildGraphIndex(config));
}

export function runAttr(phase: AgentPhase): RunAttr {
  if (phase === "IDLE") return "idle";
  if (phase === "PLANNING" || phase === "ROUTING" || phase === "SYNTHESIZING") return "running";
  if (phase === "AWAITING_APPROVAL") return "awaiting-approval";
  return "finished";
}

// A node's status is derived from its own calls, never written per node: the model may call one tool
// twice in a run and AI SDK 7 emits parallel calls within a step (spec 02, section 4.1).
export function deriveStatus(calls: Readonly<Record<string, CallState>>, slug: string): NodeStatus {
  let any = false;
  let hasError = false;
  let hasAwaiting = false;
  let hasDenied = false;
  let hasOpen = false;

  for (const call of Object.values(calls)) {
    if (call.nodeSlug !== slug) continue;
    any = true;
    if (call.state === "error") hasError = true;
    else if (call.state === "awaiting-approval") hasAwaiting = true;
    else if (call.state === "denied") hasDenied = true;
    else if (call.state === "open") hasOpen = true;
  }

  if (hasError) return "error";
  if (hasAwaiting) return "awaiting-approval";
  if (hasDenied && !hasOpen) return "denied";
  if (hasOpen) return "active";
  if (any) return "done";
  return "idle";
}

export function anyAwaiting(calls: Readonly<Record<string, CallState>>): boolean {
  return Object.values(calls).some((call) => call.state === "awaiting-approval");
}

export function pendingApprovalCall(state: RunState): CallState | null {
  return Object.values(state.calls).find((call) => call.state === "awaiting-approval") ?? null;
}

// The waterfall reads the run's own calls in the order they were made. `seq` is the position of the
// `tool-call` event in the run, so the order is the recorded one and ties cannot exist.
export function callList(state: RunState): readonly CallState[] {
  return Object.values(state.calls).toSorted((a, b) => a.seq - b.seq);
}
