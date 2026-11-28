import { createPacer, type Pacer } from "@/lib/replay/pacer";
import { AgentEventSchema, type AgentEvent } from "@/lib/schema";

// A-2's client half (spec 04, section 3.4). It reads the NDJSON response line by line, parses each
// line with `AgentEventSchema`, and pushes each event **into the pacer**, which releases it to
// `apply` in order.
//
// Nothing from `ai` is imported here, so the live path costs the browser no SDK (rule 4). This is
// the one module that knows a run is live; nothing below it does, which is what lets a live run
// drive the graph with no component changed since replay.
//
// The pacer's source delay is zero — the server's own gaps are already in `atMs` — so the pacer's
// minimum step is what governs: a model that answers in 400 ms would otherwise fire a whole run
// into one frame. It changes when an event is applied, never what it carries (rule 3): the
// durations on screen are still the server's measured ones.

export type LiveRunOutcome = {
  readonly applied: number;
  /** Lines that were not a valid event. They are counted rather than guessed at. */
  readonly dropped: number;
  readonly cancelled: boolean;
};

export type LiveSourceOptions = {
  readonly apply: (event: AgentEvent) => void;
  readonly signal?: AbortSignal;
  readonly pacer?: Pacer;
  readonly reducedMotion?: boolean;
  // Injected by the unit suite so a run is replayed in milliseconds rather than in pacer time.
  readonly wait?: (ms: number) => Promise<void>;
};

const sleep = (ms: number): Promise<void> =>
  ms <= 0 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms));

export function parseEventLine(line: string): AgentEvent | null {
  const trimmed = line.trim();
  if (trimmed === "") return null;
  let raw: unknown;
  try {
    raw = JSON.parse(trimmed);
  } catch {
    return null;
  }
  const parsed = AgentEventSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Splits a stream of text chunks on newlines, buffering a trailing partial line. */
export async function* eventLines(
  chunks: AsyncIterable<string>,
): AsyncGenerator<string, void, void> {
  let buffer = "";
  for await (const chunk of chunks) {
    buffer += chunk;
    let newline = buffer.indexOf("\n");
    while (newline !== -1) {
      yield buffer.slice(0, newline);
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");
    }
  }
  if (buffer.trim() !== "") yield buffer;
}

async function* decode(body: ReadableStream<Uint8Array>): AsyncGenerator<string, void, void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value !== undefined) yield decoder.decode(value, { stream: true });
    }
    const tail = decoder.decode();
    if (tail !== "") yield tail;
  } finally {
    reader.releaseLock();
  }
}

export async function liveSource(
  chunks: AsyncIterable<string>,
  options: LiveSourceOptions,
): Promise<LiveRunOutcome> {
  const pacer =
    options.pacer ?? createPacer({ gapCapMs: 0, reducedMotion: options.reducedMotion ?? false });
  const wait = options.wait ?? sleep;
  const aborted = (): boolean => options.signal?.aborted === true;
  pacer.reset();

  let applied = 0;
  let dropped = 0;

  for await (const line of eventLines(chunks)) {
    if (aborted()) return { applied, dropped, cancelled: true };
    const event = parseEventLine(line);
    if (event === null) {
      dropped += 1;
      continue;
    }
    const delay = pacer.next(event);
    if (delay > 0) await wait(delay);
    if (aborted()) return { applied, dropped, cancelled: true };
    options.apply(event);
    applied += 1;
  }

  return { applied, dropped, cancelled: false };
}

export type LiveRunStart =
  | { readonly ok: true; readonly outcome: LiveRunOutcome }
  | { readonly ok: false; readonly status: number; readonly message: string };

/**
 * Posts one prompt to `/api/agent` and plays the events it answers with. The body is `{ prompt }`
 * and nothing else (D-018): there is no message list to extend and no run to resume.
 *
 * A non-2xx answer — the 503 of live mode being off, or a 400 naming the field — is returned rather
 * than turned into an event, because the dock says it in words (spec 02 section 9) and a run that
 * never started has nothing to show on the graph.
 */
export async function startLiveRun(
  prompt: string,
  options: LiveSourceOptions,
): Promise<LiveRunStart> {
  // A literal, for the reason `src/lib/contact/send.ts` has one: a caller does not choose where a
  // request goes, and a test has `fetch` itself to stub.
  const response = await fetch("/api/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });

  if (!response.ok || response.body === null) {
    const message = await messageOf(response);
    return { ok: false, status: response.status, message };
  }
  return { ok: true, outcome: await liveSource(decode(response.body), options) };
}

async function messageOf(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "message" in body) {
      const message = (body as { message?: unknown }).message;
      if (typeof message === "string" && message !== "") return message;
    }
  } catch {
    // An error body that is not JSON says nothing useful; the status does.
  }
  return `The live endpoint answered ${String(response.status)}.`;
}
