import type {
  AgentConfig,
  AnswerCard,
  ApprovalStatus,
  ContactDraft,
  ContextCardId,
  ContextCardStatus,
  GateCheck,
  GateStatus,
  LoopStep,
  LoopStepStatus,
  RunLabelStatus,
  ToolCardStatus,
  ToolName,
} from "@/lib/schema";
import {
  type AnswerState,
  answerLine,
  answerOf,
  emptyAnswer,
  stepText,
  withoutCitations,
} from "./answer";
import { isCommandText } from "@/lib/ui/ask";
import { type CallState, callsInOrder, hasEnded, lastStep, type RunState } from "./state";

// Spec 02 §7. Pure functions of run state and, where named, of the config. Every number and label
// here is read from a field an event carried (rule 3); nothing is stored, timed or estimated.

// The parts of the config the selectors read: limits, the tools' `later` flags and the cards' idle
// lines. The page hands the client exactly this slice.
export type RunConfig = Pick<AgentConfig, "model" | "tools" | "contextCards">;

// Every status a selector returns is a type of spec 01 §1.2's schemas, and nothing here spells
// another list (rule 12); tests/unit/status-values.test.ts checks the two cannot drift apart. The
// loop's order, where a component needs it, is LoopStepSchema.options.

const NO_CHECKS: readonly GateCheck[] = [];

// v18's own formatter (agent-v18.html, fmtMs), applied to recorded values only.
export function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function anyCall(state: RunState, test: (call: CallState) => boolean): boolean {
  return Object.values(state.calls).some(test);
}

function stepHasCall(state: RunState, step: number): boolean {
  return anyCall(state, (call) => call.step === step);
}

export function loopPhase(state: RunState): LoopStep | null {
  if (state.status === "idle" || hasEnded(state)) return null;
  if (anyCall(state, (call) => call.status === "open")) return "call";
  const last = lastStep(state);
  // The gate and context moments, a refused gate, and an MCP run outside its one call.
  if (last === null) return null;
  if (last.finishMs !== null) return last.finishReason === "tool-calls" ? "read" : "answer";
  if (!stepHasCall(state, last.step)) return last.step === 1 ? "plan" : "answer";
  return "call";
}

// Which phases this run has reached, read from what the events left in state: Plan once step 1
// started, Call once any tool was called, Read once a step finished on tool calls, Answer once a
// step finished for any other reason. A later step that has not called a tool yet is Answer while
// it is open (loopPhase), but it has answered nothing until it finishes without calling one, so a
// step that goes on to call a tool leaves Answer idle (D-039).
function reached(state: RunState): Record<LoopStep, boolean> {
  const finished = (step: RunState["steps"][number]): boolean => step.finishMs !== null;
  return {
    plan: state.steps.length > 0,
    call: state.callOrder.length > 0,
    read: state.steps.some((step) => finished(step) && step.finishReason === "tool-calls"),
    answer: state.steps.some((step) => finished(step) && step.finishReason !== "tool-calls"),
  };
}

export function loopSteps(state: RunState): Record<LoopStep, LoopStepStatus> {
  const phase = loopPhase(state);
  const seen = reached(state);
  const status = (step: LoopStep): LoopStepStatus =>
    step === phase ? "active" : seen[step] ? "done" : "idle";
  return {
    plan: status("plan"),
    call: status("call"),
    read: status("read"),
    answer: status("answer"),
  };
}

export function stepCounter(state: RunState): string {
  if (state.source === "mcp") return "mcp call";
  if (state.usage !== null) return plural(state.usage.steps, "step", "steps");
  const last = lastStep(state);
  return last === null ? "idle" : `step ${last.step}`;
}

export function meter(state: RunState): string {
  if (state.totalMs === null) return "";
  return `${plural(state.callOrder.length, "call", "calls")} · ${formatMs(state.totalMs)}`;
}

// The think line (spec 02 §7.2, D-042 item 2 as amended by D-043): the config's idle sentence before
// any run; after a `run-error`, that event's message, which is the one place on the board it is
// true (spec 07 §4.1, `run-error` 1a); otherwise empty until the answer accumulator (U-7) gives it
// the text the model wrote in the current step. Never a phrase of its own (rule 3).
// While the run plays, the text the model wrote in the current step, from the answer accumulator;
// empty when it wrote none, and empty once the run has finished (D-045, the answer board).
export function thinkLine(
  state: RunState,
  idle: string,
  answer: AnswerState = emptyAnswer(),
): string {
  if (state.status === "idle") return idle;
  if (state.status === "error") return state.errorMessage ?? "";
  if (state.status !== "running") return "";
  const text = stepText(answer, state.runId, lastStep(state)?.step ?? null);
  return withoutCitations(text, citedIds(state, answer));
}

export type GateCard = {
  readonly s: GateStatus;
  readonly verdict: string;
  readonly checks: readonly GateCheck[];
};

// The ask text is UI state (spec 02 §9.2), passed in by the gate's island: it is the one place it
// reaches a run card, and only while no run is in progress (spec 02 §7.3's typing row, D-047): before
// any run, or once the last one has ended. `askUnknown` is the ask box's verdict on a command that
// matched none or several (spec 03 §3.3), shown on the same terms until the box changes. What counts
// as a command is the ask box's own `isCommandText`, leading spaces aside, so the gate never reads
// `N chars` for text the box runs as a command (review of batch b-9, finding 2).
export function gateCard(state: RunState, askText = "", askUnknown = false): GateCard {
  const inProgress = state.status === "running" || state.status === "awaiting-approval";
  if (!inProgress && askUnknown) {
    return { s: "listen", verdict: "unknown · try /help", checks: NO_CHECKS };
  }
  if (!inProgress && askText.length > 0) {
    return {
      s: "listen",
      verdict: isCommandText(askText) ? "command" : `${askText.length} chars`,
      checks: NO_CHECKS,
    };
  }
  if (state.source === "mcp") return { s: "quiet", verdict: "not used · mcp", checks: NO_CHECKS };
  const gate = state.gate;
  if (gate === null) {
    return state.status === "running"
      ? { s: "active", verdict: "screening", checks: NO_CHECKS }
      : { s: "idle", verdict: "armed", checks: NO_CHECKS };
  }
  if (gate.verdict === "pass") {
    return {
      s: "pass",
      verdict: `pass · ${plural(gate.checks.length, "check", "checks")}`,
      checks: gate.checks,
    };
  }
  const failing = gate.checks.find((check) => !check.pass);
  return {
    s: "refuse",
    verdict: failing === undefined ? "refused" : `refused · ${failing.name}`,
    checks: gate.checks,
  };
}

export type CardView<S extends string> = { readonly s: S; readonly line: string | null };

export function toolCard(
  state: RunState,
  tool: ToolName,
  config: RunConfig,
): CardView<ToolCardStatus> {
  if (config.tools.find((entry) => entry.name === tool)?.status === "later") {
    return { s: "later", line: null };
  }
  const calls = callsInOrder(state).filter((call) => call.tool === tool);
  const has = (status: CallState["status"]): boolean =>
    calls.some((call) => call.status === status);
  if (has("awaiting-approval")) return { s: "awaiting", line: null };
  if (has("sending")) return { s: "sending", line: "sending" };
  // A live call wins over an earlier error, so a retry shows as running (rule 7, D-039).
  if (!hasEnded(state) && has("open")) return { s: "active", line: null };
  // An open call after the run finished never got its result: the card says so.
  const failed = calls.find(
    (call) => call.status === "error" || (call.status === "open" && hasEnded(state)),
  );
  if (failed !== undefined) return { s: "error", line: failed.message ?? "no result" };
  if (has("denied")) return { s: "denied", line: "denied" };
  if (has("done")) return { s: "done", line: null };
  return { s: state.status === "idle" ? "idle" : "quiet", line: null };
}

export function toolCardStatus(state: RunState, tool: ToolName, config: RunConfig): ToolCardStatus {
  return toolCard(state, tool, config).s;
}

function contextBase(state: RunState): ContextCardStatus {
  if (state.source === "mcp") return "quiet";
  if (state.gate === null || state.gate.verdict === "refuse") return "idle";
  if (state.context !== null) return "done";
  // Assembling is live only while the run is: a run that ended between the gate and context-ready
  // assembled nothing, as the gate card says of a run that ended before its gate (§7.3).
  return state.status === "running" ? "active" : "idle";
}

function cachedTokens(state: RunState): number {
  let total = 0;
  for (const step of state.steps) {
    const cached = step.usage?.cachedInputTokens;
    if (typeof cached === "number") total += cached;
  }
  return total;
}

export function contextCard(
  state: RunState,
  key: ContextCardId,
  config: RunConfig,
): CardView<ContextCardStatus> {
  const caption = config.contextCards.find((card) => card.id === key)?.caption ?? null;
  const base = contextBase(state);
  const finished = state.totalMs !== null;
  const assembled = base !== "quiet" && base !== "idle";
  const context = state.context;

  switch (key) {
    case "question":
      return {
        s: base,
        line:
          context === null
            ? caption
            : `${context.promptChars} / ${config.model.maxPromptChars} chars · no history`,
      };
    case "profile": {
      // The provider reports cached input only at a step's end; a null or a zero says nothing.
      const cached = cachedTokens(state);
      return {
        s: base,
        line: cached > 0 ? `cache hit · ${cached.toLocaleString("en-US")} tokens` : caption,
      };
    }
    case "tools":
      return {
        s: assembled && loopPhase(state) === "plan" ? "active" : base,
        line:
          context === null
            ? caption
            : `${plural(context.toolCount, "tool", "tools")} · JSON schemas`,
      };
    case "limits": {
      const last = lastStep(state);
      const open = last !== null && last.finishMs === null && state.status === "running";
      return {
        s: !assembled ? base : open ? "active" : finished ? "done" : base,
        line:
          context === null
            ? caption
            : `step ${last?.step ?? 0} / ${config.model.maxSteps} · ${config.model.maxOutputTokens.toLocaleString("en-US")} tokens out`,
      };
    }
    case "format":
      return {
        s: !assembled ? base : loopPhase(state) === "answer" ? "active" : finished ? "done" : base,
        line: caption,
      };
    default:
      return { s: base, line: caption };
  }
}

export type RunLabel = { readonly s: RunLabelStatus; readonly text: string };

export function runStateLabel(state: RunState): RunLabel {
  switch (state.status) {
    case "idle":
      return { s: "idle", text: "ready" };
    case "running":
      return { s: "busy", text: state.source === "mcp" ? "mcp call" : "working" };
    case "awaiting-approval":
      return { s: "busy", text: "awaiting approval" };
    case "error":
      return { s: "error", text: "error" };
    case "finished":
      break;
  }
  if (state.source === "mcp") return { s: "done", text: "returned" };
  if (state.gate?.verdict === "refuse") return { s: "done", text: "refused" };
  if (state.approval?.state === "denied") return { s: "done", text: "not sent" };
  if (state.approval?.state === "failed") return { s: "error", text: "not sent" };
  if (state.eval?.verdict === "failed") return { s: "error", text: "answered · failed checks" };
  if (state.eval?.verdict === "ungrounded") return { s: "error", text: "answered · ungrounded" };
  return { s: "done", text: "answered" };
}

// The evaluator's verdict and never more (D-019). Null before any run: the server renders the
// config's sentence there, and nothing here repeats it.
export function drawerStatus(state: RunState): string | null {
  if (state.status === "idle") return null;
  if (state.status === "error") return `error · ${state.errorMessage ?? "no message"}`;
  if (state.source === "mcp") return `mcp · ${plural(state.callOrder.length, "call", "calls")}`;
  if (state.gate?.verdict === "refuse") {
    const failing = state.gate.checks.find((check) => !check.pass);
    return failing === undefined ? "refused" : `refused · ${failing.name}: ${failing.detail}`;
  }
  const evaluation = state.eval;
  if (evaluation === null) {
    const last = lastStep(state);
    return last === null ? "working" : `working · step ${last.step}`;
  }
  if (evaluation.verdict === "verified") {
    const sources = plural(sourceCount(state), "source", "sources");
    return `verified · ${sources} · ${plural(state.callOrder.length, "call", "calls")}`;
  }
  if (evaluation.verdict === "ungrounded") {
    const toolUse = evaluation.checks.find((check) => check.name === "tool-use");
    return toolUse === undefined ? "ungrounded" : `ungrounded · ${toolUse.detail}`;
  }
  const failing = evaluation.checks.find((check) => !check.pass);
  return failing === undefined ? "failed" : `failed · ${failing.name}: ${failing.detail}`;
}

export type Counters = {
  readonly calls: number;
  readonly sources: number;
  readonly step: number;
  readonly maxSteps: number;
};

// The distinct content ids of the run's done calls, in the order the results returned them (spec 03
// section 6): read from the tool-result events, which are in arrival order.
export function answerSources(state: RunState): readonly string[] {
  const sources = new Set<string>();
  for (const event of state.events) {
    if (event.type !== "tool-result") continue;
    if (state.calls[event.callId]?.status !== "done") continue;
    for (const id of event.sourceIds) sources.add(id);
  }
  return [...sources];
}

// The ids the run's text may cite and the lines drop (D-046): every id a tool returned in this run,
// and every id one of its cards carries.
function citedIds(state: RunState, answer: AnswerState): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const event of state.events) {
    if (event.type === "tool-result") for (const id of event.sourceIds) ids.add(id);
  }
  for (const { card } of answerOf(answer, state.runId).cards) {
    for (const id of card.sourceIds) ids.add(id);
  }
  return ids;
}

function sourceCount(state: RunState): number {
  return answerSources(state).length;
}

export function counters(state: RunState, config: RunConfig): Counters {
  return {
    calls: state.callOrder.length,
    sources: sourceCount(state),
    step: lastStep(state)?.step ?? 0,
    maxSteps: config.model.maxSteps,
  };
}

// A call's number on its ticket and timeline segment: its place in callOrder, from 1. Null for a
// call the run never made.
export function callNumber(state: RunState, callId: string): number | null {
  const index = state.callOrder.indexOf(callId);
  return index === -1 ? null : index + 1;
}

// The MCP tab's recorded call (spec 05 section 6, D-052): the current run's first call when the run
// came over MCP, as the reducer stored it, or null. An MCP run makes one call and has no model, so
// there is no second call to choose between; a web run's calls are not MCP calls, so it has none.
export function mcpCall(state: RunState): CallState | null {
  if (state.source !== "mcp") return null;
  const first = state.callOrder[0];
  return first === undefined ? null : (state.calls[first] ?? null);
}

// The status line in parts, so the island can colour one of them (spec 07 section 3.9): the
// verified verdict in the eval signal, a failed verdict's first failing check in the HITL signal.
// The parts joined are always drawerStatus's words.
export type StatusPart = { readonly text: string; readonly tone: "ok" | "bad" | null };

export function drawerStatusParts(state: RunState): readonly StatusPart[] | null {
  const words = drawerStatus(state);
  if (words === null) return null;
  const evaluation = state.eval;
  if (state.status !== "error" && state.gate?.verdict !== "refuse" && evaluation !== null) {
    if (evaluation.verdict === "verified" && words.startsWith("verified")) {
      return [
        { text: "verified", tone: "ok" },
        { text: words.slice("verified".length), tone: null },
      ];
    }
    const failing = evaluation.checks.find((check) => !check.pass);
    const lead = "failed · ";
    if (evaluation.verdict === "failed" && failing !== undefined && words.startsWith(lead)) {
      return [
        { text: lead, tone: null },
        { text: failing.name, tone: "bad" },
        { text: words.slice(lead.length + failing.name.length), tone: null },
      ];
    }
  }
  return [{ text: words, tone: null }];
}

// The number in `Trace · N` (spec 03 section 5.1): every event of the trace, the run store's and
// the accumulator's.
export function traceCount(state: RunState, answer: AnswerState): number {
  return state.events.length + answerOf(answer, state.runId).events.length;
}

// What the Answer tab shows (spec 03 section 6, D-045). Before any run, the server's welcome pane.
// A refused gate and a run error say so. Otherwise the run composes, a skeleton under `composing`,
// until its first card lands or it ends; then the prompt, the answer line, the cards in arrival
// order with the tool that produced each, the sources, and once it has finished the follow-ups.
export type PaneCard = {
  readonly seq: number;
  readonly card: AnswerCard;
  readonly tool: CallState["tool"] | null;
};

// The contact run's draft card (spec 03 section 8.2): the run's own approval, the state its events
// left it in, and, once the send is settled, the message the browser's event carried: the server's
// summary for a send, the error for a failure (rule 3).
export type DraftView = {
  readonly runId: string;
  readonly callId: string;
  readonly draft: ContactDraft;
  readonly state: ApprovalStatus;
  readonly message: string | null;
};

export function draftView(state: RunState): DraftView | null {
  const { approval, runId } = state;
  if (approval === null || runId === null) return null;
  const call = state.calls[approval.callId];
  const message =
    approval.state === "sent"
      ? (call?.summary ?? null)
      : approval.state === "failed"
        ? (call?.message ?? null)
        : null;
  return { runId, callId: approval.callId, draft: approval.draft, state: approval.state, message };
}

export type AnswerPaneView =
  | { readonly kind: "welcome" }
  | { readonly kind: "composing" }
  | {
      readonly kind: "refused";
      readonly prompt: string;
      readonly checks: readonly GateCheck[];
    }
  | { readonly kind: "error"; readonly prompt: string | null; readonly message: string }
  | {
      readonly kind: "answer";
      readonly prompt: string;
      readonly line: string;
      readonly cards: readonly PaneCard[];
      // The draft card, on a run that asked for approval.
      readonly draft: DraftView | null;
      readonly sources: readonly string[];
      // The featured query whose follow-ups show, once the run has finished.
      readonly followUpsOf: string | null;
    };

// A card id is `<callId>-<n>` (spec 01): the call is everything before the last hyphen.
function cardTool(state: RunState, card: AnswerCard): CallState["tool"] | null {
  const callId = card.id.slice(0, card.id.lastIndexOf("-"));
  return state.calls[callId]?.tool ?? null;
}

export function answerPane(state: RunState, answer: AnswerState): AnswerPaneView {
  // A run-error with no run behind it (the loader's) is an error too.
  if (state.status === "error") {
    return { kind: "error", prompt: state.prompt, message: state.errorMessage ?? "" };
  }
  if (state.status === "idle" || state.runId === null) return { kind: "welcome" };
  const prompt = state.prompt ?? "";
  if (state.gate?.verdict === "refuse") {
    return { kind: "refused", prompt, checks: state.gate.checks.filter((check) => !check.pass) };
  }
  const own = answerOf(answer, state.runId);
  if (own.cards.length === 0 && !hasEnded(state)) return { kind: "composing" };
  return {
    kind: "answer",
    prompt,
    line: withoutCitations(answerLine(answer, state.runId), citedIds(state, answer)),
    cards: own.cards.map(({ seq, card }) => ({ seq, card, tool: cardTool(state, card) })),
    draft: draftView(state),
    sources: answerSources(state),
    followUpsOf: state.status === "finished" ? state.queryId : null,
  };
}
