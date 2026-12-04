import type { AgentEvent } from "@/lib/schema";

// Spec 03 section 7.1: the Trace tab, built from the events alone (rule 3). Every row, every JSON
// line and every total is a field of an event, formatted and never computed: nothing here sums,
// counts or times anything the events did not carry. The tab's island renders what these return;
// the formatting lives here, outside `src/components/`, so the rules script's unit check (a digit
// followed by `ms` in a component's text) keeps meaning what it says.

export type TraceRow = {
  // `seq` with the type: the contact run's events after `run-finish` keep counting, so a seq is
  // unique within a run, and the type keeps a malformed duplicate from sharing a key.
  readonly key: string;
  // The event's own `atMs`, never the time the pacer released it.
  readonly t: string;
  readonly type: AgentEvent["type"];
  readonly detail: string;
};

type Check = { readonly name: string; readonly pass: boolean; readonly detail: string };

// A passing check reads as its name and a tick, as the board draws it; a failing one keeps its
// detail, which is what a reader of the trace needs (D-051). The raw JSON has every detail.
function checks(verdict: string, list: readonly Check[]): string {
  const parts = list.map((check) =>
    check.pass ? `${check.name} ✓` : `${check.name} ✗ ${check.detail}`,
  );
  return [verdict, ...parts].join(" · ");
}

// What `JSON.stringify` writes for a value, or `null` for one it cannot (a tool's input is the
// union's one unknown and is capped by its schema, so this is a guard, not a path).
function compact(value: unknown): string {
  try {
    return JSON.stringify(value) ?? "null";
  } catch {
    return "null";
  }
}

export function traceDetail(event: AgentEvent): string {
  switch (event.type) {
    case "run-start":
      return `“${event.prompt}” · ${event.queryId ?? event.source}`;
    case "gate-result":
      return checks(event.verdict, event.checks);
    case "context-ready":
      return `${event.promptChars} chars · ${event.toolCount} tools`;
    case "step-start":
      return `step ${event.step}`;
    case "tool-call":
      return `${event.callId} ${event.tool} ${compact(event.input)}`;
    case "tool-result":
      return `${event.callId} ${event.tool} → ${event.summary} · ${event.itemCount} items · ${event.durationMs} ms`;
    case "tool-error":
      return `${event.callId} ${event.tool} ✗ ${event.message} · ${event.durationMs} ms`;
    case "step-finish":
      return `step ${event.step} · ${event.finishReason}`;
    case "approval-request":
      return `${event.callId} ${event.tool} · ${event.draft.intent}`;
    case "approval-response":
      return `${event.callId} · ${event.approved ? "approved" : "denied"}`;
    case "text-delta":
      return event.text;
    case "block":
      return `${event.block.card} · ${event.block.id}`;
    case "eval-result":
      return checks(event.verdict, event.checks);
    case "run-finish":
      return `${event.usage.steps} steps · ${event.totalMs} ms`;
    case "run-error":
      return event.message;
  }
}

export function traceRow(event: AgentEvent): TraceRow {
  return {
    key: `${event.seq}-${event.type}`,
    t: `${event.atMs}ms`,
    type: event.type,
    detail: traceDetail(event),
  };
}

// --- The raw JSON view ----------------------------------------------------------------------------

// One piece of a JSON line: a key, a string, a number, or the punctuation, `true`, `false` and
// `null` between them. The view renders `k`, `s` and `n` in spans the board styles without any
// signal colour (spec 02 section 13.13).
export type JsonToken = { readonly kind: "k" | "s" | "n" | "p"; readonly text: string };

function push(tokens: JsonToken[], kind: JsonToken["kind"], text: string): void {
  const last = tokens.at(-1);
  if (kind === "p" && last !== undefined && last.kind === "p") {
    tokens[tokens.length - 1] = { kind: "p", text: last.text + text };
    return;
  }
  tokens.push({ kind, text });
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Walks a value as `JSON.stringify` would: undefined and functions are left out of objects and
// written as null in arrays, and every primitive is written by `JSON.stringify` itself, so the
// tokens joined are exactly its output (a unit test holds that).
function walk(value: unknown, tokens: JsonToken[]): void {
  if (typeof value === "string") {
    push(tokens, "s", JSON.stringify(value));
    return;
  }
  if (typeof value === "number") {
    push(tokens, Number.isFinite(value) ? "n" : "p", JSON.stringify(value));
    return;
  }
  if (Array.isArray(value)) {
    push(tokens, "p", "[");
    value.forEach((item: unknown, index) => {
      if (index > 0) push(tokens, "p", ",");
      if (item === undefined || typeof item === "function" || typeof item === "symbol") {
        push(tokens, "p", "null");
      } else {
        walk(item, tokens);
      }
    });
    push(tokens, "p", "]");
    return;
  }
  if (isRecord(value)) {
    push(tokens, "p", "{");
    let first = true;
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined || typeof item === "function" || typeof item === "symbol") continue;
      if (!first) push(tokens, "p", ",");
      first = false;
      push(tokens, "k", JSON.stringify(key));
      push(tokens, "p", ":");
      walk(item, tokens);
    }
    push(tokens, "p", "}");
    return;
  }
  // true, false, null.
  push(tokens, "p", JSON.stringify(value) ?? "null");
}

// The event with `seq`, `atMs` and `type` first, as the board writes them, and every other field in
// the order the event carries it. Nothing is added and nothing is left out: it is the event.
export function orderedEvent(event: AgentEvent): Readonly<Record<string, unknown>> {
  const { seq, atMs, type, ...rest } = event;
  return { seq, atMs, type, ...rest };
}

export function jsonTokens(event: AgentEvent): readonly JsonToken[] {
  const tokens: JsonToken[] = [];
  walk(orderedEvent(event), tokens);
  return tokens;
}

// --- Totals ---------------------------------------------------------------------------------------

export type TraceTotal = { readonly name: string; readonly value: string };

// The run's totals as `run-finish` carries them (spec 03 section 7.1), or null before it arrives. A
// null token count or finish reason is an empty cell, never 0.
export function traceTotals(events: readonly AgentEvent[]): readonly TraceTotal[] | null {
  const finish = events.find((event) => event.type === "run-finish");
  if (finish === undefined || finish.type !== "run-finish") return null;
  const cell = (value: number | string | null): string => (value === null ? "" : String(value));
  return [
    { name: "inputTokens", value: cell(finish.usage.inputTokens) },
    { name: "outputTokens", value: cell(finish.usage.outputTokens) },
    { name: "steps", value: cell(finish.usage.steps) },
    { name: "finishReason", value: cell(finish.usage.finishReason) },
    { name: "totalMs", value: cell(finish.totalMs) },
  ];
}

// The dropped count's line, shown only above zero: the count is the run state's own field.
export function droppedLine(dropped: number, words: string): string | null {
  return dropped > 0 ? `dropped ${dropped} · ${words}` : null;
}
