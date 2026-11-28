import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createJsonFetchSource, loadTrace, resolvePause, runErrorEvent } from "@/lib/replay/load";
import { createPlayer, GAP_CAP_MS } from "@/lib/replay/player";
import type { AgentEvent, Trace } from "@/lib/schema";
import { TraceSchema } from "@/lib/schema";
import {
  evalResult,
  MEMORY,
  runFinish,
  runStart,
  sequence,
  synthesisStart,
  textDelta,
  toolCall,
  toolResult,
} from "./helpers/events";

// One trace, with a four-second model pause before synthesis: the gap the cap exists for (D-005).
function trace(gaps?: readonly number[]): Trace {
  const events = sequence(
    [
      runStart(),
      toolCall("c1", MEMORY, "read_memory"),
      toolResult("c1", MEMORY, { sourceIds: ["ai-harnesses"] }),
      synthesisStart(),
      textDelta(),
      evalResult(),
      runFinish(),
    ],
    gaps === undefined ? {} : { gaps },
  );
  return TraceSchema.parse({
    queryId: "agent-harness",
    recordedAt: "2026-11-28",
    model: "claude-haiku-5-5",
    prompt: "What has Giorgi built with AI agents?",
    events,
  });
}

const PACED = [120, 300, 4000, 60, 40, 80];

function collector(): { apply: (event: AgentEvent) => void; seen: AgentEvent[] } {
  const seen: AgentEvent[] = [];
  return { apply: (event) => void seen.push(event), seen };
}

describe("the replay player", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("emits the first event immediately and nothing else before its gap has passed", async () => {
    const { apply, seen } = collector();
    const player = createPlayer({ apply, reducedMotion: true });
    const done = player.play(trace(PACED));

    await vi.advanceTimersByTimeAsync(0);
    expect(seen.map((event) => event.type)).toEqual(["run-start"]);

    await vi.advanceTimersByTimeAsync(119);
    expect(seen).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(seen).toHaveLength(2);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(await done).toBe("finished");
  });

  it("caps a four-second gap at 1.2 s and plays on", async () => {
    const { apply, seen } = collector();
    const player = createPlayer({ apply, reducedMotion: true });
    const done = player.play(trace(PACED));

    await vi.advanceTimersByTimeAsync(120 + 300);
    expect(seen).toHaveLength(3);

    // The recorded gap is 4000 ms; the player waits the cap and no more.
    await vi.advanceTimersByTimeAsync(GAP_CAP_MS - 1);
    expect(seen).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(seen).toHaveLength(4);
    expect(seen[3]?.type).toBe("synthesis-start");

    await vi.advanceTimersByTimeAsync(10_000);
    expect(await done).toBe("finished");
  });

  it("keeps the recorded atMs even where the waiting was shortened", async () => {
    const { apply, seen } = collector();
    const done = createPlayer({ apply, reducedMotion: true }).play(trace(PACED));
    await vi.advanceTimersByTimeAsync(10_000);
    await done;
    expect(seen[3]?.atMs).toBe(120 + 300 + 4000);
  });

  it("a speed factor divides the waiting and nothing else", async () => {
    const { apply, seen } = collector();
    const done = createPlayer({ apply, speed: 4, reducedMotion: true }).play(trace(PACED));

    await vi.advanceTimersByTimeAsync(30);
    expect(seen).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(10_000);
    await done;
    expect(seen[3]?.atMs).toBe(4420);
  });

  it("refuses a speed that would stall the run", () => {
    const { apply } = collector();
    expect(() => createPlayer({ apply, speed: 0 })).toThrow(RangeError);
    expect(() => createPlayer({ apply, speed: -1 })).toThrow(RangeError);
    expect(() => createPlayer({ apply, gapCapMs: -1 })).toThrow(RangeError);
  });

  it("gapCapMs 0 plays the whole trace as fast as the event loop allows", async () => {
    const { apply, seen } = collector();
    const done = createPlayer({ apply, gapCapMs: 0, reducedMotion: true }).play(trace(PACED));
    await vi.advanceTimersByTimeAsync(0);
    expect(await done).toBe("finished");
    expect(seen).toHaveLength(7);
  });

  it("pauseAt stops after that index and resolves paused", async () => {
    const { apply, seen } = collector();
    const done = createPlayer({ apply, gapCapMs: 0, reducedMotion: true, pauseAt: 3 }).play(
      trace(PACED),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(await done).toBe("paused");
    expect(seen.map((event) => event.type)).toEqual([
      "run-start",
      "tool-call",
      "tool-result",
      "synthesis-start",
    ]);
  });

  it("pauseAt 0 emits the first event only", async () => {
    const { apply, seen } = collector();
    const done = createPlayer({ apply, gapCapMs: 0, reducedMotion: true, pauseAt: 0 }).play(
      trace(PACED),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(await done).toBe("paused");
    expect(seen).toHaveLength(1);
  });

  it("pauseAt 'last' plays to the end", async () => {
    const { apply, seen } = collector();
    const done = createPlayer({ apply, gapCapMs: 0, reducedMotion: true, pauseAt: "last" }).play(
      trace(PACED),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(await done).toBe("finished");
    expect(seen).toHaveLength(7);
  });

  it("an abort mid-run emits nothing further and resolves cancelled", async () => {
    const { apply, seen } = collector();
    const controller = new AbortController();
    const done = createPlayer({ apply, signal: controller.signal, reducedMotion: true }).play(
      trace(PACED),
    );

    await vi.advanceTimersByTimeAsync(120);
    expect(seen).toHaveLength(2);
    controller.abort();
    await vi.advanceTimersByTimeAsync(10_000);

    expect(await done).toBe("cancelled");
    expect(seen).toHaveLength(2);
  });

  it("a signal already aborted emits nothing at all", async () => {
    const { apply, seen } = collector();
    const done = createPlayer({ apply, signal: AbortSignal.abort() }).play(trace(PACED));
    await vi.advanceTimersByTimeAsync(0);
    expect(await done).toBe("cancelled");
    expect(seen).toHaveLength(0);
  });

  it("cancel() stops the run without a signal", async () => {
    const { apply, seen } = collector();
    const player = createPlayer({ apply, reducedMotion: true });
    const done = player.play(trace(PACED));
    await vi.advanceTimersByTimeAsync(120);
    player.cancel();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await done).toBe("cancelled");
    expect(seen).toHaveLength(2);
  });

  it("a second play restarts from index 0 and cancels the first", async () => {
    const { apply, seen } = collector();
    const player = createPlayer({ apply });

    const first = player.play(trace(PACED));
    await vi.advanceTimersByTimeAsync(300);
    expect(seen).toHaveLength(2);

    // What a second chip click does: the same player is told to play again. The first run stops
    // where it was, and the second starts at index 0 with its own runId, which the reducer treats
    // as a reset (spec 02, section 4.2).
    const restarted = { ...trace(PACED) };
    const second = player.play(restarted);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(await first).toBe("cancelled");
    expect(await second).toBe("finished");
    // Two events from the first run, then the whole of the second, in order, and nothing after it.
    expect(seen).toHaveLength(2 + 7);
    expect(seen[2]?.type).toBe("run-start");
    expect(seen.slice(2).map((event) => event.seq)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe("the trace loader", () => {
  it("parses a valid trace", async () => {
    const value = trace();
    const result = await loadTrace("adr-run", async () => JSON.parse(JSON.stringify(value)));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.trace.events).toHaveLength(7);
  });

  it("a source that throws is a message, not an exception", async () => {
    const result = await loadTrace("missing", () => {
      throw new Error("404 Not Found");
    });
    expect(result).toEqual({
      ok: false,
      message: "trace 'missing' could not be loaded: 404 Not Found",
    });
  });

  it("a truncated trace fails to load rather than becoming a run that never ends", async () => {
    const value = trace();
    const truncated = { ...value, events: value.events.slice(0, 3) };
    const result = await loadTrace("truncated", async () => truncated);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("not a valid trace");
  });

  it("a loader failure becomes a run-error event the store accepts", () => {
    expect(runErrorEvent("trace 'x' could not be loaded")).toEqual({
      type: "run-error",
      seq: 0,
      atMs: 0,
      message: "trace 'x' could not be loaded",
    });
  });

  it("fetches by name from a base url", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url);
      return new Response(JSON.stringify(trace()), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = await loadTrace("adr-run", createJsonFetchSource("/traces"));
    expect(calls).toEqual(["/traces/adr-run.json"]);
    expect(result.ok).toBe(true);
    vi.unstubAllGlobals();
  });

  it("a non-2xx response is a message naming the status", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 404, statusText: "Not Found" }));
    const result = await loadTrace("gone", createJsonFetchSource("/traces"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("404");
    vi.unstubAllGlobals();
  });
});

describe("the pause parameter", () => {
  const value = trace();

  it("absent or 'last' plays to the end", () => {
    expect(resolvePause(null, value)).toEqual({ ok: true, pauseAt: "last" });
    expect(resolvePause("", value)).toEqual({ ok: true, pauseAt: "last" });
    expect(resolvePause("last", value)).toEqual({ ok: true, pauseAt: "last" });
  });

  it("an index inside the trace is that index", () => {
    expect(resolvePause("3", value)).toEqual({ ok: true, pauseAt: 3 });
    expect(resolvePause("0", value)).toEqual({ ok: true, pauseAt: 0 });
  });

  it("out of range, or neither a number nor 'last', is a failure and never a fallback", () => {
    const tooBig = resolvePause("99", value);
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.message).toContain("out of range");

    for (const raw of ["x", "-1", "2.5", "last!", " 3"]) {
      const bad = resolvePause(raw, value);
      expect(bad.ok).toBe(false);
    }
  });
});
