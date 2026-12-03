import * as z from "zod";
import { RunErrorEventSchema, TraceSchema, type RunErrorEvent, type Trace } from "@/lib/schema";

// Loading a trace by name (spec 03 section 2). Where the bytes come from is the caller's: the chips
// fetch `traces/`, the state route fetches a fixture from its test-only route, and a test hands
// over an object. A loader that knew the path would tie every caller to one of them.
export type TraceSource = (name: string) => Promise<unknown>;

export type LoadResult =
  | { readonly ok: true; readonly trace: Trace }
  | { readonly ok: false; readonly message: string };

const MESSAGE_MAX = RunErrorEventSchema.shape.message.maxLength ?? 300;

function clip(message: string): string {
  return message.length <= MESSAGE_MAX ? message : `${message.slice(0, MESSAGE_MAX - 1)}…`;
}

// A failure is an event, not an exception: a missing or truncated file reaches the board as a
// `run-error` (spec 02 section 6). Given a `runId` (the player's `ownRunId`), it is a run of its
// own, which the reducer takes even after a run has ended (D-049); without one, the reducer takes
// it only while idle or during a run, which is all the state route needs. The message is clipped
// to what the event can carry, because a Zod report on a long trace easily exceeds it.
export function runErrorEvent(message: string, runId?: string): RunErrorEvent {
  return RunErrorEventSchema.parse({
    type: "run-error",
    seq: 0,
    atMs: 0,
    ...(runId === undefined ? {} : { runId }),
    message: clip(message.trim() === "" ? "the run could not start" : message),
  });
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

export type PauseResult =
  | { readonly ok: true; readonly pauseAt: number | "last" }
  | { readonly ok: false; readonly message: string };

// `pause` arrives from a URL as a string. It is an index of this trace or `last`; anything else is
// a failure with its own message, never a fallback to another value (spec 03 section 9.2). Absent,
// the caller's default applies.
export function resolvePause(
  raw: string | null,
  trace: Trace,
  fallback: number | "last" = "last",
): PauseResult {
  if (raw === null) return checkIndex(fallback, trace);
  if (raw === "last") return { ok: true, pauseAt: "last" };
  if (!/^\d+$/.test(raw)) {
    return { ok: false, message: `pause '${raw}' is neither a number nor 'last'` };
  }
  return checkIndex(Number.parseInt(raw, 10), trace);
}

function checkIndex(pauseAt: number | "last", trace: Trace): PauseResult {
  if (pauseAt === "last") return { ok: true, pauseAt };
  if (pauseAt >= trace.events.length) {
    return {
      ok: false,
      message: `pause ${pauseAt} is out of range: the trace has ${trace.events.length} events`,
    };
  }
  return { ok: true, pauseAt };
}
