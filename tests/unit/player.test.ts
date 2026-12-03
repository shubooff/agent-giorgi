import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadTrace, resolvePause, runErrorEvent, type TraceSource } from "@/lib/replay/load";
import { createInstantPacer, createPacer, GAP_CAP_MS, ZERO_COSTS } from "@/lib/replay/pacer";
import { createPlayer } from "@/lib/replay/player";
import { reduce } from "@/lib/run/reducer";
import { initialState } from "@/lib/run/state";
import { AgentEventSchema, RunErrorEventSchema, type AgentEvent, type Trace } from "@/lib/schema";
import { fixture } from "./helpers/runs";

// Spec 03 section 2 and its verification table (section 10): the player paces, cancels, restarts
// and pauses; a failed load is a `run-error`, never a throw.

// A trace with one long recorded gap: run-start at 0, a refused gate at 4000 ms, run-finish just
// after. The costs are zero, so every wait is the capped gap alone.
function slowTrace(): Trace {
  const trace = fixture("gate-on-topic-run");
  return {
    ...trace,
    events: trace.events.map((event, index) =>
      AgentEventSchema.parse({ ...event, atMs: index === 0 ? 0 : 4000 + index }),
    ),
  };
}

function recorder(): { readonly events: AgentEvent[]; readonly apply: (e: AgentEvent) => void } {
  const events: AgentEvent[] = [];
  return { events, apply: (event) => events.push(event) };
}

const noCosts = (): ReturnType<typeof createPacer> => createPacer({ costs: ZERO_COSTS });

describe("the player", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("a 4 s recorded gap advances after the cap, not after 4 s", async () => {
    const { events, apply } = recorder();
    const done = createPlayer({ apply, pacer: noCosts() }).play(slowTrace());
    await vi.advanceTimersByTimeAsync(0);
    expect(events).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(GAP_CAP_MS - 1);
    expect(events).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(events).toHaveLength(2);
    await vi.runAllTimersAsync();
    await expect(done).resolves.toBe("finished");
    expect(events).toEqual(slowTrace().events);
  });

  it("every event keeps its recorded atMs", async () => {
    const { events, apply } = recorder();
    const trace = fixture("fit-run");
    const done = createPlayer({ apply }).play(trace);
    await vi.runAllTimersAsync();
    await expect(done).resolves.toBe("finished");
    expect(events.map((event) => event.atMs)).toEqual(trace.events.map((event) => event.atMs));
  });

  it("abort emits nothing further and resolves cancelled", async () => {
    const { events, apply } = recorder();
    const controller = new AbortController();
    const done = createPlayer({ apply, signal: controller.signal, pacer: noCosts() }).play(
      slowTrace(),
    );
    await vi.advanceTimersByTimeAsync(10);
    controller.abort();
    await expect(done).resolves.toBe("cancelled");
    await vi.runAllTimersAsync();
    expect(events).toHaveLength(1);
  });

  it("cancel() emits nothing further, resolves cancelled and adds no run-error", async () => {
    const { events, apply } = recorder();
    const player = createPlayer({ apply, pacer: noCosts() });
    const done = player.play(slowTrace());
    await vi.advanceTimersByTimeAsync(10);
    player.cancel();
    await vi.runAllTimersAsync();
    await expect(done).resolves.toBe("cancelled");
    expect(events.map((event) => event.type)).toEqual(["run-start"]);
  });

  it("a second play cancels the first and starts again at index 0", async () => {
    const { events, apply } = recorder();
    const player = createPlayer({ apply, pacer: noCosts() });
    const first = player.play(slowTrace());
    await vi.advanceTimersByTimeAsync(10);
    const second = player.play(fixture("fit-run"));
    await vi.runAllTimersAsync();
    await expect(first).resolves.toBe("cancelled");
    await expect(second).resolves.toBe("finished");
    const fit = fixture("fit-run").events;
    expect(events).toEqual([slowTrace().events[0], ...fit]);
    // The reducer treats the second run-start's new runId as a fresh run.
    const state = events.reduce(reduce, initialState());
    expect(state.runId).toBe(fit[0]?.type === "run-start" ? fit[0].runId : null);
  });

  it("pauseAt 0 stops after the first event; an index after that one; last plays all", async () => {
    const trace = fixture("fit-run");
    for (const [pauseAt, count, outcome] of [
      [0, 1, "paused"],
      [7, 8, "paused"],
      ["last", trace.events.length, "finished"],
      [trace.events.length - 1, trace.events.length, "finished"],
      [-1, 0, "paused"],
    ] as const) {
      const { events, apply } = recorder();
      const done = createPlayer({ apply, pauseAt, pacer: createInstantPacer() }).play(trace);
      await vi.runAllTimersAsync();
      await expect(done, String(pauseAt)).resolves.toBe(outcome);
      expect(events, String(pauseAt)).toEqual(trace.events.slice(0, count));
    }
  });

  it("an instant pacer plays a whole run without waiting on any timer", async () => {
    const { events, apply } = recorder();
    const trace = fixture("fit-run");
    const done = createPlayer({ apply, pacer: createInstantPacer() }).play(trace);
    await expect(done).resolves.toBe("finished");
    expect(events).toHaveLength(trace.events.length);
  });
});

describe("the loader", () => {
  const good: TraceSource = () => Promise.resolve(fixture("mcp-run"));

  it("answers ok with the parsed trace", async () => {
    await expect(loadTrace("mcp-run", good)).resolves.toEqual({
      ok: true,
      trace: fixture("mcp-run"),
    });
  });

  it("a source that throws is a failure value, not a throw", async () => {
    const result = await loadTrace("x", () => Promise.reject(new Error("disk on fire")));
    expect(result).toEqual({ ok: false, message: "trace 'x' could not be loaded: disk on fire" });
  });

  it("a truncated trace is a failure naming the problem", async () => {
    const truncated = { ...fixture("fit-run"), events: fixture("fit-run").events.slice(0, 2) };
    const result = await loadTrace("fit-run", () => Promise.resolve(truncated));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toMatch(/^trace 'fit-run' is not a valid trace: /);
  });

  it("a non-2xx fetch is a failure", async () => {
    const source: TraceSource = async (name) => {
      const response = new Response(null, { status: 404 });
      if (!response.ok)
        throw new Error(`the fixture route answered ${response.status} for ${name}`);
      return response.json();
    };
    await expect(loadTrace("nope", source)).resolves.toEqual({
      ok: false,
      message: "trace 'nope' could not be loaded: the fixture route answered 404 for nope",
    });
  });

  it("a failure becomes the run-error the reducer accepts while idle", () => {
    const event = runErrorEvent("trace 'x' could not be loaded");
    expect(RunErrorEventSchema.safeParse(event).success).toBe(true);
    const state = reduce(initialState(), event);
    expect(state).toMatchObject({ status: "error", errorMessage: "trace 'x' could not be loaded" });
  });

  it("a message longer than the event can carry is clipped, never refused", () => {
    const max = RunErrorEventSchema.shape.message.maxLength ?? 0;
    const event = runErrorEvent("x".repeat(max * 3));
    expect(event.message).toHaveLength(max);
    expect(event.message.endsWith("…")).toBe(true);
    expect(runErrorEvent("   ").message).toBe("the run could not start");
  });
});

describe("pause values", () => {
  const trace = fixture("fit-run");
  const length = trace.events.length;

  it("an index of the trace or last", () => {
    expect(resolvePause("0", trace)).toEqual({ ok: true, pauseAt: 0 });
    expect(resolvePause("7", trace)).toEqual({ ok: true, pauseAt: 7 });
    expect(resolvePause(String(length - 1), trace)).toEqual({ ok: true, pauseAt: length - 1 });
    expect(resolvePause("last", trace)).toEqual({ ok: true, pauseAt: "last" });
  });

  it("absent, the caller's default", () => {
    expect(resolvePause(null, trace)).toEqual({ ok: true, pauseAt: "last" });
    expect(resolvePause(null, trace, 7)).toEqual({ ok: true, pauseAt: 7 });
  });

  it.each(["", "-1", "1.5", "1e2", "seven", "LAST", " 3", "0x1"])(
    "%j is neither a number nor last: a failure",
    (raw) => {
      const result = resolvePause(raw, trace);
      expect(result).toEqual({
        ok: false,
        message: `pause '${raw}' is neither a number nor 'last'`,
      });
    },
  );

  it("an index past the end is out of range: a failure", () => {
    expect(resolvePause(String(length), trace)).toEqual({
      ok: false,
      message: `pause ${length} is out of range: the trace has ${length} events`,
    });
  });
});
