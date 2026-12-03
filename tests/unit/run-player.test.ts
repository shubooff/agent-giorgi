import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPacer, ZERO_COSTS } from "@/lib/replay/pacer";
import { createPlayer } from "@/lib/replay/player";
import { AgentEventSchema, type AgentEvent, type Trace } from "@/lib/schema";
import { fixture } from "./helpers/runs";

// Spec 03 section 2 and spec 02 section 10.1: `cancel()` ends the pending wait at once, and the
// page's `RunPlayer` cancels its player when it unmounts (review of batch b-7, finding 7).
//
// There is no DOM in the unit suite, so `RunPlayer` is called as a function with React's state and
// effect hooks standing in: `useState` runs its initialiser, `useEffect` records the effect, and the
// test plays the effect and its cleanup as React would around a mount and an unmount.

const react = vi.hoisted(() => ({ effects: [] as (() => void | (() => void))[] }));
const applied = vi.hoisted(() => [] as unknown[]);

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: <T>(initial: T | (() => T)) => [
      typeof initial === "function" ? (initial as () => T)() : initial,
      () => {},
    ],
    useEffect: (effect: () => void | (() => void)) => {
      react.effects.push(effect);
    },
  };
});

vi.mock("@/lib/run/store", () => ({
  useApply: () => (event: unknown) => applied.push(event),
}));

vi.mock("@/components/shell/trace-meta", () => ({
  useSetTraceMeta: () => () => {},
}));

const { RunPlayer } = await import("@/components/replay/RunPlayer");

type Play = (trace: Trace, meta: { kind: "sample" }) => Promise<string>;

// One long recorded gap after the first event, so a run is in a wait when it is cancelled.
function slowTrace(): Trace {
  const trace = fixture("gate-on-topic-run");
  return {
    ...trace,
    events: trace.events.map((event) =>
      AgentEventSchema.parse({ ...event, atMs: event.seq === 0 ? 0 : 4000 + event.seq }),
    ),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  react.effects.length = 0;
  applied.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("cancel", () => {
  it("clears the pending wait at once and resolves the run cancelled without waiting", async () => {
    const events: AgentEvent[] = [];
    const player = createPlayer({
      apply: (event) => events.push(event),
      pacer: createPacer({ costs: ZERO_COSTS }),
    });
    let outcome: string | null = null;
    void player.play(slowTrace()).then((value) => {
      outcome = value;
    });
    await vi.advanceTimersByTimeAsync(10);
    expect(events).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(1);
    player.cancel();
    expect(vi.getTimerCount()).toBe(0);
    // Only microtasks run here; no time passes.
    await vi.advanceTimersByTimeAsync(0);
    expect(outcome).toBe("cancelled");
    await vi.runAllTimersAsync();
    expect(events).toHaveLength(1);
  });

  it("a superseding play ends the old run's wait at once", async () => {
    const player = createPlayer({ apply: () => {}, pacer: createPacer({ costs: ZERO_COSTS }) });
    let first: string | null = null;
    void player.play(slowTrace()).then((value) => {
      first = value;
    });
    await vi.advanceTimersByTimeAsync(10);
    void player.play(slowTrace());
    await vi.advanceTimersByTimeAsync(0);
    expect(first).toBe("cancelled");
    // Only the new run's own wait is pending.
    expect(vi.getTimerCount()).toBe(1);
  });
});

describe("RunPlayer", () => {
  it("cancels its player on unmount: nothing more is applied and no timer is left", async () => {
    const element = RunPlayer({ children: null }) as ReactElement<{ value: Play }>;
    const play = element.props.value;
    // Mount.
    const cleanups = react.effects.map((effect) => effect());
    expect(cleanups.some((cleanup) => typeof cleanup === "function")).toBe(true);

    let outcome: string | null = null;
    void play(slowTrace(), { kind: "sample" }).then((value) => {
      outcome = value;
    });
    await vi.advanceTimersByTimeAsync(10);
    expect(applied).toHaveLength(1);

    // Unmount.
    for (const cleanup of cleanups) if (typeof cleanup === "function") cleanup();
    expect(vi.getTimerCount()).toBe(0);
    await vi.runAllTimersAsync();
    expect(outcome).toBe("cancelled");
    expect(applied).toHaveLength(1);
  });
});
