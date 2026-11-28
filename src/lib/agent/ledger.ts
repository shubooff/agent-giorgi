import type { ToolName } from "@/lib/schema";

// The per-request record of what the tools did (spec 04, section 3.2). Created in the handler and
// never at module scope (rule 18): Vercel serves concurrent requests from one process, so a ledger
// shared between two runs would mix one visitor's tool results into another's evaluation.
//
// The adapter and the evaluator both read it, which is the point: a duration on screen and a
// duration in a check are the same measurement, not two readings of the same clock.

export type LedgerEntry = {
  readonly tool: ToolName;
  readonly input: unknown;
  readonly durationMs: number;
} & (
  | { readonly ok: true; readonly output: unknown }
  | { readonly ok: false; readonly message: string }
);

export type RunLedgerSnapshot = readonly LedgerEntry[];

export type RunLedger = {
  record: (tool: ToolName, input: unknown, output: unknown, durationMs: number) => void;
  fail: (tool: ToolName, input: unknown, cause: unknown, durationMs: number) => void;
  /**
   * The earliest entry for this tool that no event has claimed yet, claimed by this call. The
   * stream's `tool-result` parts for one tool arrive in the order its calls finished, so taking
   * them in order is what keeps two parallel `read_memory` calls from sharing one duration.
   */
  take: (tool: ToolName) => LedgerEntry | null;
  snapshot: () => RunLedgerSnapshot;
};

export function toolErrorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

export function createRunLedger(): RunLedger {
  const entries: LedgerEntry[] = [];
  const claimed = new Set<number>();

  return {
    record: (tool, input, output, durationMs) => {
      entries.push({ tool, input, output, durationMs, ok: true });
    },
    fail: (tool, input, cause, durationMs) => {
      entries.push({ tool, input, durationMs, ok: false, message: toolErrorMessage(cause) });
    },
    take: (tool) => {
      for (const [index, entry] of entries.entries()) {
        if (entry.tool !== tool || claimed.has(index)) continue;
        claimed.add(index);
        return entry;
      }
      return null;
    },
    snapshot: () => [...entries],
  };
}

// The wrapper `tool({ execute })` receives, so the duration measured is the tool's own time and not
// the model's (spec 04, section 3.2). `performance.now()` rather than `Date.now()`: a monotonic
// clock cannot be moved backwards by a time sync in the middle of a run.
export function measured<I, O>(
  name: ToolName,
  fn: (input: I) => Promise<O>,
  ledger: RunLedger,
): (input: I) => Promise<O> {
  return async (input: I) => {
    const started = performance.now();
    try {
      const output = await fn(input);
      ledger.record(name, input, output, Math.round(performance.now() - started));
      return output;
    } catch (cause) {
      ledger.fail(name, input, cause, Math.round(performance.now() - started));
      throw cause;
    }
  };
}
