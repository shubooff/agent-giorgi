import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPacer, ZERO_COSTS } from "@/lib/replay/pacer";
import { createPlayer } from "@/lib/replay/player";
import { reduce, reduceAll } from "@/lib/run/reducer";
import { initialState } from "@/lib/run/state";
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

// The stage of D-053 and D-056: what the player tells it is recorded, so a test can read it.
const staged = vi.hoisted(() => [] as unknown[]);
vi.mock("@/lib/replay/stage-store", () => ({
  useStage: () => ({
    begin: (animate: boolean) => staged.push({ begin: animate }),
    schedule: (release: unknown) => staged.push({ schedule: release }),
    clear: () => staged.push("clear"),
  }),
}));

// The UI store's one field the player writes: Start again's carry (#190).
const ui = vi.hoisted(() => ({ contactCarry: null as unknown }));
vi.mock("@/lib/ui/store", () => ({
  useSetUi: () => (fields: { contactCarry?: unknown }) => {
    if ("contactCarry" in fields) ui.contactCarry = fields.contactCarry;
  },
  useUiSnapshot: () => () => ui,
}));

vi.mock("@/components/shell/trace-meta", () => ({
  useSetTraceMeta: () => () => {},
  traceMetaOf: () => ({ kind: "sample" }),
}));

const { RunPlayer } = await import("@/components/replay/RunPlayer");

type Play = (trace: Trace, meta: { kind: "sample" }) => Promise<string>;
type Carry = { name: string; email: string; message: string };
type PlayerValue = {
  play: Play;
  playQuery: (queryId: string, options?: { carry: Carry }) => void;
};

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
  staged.length = 0;
  ui.contactCarry = null;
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
    const element = RunPlayer({ children: null, queryFixtures: null }) as ReactElement<{
      value: PlayerValue;
    }>;
    const { play } = element.props.value;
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

describe("RunPlayer and the stage (D-053, D-056)", () => {
  it("begins the stage, then tells it each wait the pacer decides, from one event to the next", async () => {
    const element = RunPlayer({ children: null, queryFixtures: null }) as ReactElement<{
      value: PlayerValue;
    }>;
    const trace = slowTrace();
    void element.props.value.play(trace, { kind: "sample" });
    await vi.runAllTimersAsync();
    expect(applied).toHaveLength(trace.events.length);
    const [begin, ...schedules] = staged;
    // Outside a browser there is no motion preference, so the run types its text.
    expect(begin).toEqual({ begin: true });
    expect(schedules).toHaveLength(trace.events.length - 1);
    schedules.forEach((entry, index) => {
      const from = trace.events[index];
      const to = trace.events[index + 1];
      expect(entry).toMatchObject({ schedule: { fromMs: from?.atMs, toMs: to?.atMs } });
    });
  });

  it("a query that fails to load stops the clock", async () => {
    const element = RunPlayer({ children: null, queryFixtures: null }) as ReactElement<{
      value: PlayerValue;
    }>;
    element.props.value.playQuery("about");
    await vi.runAllTimersAsync();
    expect(staged).toEqual(["clear"]);
  });
});

describe("RunPlayer.playQuery", () => {
  it("a query with no recorded run applies the loader's run-error and plays nothing", async () => {
    const element = RunPlayer({ children: null, queryFixtures: null }) as ReactElement<{
      value: PlayerValue;
    }>;
    element.props.value.playQuery("about");
    await vi.runAllTimersAsync();
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({ type: "run-error" });
    expect(JSON.stringify(applied[0])).toContain("no recorded run yet");
  });

  it("the loader's run-error is a run of its own: it replaces a finished run (#161, D-049)", async () => {
    const element = RunPlayer({ children: null, queryFixtures: null }) as ReactElement<{
      value: PlayerValue;
    }>;
    const { playQuery } = element.props.value;
    playQuery("projects");
    await vi.runAllTimersAsync();
    playQuery("projects");
    await vi.runAllTimersAsync();
    const [first, second] = applied.map((event) => AgentEventSchema.parse(event));
    // Each failure takes its own runId from the play count, as a play does (D-043 item 1).
    expect(first).toMatchObject({
      type: "run-error",
      runId: expect.stringMatching(/^projects#\d+$/),
    });
    expect(second).toMatchObject({
      type: "run-error",
      runId: expect.stringMatching(/^projects#\d+$/),
    });
    expect(first?.type === "run-error" && first.runId).not.toBe(
      second?.type === "run-error" && second.runId,
    );

    // Through the real reducer: after `fit-run` has finished, the board shows the failure.
    const finished = reduceAll(initialState(), fixture("fit-run").events);
    const next = reduce(finished, first as AgentEvent);
    expect(next).toMatchObject({ status: "error", prompt: null, callOrder: [] });
    expect(next.errorMessage).toContain("no recorded run yet");
  });

  it("an own key only: a query named like an object property finds no fixture", async () => {
    const element = RunPlayer({
      children: null,
      queryFixtures: { fit: "fit-run" },
    }) as ReactElement<{
      value: PlayerValue;
    }>;
    element.props.value.playQuery("constructor");
    await vi.runAllTimersAsync();
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({ type: "run-error" });
  });

  it("a start made while a query loads wins: the earlier load plays nothing", async () => {
    const element = RunPlayer({ children: null, queryFixtures: null }) as ReactElement<{
      value: PlayerValue;
    }>;
    const { play, playQuery } = element.props.value;
    playQuery("about");
    void play(slowTrace(), { kind: "sample" });
    await vi.advanceTimersByTimeAsync(10);
    // Only the trace's first event: the failed load of the earlier query applied no run-error.
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({ type: "run-start" });
  });
});

// #190: a carry belongs to the replay it was made for. Start again hands it to the start it makes;
// every other start, and a load that fails, drops it, so no later contact run opens with it.
describe("RunPlayer and Start again's carry (#190)", () => {
  const carry: Carry = { name: "Carry Person", email: "carry@example.com", message: "CARRIED" };

  // The store as Start again leaves it: holding the carry when its start is made.
  function startAgain(value: PlayerValue): void {
    ui.contactCarry = carry;
    value.playQuery("contact", { carry });
  }

  function player(): PlayerValue {
    const element = RunPlayer({ children: null, queryFixtures: null }) as ReactElement<{
      value: PlayerValue;
    }>;
    return element.props.value;
  }

  it("the start Start again makes writes its carry as it starts", () => {
    player().playQuery("contact", { carry });
    expect(ui.contactCarry).toEqual(carry);
  });

  it("another query started before the replay reaches its draft drops the carry", async () => {
    const value = player();
    startAgain(value);
    value.playQuery("fit");
    expect(ui.contactCarry).toBeNull();
    await vi.runAllTimersAsync();
    expect(ui.contactCarry).toBeNull();
  });

  it("a trace played in hand drops the carry, and the replay's stale load does not bring it back", async () => {
    const value = player();
    startAgain(value);
    void value.play(slowTrace(), { kind: "sample" });
    expect(ui.contactCarry).toBeNull();
    await vi.runAllTimersAsync();
    expect(ui.contactCarry).toBeNull();
  });

  it("a replay whose trace fails to load drops its carry with the run-error", async () => {
    startAgain(player());
    await vi.runAllTimersAsync();
    expect(applied[0]).toMatchObject({ type: "run-error" });
    expect(ui.contactCarry).toBeNull();
  });
});
