import type { RunErrorEvent, Trace } from "@/lib/schema";
import { TraceSchema } from "@/lib/schema";
import * as z from "zod";

// A trace is loaded by name, and where the bytes come from is the caller's business: the chips read
// `traces/`, the fixture hook reads `tests/fixtures/`, and a test hands over an object. A loader
// that knew the path would tie every caller to one of them.
export type TraceSource = (name: string) => Promise<unknown>;

export type LoadResult =
  | { readonly ok: true; readonly trace: Trace }
  | { readonly ok: false; readonly message: string };

// A failure is an event, not an exception: a missing or truncated file surfaces as a `run-error`
// through the normal path rather than throwing (spec 03, section 2).
export function runErrorEvent(message: string): RunErrorEvent {
  return { type: "run-error", seq: 0, atMs: 0, message };
}

export async function loadTrace(name: string, source: TraceSource): Promise<LoadResult> {
  let raw: unknown;
  try {
    raw = await source(name);
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    return { ok: false, message: `trace '${name}' could not be loaded: ${reason}` };
  }

  const parsed = TraceSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: `trace '${name}' is not a valid trace: ${z.prettifyError(parsed.error)}`,
    };
  }
  return { ok: true, trace: parsed.data };
}

export function createJsonFetchSource(baseUrl: string): TraceSource {
  return async (name: string) => {
    const response = await fetch(`${baseUrl}/${name}.json`);
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }
    return response.json();
  };
}

// `pause` is a URL parameter, so it is a string until it is proved to be an index of this trace.
// An out-of-range or unparseable value is a failure with its own message, never a fallback to
// another value or another fixture (spec 03, section 7.2).
export function resolvePause(
  raw: string | null,
  trace: Trace,
):
  | { readonly ok: true; readonly pauseAt: number | "last" }
  | {
      readonly ok: false;
      readonly message: string;
    } {
  if (raw === null || raw === "") return { ok: true, pauseAt: "last" };
  if (raw === "last") return { ok: true, pauseAt: "last" };
  if (!/^\d+$/.test(raw)) {
    return { ok: false, message: `pause '${raw}' is neither a number nor 'last'` };
  }
  const index = Number.parseInt(raw, 10);
  if (index >= trace.events.length) {
    return {
      ok: false,
      message: `pause ${index} is out of range: the trace has ${trace.events.length} events`,
    };
  }
  return { ok: true, pauseAt: index };
}
