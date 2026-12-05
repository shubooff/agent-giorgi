import type { ToolName } from "@/lib/schema";

// The per-request record of what the tools did (spec 04 section 3.3), ported from
// `archive/a-agent-runtime` and re-keyed. Created in the handler and never at module scope (rule
// 18): Vercel serves concurrent requests from one process, so a ledger shared between two runs
// would mix one visitor's tool results into another's.
//
// Keyed by `toolCallId`, which each `execute` receives as `options.toolCallId`. The archived ledger
// matched entries by tool name in arrival order, so a call the adapter dropped shifted every later
// duration of that tool onto the wrong call (finding L4). Keyed by call id, an entry belongs to
// exactly one event. The adapter and, from S-3, the evaluator read the same entries, so a number on
// screen and a number in a check are one measurement.

export type LedgerEntry = {
  readonly callId: string;
  readonly tool: ToolName;
  readonly input: unknown;
  readonly durationMs: number;
} & (
  | { readonly ok: true; readonly output: unknown }
  | { readonly ok: false; readonly message: string }
);

export type RunLedgerSnapshot = readonly LedgerEntry[];

export type RunLedger = {
  readonly record: (
    callId: string,
    tool: ToolName,
    input: unknown,
    output: unknown,
    durationMs: number,
  ) => void;
  readonly fail: (
    callId: string,
    tool: ToolName,
    input: unknown,
    cause: unknown,
    durationMs: number,
  ) => void;
  // The entry for this call, or null when `execute` never ran for it (an input the SDK refused).
  readonly get: (callId: string) => LedgerEntry | null;
  readonly snapshot: () => RunLedgerSnapshot;
};

// A tool's own error text, capped to the event's limit. Tool errors are this project's own
// messages (a Zod parse of an input, a broken registry invariant), never a provider's.
export function toolErrorMessage(cause: unknown): string {
  const text = cause instanceof Error ? cause.message : String(cause);
  const trimmed = text.trim();
  if (trimmed.length === 0) return "The tool failed.";
  return trimmed.length > 300 ? `${trimmed.slice(0, 299)}…` : trimmed;
}

export function createRunLedger(): RunLedger {
  const entries = new Map<string, LedgerEntry>();

  return {
    record: (callId, tool, input, output, durationMs) => {
      entries.set(callId, { callId, tool, input, output, durationMs, ok: true });
    },
    fail: (callId, tool, input, cause, durationMs) => {
      entries.set(callId, {
        callId,
        tool,
        input,
        durationMs,
        ok: false,
        message: toolErrorMessage(cause),
      });
    },
    get: (callId) => entries.get(callId) ?? null,
    snapshot: () => [...entries.values()],
  };
}

// The wrapper `tool({ execute })` receives, so the duration measured is the tool's own time and not
// the model's (spec 04 section 3.3). `performance.now()` rather than `Date.now()`: a monotonic
// clock cannot be moved backwards by a time sync in the middle of a run.
export function measured<I, O>(
  name: ToolName,
  fn: (input: I) => Promise<O>,
  ledger: RunLedger,
): (input: I, options: { readonly toolCallId: string }) => Promise<O> {
  return async (input, options) => {
    const started = performance.now();
    const elapsed = (): number => Math.max(0, Math.round(performance.now() - started));
    try {
      const output = await fn(input);
      ledger.record(options.toolCallId, name, input, output, elapsed());
      return output;
    } catch (cause) {
      ledger.fail(options.toolCallId, name, input, cause, elapsed());
      throw cause;
    }
  };
}
