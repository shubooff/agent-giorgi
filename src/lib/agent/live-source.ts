import {
  type AgentEvent,
  AgentEventSchema,
  AgentRefusalSchema,
  type AgentRefusal,
} from "@/lib/schema";
import type { Pacer } from "@/lib/replay/pacer";
import type { StageClock } from "@/lib/replay/stage";

// The client half of the live path (spec 04 section 3.6). It reads `/api/agent`'s NDJSON, parses
// each line with `AgentEventSchema`, and releases the events in order through the same pacer as a
// replay into the same `apply` (rule 4), so a live run reads like a recorded one. It imports
// nothing from `ai`: the SDK stays on the server (rule 4).
//
// Pacing: the pacer decides each event's wait from the previous one, as on replay, but a live event
// that arrives later than that wait is released at once (spec 02 section 10). The stage's clock is
// `follow`: the real time since the last released event, never past the `atMs` of an event
// received and not yet released (D-053, rule 3).
//
// #165 (D-049): the live path never produces a run-error that carries a runId. The server's adapter
// never sets one, and this module strips any that arrives, so a run-error from the stream is
// always the current run's own, and the reducer drops it once that run has ended.

export type LiveLine = { readonly ok: true; readonly event: AgentEvent } | { readonly ok: false };

export function parseEventLine(line: string): LiveLine {
  if (line.trim().length === 0) return { ok: false };
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    return { ok: false };
  }
  const parsed = AgentEventSchema.safeParse(raw);
  if (!parsed.success) return { ok: false };
  const event = parsed.data;
  if (event.type === "run-error" && event.runId !== undefined) {
    return {
      ok: true,
      event: { type: "run-error", seq: event.seq, atMs: event.atMs, message: event.message },
    };
  }
  return { ok: true, event };
}

// The body's lines, a trailing partial line buffered until its newline or the end of the body. An
// abort of `signal` cancels the read at once (Y-2): a fetch's own abort errors its body, but a run
// stopped by a newer start must not wait on a body that is not tied to that signal.
export async function* eventLines(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const stop = (): void => {
    reader.cancel().catch(() => {});
  };
  if (signal?.aborted === true) stop();
  signal?.addEventListener("abort", stop, { once: true });
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        yield buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    if (buffer.length > 0) yield buffer;
  } finally {
    signal?.removeEventListener("abort", stop);
    reader.releaseLock();
  }
}

export type LiveDeps = {
  readonly apply: (event: AgentEvent) => void;
  readonly pacer: Pacer;
  // The stage's `run`, told of each follow clock; absent in tests that do not draw.
  readonly onClock?: (clock: StageClock | null) => void;
  readonly now?: () => number;
  readonly signal?: AbortSignal;
};

export type LiveOutcome = {
  // `cut`: the body ended, or broke, before a terminal event (correctness 3 of the review of batch
  // b-19): a `maxDuration` cut, a dropped connection, a last line lost. The run is ended locally.
  readonly outcome: "ended" | "cancelled" | "cut";
  // Lines that were not an event, dropped and counted (spec 04 section 3.6).
  readonly dropped: number;
};

type Arrival = { readonly event: AgentEvent; readonly at: number };

/** The message of the run-error a cut stream ends on. */
export const LIVE_STREAM_CUT = "The live run's connection ended before the run finished.";

function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0 || signal?.aborted === true) {
      resolve();
      return;
    }
    const timer = setTimeout(done, ms);
    function done(): void {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    }
    signal?.addEventListener("abort", done, { once: true });
  });
}

// Play one live response's events. Reading and releasing run side by side, so an event's arrival
// time is known while an earlier one is still held.
export async function playLive(
  body: ReadableStream<Uint8Array>,
  deps: LiveDeps,
): Promise<LiveOutcome> {
  const now = deps.now ?? (() => performance.now());
  const queue: Arrival[] = [];
  let dropped = 0;
  let reading = true;
  let wake: (() => void) | null = null;
  const notify = (): void => {
    const resume = wake;
    wake = null;
    resume?.();
  };
  const cancelled = (): boolean => deps.signal?.aborted === true;

  const reader = (async () => {
    try {
      for await (const line of eventLines(body, deps.signal)) {
        if (cancelled()) break;
        const parsed = parseEventLine(line);
        if (!parsed.ok) {
          if (line.trim().length > 0) dropped += 1;
          continue;
        }
        queue.push({ event: parsed.event, at: now() });
        notify();
      }
    } catch {
      // A body cut mid-read (a cancelled fetch): what arrived is played, nothing is invented.
    } finally {
      reading = false;
      notify();
    }
  })();

  deps.pacer.reset();
  let lastReleaseAt: number | null = null;
  let lastAtMs = 0;
  let lastSeq = -1;
  let ended = false;

  for (;;) {
    if (cancelled()) break;
    const next = queue.shift();
    if (next === undefined) {
      if (!reading) break;
      // The listener is taken off again after each wait, so none outlives it (the review's nit).
      deps.signal?.addEventListener("abort", notify, { once: true });
      await new Promise<void>((resolve) => {
        wake = resolve;
      });
      deps.signal?.removeEventListener("abort", notify);
      continue;
    }
    const wait = deps.pacer.next(next.event);
    if (lastReleaseAt !== null) {
      // Held behind its predecessor's cost, unless it arrived later than that: then at once.
      const due = Math.max(next.at, lastReleaseAt + wait);
      deps.onClock?.({
        kind: "follow",
        fromMs: lastAtMs,
        ceilingMs: next.event.atMs,
        startedAt: lastReleaseAt,
      });
      await sleep(due - now(), deps.signal);
      if (cancelled()) break;
    }
    deps.apply(next.event);
    lastReleaseAt = now();
    lastAtMs = next.event.atMs;
    lastSeq = next.event.seq;
    const terminal = next.event.type === "run-finish" || next.event.type === "run-error";
    if (terminal) ended = true;
    deps.onClock?.(
      terminal
        ? null
        : { kind: "follow", fromMs: lastAtMs, ceilingMs: null, startedAt: lastReleaseAt },
    );
  }

  await reader;
  if (cancelled()) return { outcome: "cancelled", dropped };
  if (ended) return { outcome: "ended", dropped };
  // The body ended with the run still open: the clock stops, and the run ends on a run-error of the
  // board's own making, after the last event released and at its time, so nothing is shown past
  // what arrived (rule 3). It carries no runId, so it is the current run's (#165, D-049).
  deps.onClock?.(null);
  deps.apply(
    AgentEventSchema.parse({
      type: "run-error",
      seq: lastSeq + 1,
      atMs: lastAtMs,
      message: LIVE_STREAM_CUT,
    }),
  );
  return { outcome: "cut", dropped };
}

// What a start came to. `cancelled` is its own result (correctness 5 of the review of batch b-19):
// a request the visitor or a newer start aborted is not a refusal, and the ask box says nothing.
// A refusal carries what the response said and nothing more (spec 03 section 3.2, Y-2): the body
// when `AgentRefusalSchema` reads it, the HTTP status (null when no response arrived at all), and
// the seconds `Retry-After` gave (null when it gave none the page can read).
export type LiveRefusal = {
  readonly refusal: AgentRefusal | null;
  readonly status: number | null;
  readonly retryAfterSec: number | null;
};

export type LiveStart =
  | { readonly ok: true; readonly body: ReadableStream<Uint8Array> }
  | ({ readonly ok: false; readonly cancelled: false } & LiveRefusal)
  | { readonly ok: false; readonly cancelled: true };

const CANCELLED: LiveStart = { ok: false, cancelled: true };

// `Retry-After` in whole seconds from `now`: delay-seconds, or an HTTP-date that names its zone. A
// date in the past is 0; anything else is null, and the ask box then names no time rather than
// invent one (rule 3).
export function retryAfterSeconds(header: string | null, now: number = Date.now()): number | null {
  if (header === null) return null;
  const value = header.trim();
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds) ? seconds : null;
  }
  // Only a date that ends in GMT is read: the IMF-fixdate and the obsolete RFC 850 form do. The
  // obsolete asctime form (RFC 9110 section 5.6.7, `Sun Nov  6 08:49:37 1994`) names no zone, and a
  // recipient should take it as UTC, but `Date.parse` would read it in the browser's own zone, so it
  // is read as no time: the box then says "later" rather than a figure off by the visitor's offset
  // (finding 5 of the review of batch b-25). The check also keeps `Date.parse` from taking "1.5" or
  // "-5" as dates.
  if (!value.endsWith("GMT")) return null;
  const at = Date.parse(value);
  if (Number.isNaN(at)) return null;
  return Math.max(0, Math.ceil((at - now) / 1000));
}

// How long a live request may go without a response before the page gives it up (finding 4 of the
// review of batch b-25). The route's response, the stream's headers included, comes after BotID
// (at most `BOT_CHECK_TIMEOUT_MS`, 5 s), the shared limits (at most `STORE_TIMEOUT_MS`, 2 s, per
// store call) and the capped body, all within the route's `maxDuration` of 60 s, after which the
// platform ends the function and answers for it (spec 04 section 2). The 10 s past it cover what
// the function's clock does not: BotID's challenge script, which the wrapped `fetch` loads before
// the request is sent, the request's transit and a cold start. A request with no response by then
// will get none, so giving it up frees the box; giving up sooner could abandon a request the server
// may still accept, which has reserved a run's worst case on the day's budget and counts against
// the visitor's allowance (D-077 item 3). `tests/unit/live-source.test.ts` holds it past the route's
// `maxDuration`.
export const LIVE_RESPONSE_TIMEOUT_MS = 70_000;

// A promise that rejects when `signal` aborts, so a read that ignores the signal can be raced.
function onAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    if (signal.aborted) reject(signal.reason);
    else signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

// POST the prompt. A refusal (live-off, resting, rate-limited, a bad body) is parsed with
// `AgentRefusalSchema` for the ask box to show (spec 03); anything else that is not a stream is a
// refusal it cannot read, and a network failure is one with no status. An abort of `signal`, at any
// point before the stream is handed back, is `cancelled`. A request that has had no response
// within `timeoutMs` is aborted and is a refusal with no status, as a network failure is; a
// refusal whose body has not arrived by then keeps its status and has no body. The deadline ends
// when the stream is handed back: the run's own length is bounded by the server (spec 04 section
// 3.6).
export async function startLiveRun(
  prompt: string,
  signal?: AbortSignal,
  timeoutMs: number = LIVE_RESPONSE_TIMEOUT_MS,
): Promise<LiveStart> {
  const request = new AbortController();
  const forward = (): void => {
    request.abort(signal?.reason);
  };
  if (signal?.aborted === true) forward();
  signal?.addEventListener("abort", forward, { once: true });
  const timer = setTimeout(() => {
    request.abort(new DOMException("The live request had no response in time.", "TimeoutError"));
  }, timeoutMs);
  try {
    let response: Response;
    try {
      response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
        signal: request.signal,
      });
    } catch {
      return signal?.aborted === true
        ? CANCELLED
        : { ok: false, cancelled: false, refusal: null, status: null, retryAfterSec: null };
    }
    const type = response.headers.get("Content-Type") ?? "";
    if (response.ok && type.startsWith("application/x-ndjson") && response.body !== null) {
      if (signal?.aborted === true) {
        await response.body.cancel().catch(() => {});
        return CANCELLED;
      }
      return { ok: true, body: response.body };
    }
    let raw: unknown = null;
    try {
      raw = await Promise.race([response.json(), onAbort(request.signal)]);
    } catch {
      raw = null;
      await response.body?.cancel().catch(() => {});
    }
    if (signal?.aborted === true) return CANCELLED;
    const refusal = AgentRefusalSchema.safeParse(raw);
    return {
      ok: false,
      cancelled: false,
      refusal: refusal.success ? refusal.data : null,
      status: response.status,
      retryAfterSec: retryAfterSeconds(response.headers.get("Retry-After")),
    };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forward);
  }
}

// What asking one live question came to, as `RunPlayer`'s `playLive` resolves it (Y-2): `played`
// with how the stream ended (`ended` or `cut`) and how many of its lines were not events;
// `cancelled` when a recorded start or the unmount aborted it, before the server answered or while
// its run played; `busy` when another live question was still in flight, so no request was made;
// `refused` with what the response said.
export type LivePlay =
  | {
      readonly kind: "played";
      readonly outcome: Exclude<LiveOutcome["outcome"], "cancelled">;
      readonly dropped: number;
    }
  | { readonly kind: "cancelled" }
  | { readonly kind: "busy" }
  | ({ readonly kind: "refused" } & LiveRefusal);
