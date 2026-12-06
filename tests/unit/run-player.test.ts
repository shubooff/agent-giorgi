import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPacer, ZERO_COSTS } from "@/lib/replay/pacer";
import { createPlayer } from "@/lib/replay/player";
import { reduce, reduceAll } from "@/lib/run/reducer";
import { initialState } from "@/lib/run/state";
import { AgentEventSchema, type AgentEvent, type Trace } from "@/lib/schema";
import { LIVE_RESPONSE_TIMEOUT_MS } from "@/lib/agent/live-source";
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
    run: (clock: unknown) => staged.push({ run: clock }),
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

// The badge's envelope each start writes, so a test can read which kind of run it said.
const metas = vi.hoisted(() => [] as unknown[]);
vi.mock("@/components/shell/trace-meta", () => ({
  useSetTraceMeta: () => (meta: unknown) => metas.push(meta),
  traceMetaOf: () => ({ kind: "sample" }),
}));

const { RunPlayer } = await import("@/components/replay/RunPlayer");

// The scripted contact run the page hands over. `contact-run` is that sequence written down (#174,
// `tests/unit/contact-sequence.test.ts`), and a test needs no build to hold it.
const CONTACT_RUN = fixture("contact-run");

type Play = (trace: Trace, meta: { kind: "sample" }) => Promise<string>;
type Carry = { name: string; email: string; message: string };
type LiveResult =
  | { kind: "played"; outcome: string; dropped: number }
  | { kind: "cancelled" }
  | { kind: "busy" }
  | {
      kind: "refused";
      refusal: { error: string } | null;
      status: number | null;
      retryAfterSec: number | null;
    };
type PlayerValue = {
  play: Play;
  playQuery: (queryId: string, options?: { carry: Carry }) => void;
  playLive: (prompt: string, options?: { onAccept?: () => void }) => Promise<LiveResult>;
  stopLive: () => void;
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

// The recorded traces' route (`/traces/<queryId>`, D-074): what it serves, by path. Empty unless a
// test serves one, so every other query answers 404, "no recorded run yet".
const served = vi.hoisted(() => new Map<string, unknown>());

beforeEach(() => {
  served.clear();
  vi.stubGlobal("fetch", async (url: string) =>
    served.has(url)
      ? new Response(JSON.stringify(served.get(url)), { status: 200 })
      : new Response(null, { status: 404 }),
  );
  vi.useFakeTimers();
  react.effects.length = 0;
  applied.length = 0;
  staged.length = 0;
  metas.length = 0;
  ui.contactCarry = null;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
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
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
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
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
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
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
      value: PlayerValue;
    }>;
    element.props.value.playQuery("about");
    await vi.runAllTimersAsync();
    expect(staged).toEqual(["clear"]);
  });
});

describe("RunPlayer.playQuery", () => {
  it("a query with no recorded run applies the loader's run-error and plays nothing", async () => {
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
      value: PlayerValue;
    }>;
    element.props.value.playQuery("about");
    await vi.runAllTimersAsync();
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({ type: "run-error" });
    expect(JSON.stringify(applied[0])).toContain("no recorded run yet");
  });

  // S-6 (#120): in every build a query plays its recording from `/traces/<queryId>`.
  it("a query with a recorded run plays it from the trace route", async () => {
    const recorded = { ...fixture("fit-run"), sample: undefined, queryId: "projects" };
    const start = recorded.events[0];
    if (start?.type === "run-start") recorded.events[0] = { ...start, queryId: "projects" };
    served.set("/traces/projects", recorded);
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
      value: PlayerValue;
    }>;
    element.props.value.playQuery("projects");
    await vi.runAllTimersAsync();
    expect(applied).toHaveLength(recorded.events.length);
    expect(applied[0]).toMatchObject({ type: "run-start", queryId: "projects" });
    expect(applied.at(-1)).toMatchObject({ type: "run-finish" });
  });

  it("a fixture the flagged build names wins over the recording", async () => {
    served.set("/traces/fit", { not: "a trace" });
    served.set("/e2e/fixtures/fit-run", fixture("fit-run"));
    const element = RunPlayer({
      children: null,
      queryFixtures: { fit: "fit-run" },
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
      value: PlayerValue;
    }>;
    element.props.value.playQuery("fit");
    await vi.runAllTimersAsync();
    expect(applied).toHaveLength(fixture("fit-run").events.length);
    expect(applied[0]).toMatchObject({ type: "run-start", queryId: "fit" });
  });

  it("the loader's run-error is a run of its own: it replaces a finished run (#161, D-049)", async () => {
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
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
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
      value: PlayerValue;
    }>;
    element.props.value.playQuery("constructor");
    await vi.runAllTimersAsync();
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({ type: "run-error" });
  });

  it("a start made while a query loads wins: the earlier load plays nothing", async () => {
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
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
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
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

  it("the contact replay takes its carry with no load in between", async () => {
    startAgain(player());
    expect(ui.contactCarry).toEqual(carry);
    await vi.runAllTimersAsync();
    expect(applied.at(-1)).toMatchObject({ type: "run-finish" });
    expect(ui.contactCarry).toEqual(carry);
  });

  // The contact run is in hand and cannot fail to load (#174), but a carried start whose trace
  // does fail still drops what it carried.
  it("a carried start whose trace fails to load drops its carry with the run-error", async () => {
    const value = player();
    ui.contactCarry = carry;
    value.playQuery("projects", { carry });
    await vi.runAllTimersAsync();
    expect(applied[0]).toMatchObject({ type: "run-error" });
    expect(ui.contactCarry).toBeNull();
  });
});

// #174: the contact query plays the scripted run the page hands over, in every build, with no load
// and no fixture table, and the badge says it is scripted.
describe("RunPlayer and the scripted contact run (#174)", () => {
  it("plays the run in hand, with the fixture table absent, to awaiting approval", async () => {
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{ value: PlayerValue }>;
    element.props.value.playQuery("contact");
    expect(metas).toEqual([{ kind: "scripted" }]);
    await vi.runAllTimersAsync();
    const events = applied.map((event) => AgentEventSchema.parse(event));
    expect(events.map((event) => event.type)).toEqual(
      CONTACT_RUN.events.map((event) => event.type),
    );
    // Its own run, with the play number stamped, and nothing else changed.
    expect(events[0]).toMatchObject({ type: "run-start", queryId: "contact" });
    expect(events[0]?.type === "run-start" && events[0].runId).toMatch(/^contact-1#\d+$/);
    expect(events.slice(1)).toEqual(CONTACT_RUN.events.slice(1));
    expect(reduceAll(initialState(), events).status).toBe("awaiting-approval");
  });

  it("another query still loads, and fails without a recording", async () => {
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{ value: PlayerValue }>;
    element.props.value.playQuery("fit");
    await vi.runAllTimersAsync();
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({ type: "run-error" });
  });
});

// Correctness 5 of the review of batch b-19: asking a live question cancelled the playing replay
// and began the stage before the server answered, so a refusal (live-off at launch) froze the
// replay mid-run; and an aborted request read as a refusal nobody could read. The replay is now
// cancelled, and the stage begun, only once the server accepted the run, and an abort is its own
// result. `fetch` is stubbed: it answers what each test says, and rejects as a browser does when
// its signal aborts.
describe("RunPlayer.playLive (correctness 5)", () => {
  type Answer = () => Response;
  const pending: { answer: (make: Answer) => void }[] = [];

  beforeEach(() => {
    pending.length = 0;
    vi.stubGlobal("fetch", (_url: unknown, init?: RequestInit) => {
      return new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted.", "AbortError"));
        });
        pending.push({ answer: (make) => resolve(make()) });
      });
    });
  });

  function player(): PlayerValue {
    const element = RunPlayer({
      children: null,
      queryFixtures: null,
      contactRun: CONTACT_RUN,
    }) as ReactElement<{
      value: PlayerValue;
    }>;
    return element.props.value;
  }

  const liveOff = (): Response =>
    new Response(JSON.stringify({ error: "live-off", message: "Live mode is off." }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });

  it("a refused question leaves the playing replay to finish, and begins nothing", async () => {
    const value = player();
    const trace = slowTrace();
    let replay: string | null = null;
    void value.play(trace, { kind: "sample" }).then((outcome) => {
      replay = outcome;
    });
    await vi.advanceTimersByTimeAsync(10);
    expect(applied).toHaveLength(1);

    const asked = value.playLive("What has he built?");
    await vi.advanceTimersByTimeAsync(0);
    pending[0]?.answer(liveOff);
    const result = await asked;
    expect(result).toEqual({
      kind: "refused",
      refusal: { error: "live-off", message: "Live mode is off." },
      status: 503,
      retryAfterSec: null,
    });

    await vi.runAllTimersAsync();
    expect(replay).toBe("finished");
    expect(applied).toHaveLength(trace.events.length);
    expect(
      staged.filter((entry) => typeof entry === "object" && entry !== null && "begin" in entry),
    ).toHaveLength(1);
  });

  it("an aborted question is cancelled, not a refusal", async () => {
    const value = player();
    const asked = value.playLive("What has he built?");
    await vi.advanceTimersByTimeAsync(0);
    // A replay started meanwhile aborts the live request.
    void value.play(slowTrace(), { kind: "sample" });
    expect(await asked).toEqual({ kind: "cancelled" });
  });

  it("an accepted question cancels the replay, begins the stage and plays the live run", async () => {
    const value = player();
    let replay: string | null = null;
    void value.play(slowTrace(), { kind: "sample" }).then((outcome) => {
      replay = outcome;
    });
    await vi.advanceTimersByTimeAsync(10);
    const begunBefore = staged.length;

    const events = fixture("fit-run").events.map((event) =>
      event.type === "run-start" ? { ...event, mode: "live" as const } : event,
    );
    const asked = value.playLive("What has he built?");
    await vi.advanceTimersByTimeAsync(0);
    expect(replay).toBeNull();
    pending[0]?.answer(
      () =>
        new Response(events.map((event) => `${JSON.stringify(event)}\n`).join(""), {
          headers: { "Content-Type": "application/x-ndjson; charset=utf-8" },
        }),
    );
    await vi.runAllTimersAsync();
    const result = await asked;
    expect(result).toEqual({ kind: "played", outcome: "ended", dropped: 0 });
    expect(replay).toBe("cancelled");
    expect(staged.slice(begunBefore)[0]).toMatchObject({ begin: expect.any(Boolean) });
    expect(applied.slice(-events.length)).toEqual(events);
  });

  const liveEvents = (): AgentEvent[] =>
    fixture("fit-run").events.map((event) =>
      event.type === "run-start" ? { ...event, mode: "live" as const } : event,
    );
  const stream = (lines: string): Response =>
    new Response(lines, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8" } });

  // Y-2: one live question at a time. A second, while the first waits for the server or plays, is
  // refused as busy and makes no request; the first is not aborted.
  it("a second question while one waits for the server is busy and makes no request", async () => {
    const value = player();
    const first = value.playLive("What has he built?");
    await vi.advanceTimersByTimeAsync(0);
    expect(await value.playLive("And what else?")).toEqual({ kind: "busy" });
    expect(pending).toHaveLength(1);
    pending[0]?.answer(liveOff);
    expect(await first).toMatchObject({ kind: "refused" });
    // Once the first has ended, the next question is asked.
    void value.playLive("And what else?");
    await vi.advanceTimersByTimeAsync(0);
    expect(pending).toHaveLength(2);
  });

  it("a second question while the first plays is busy too, and the first plays on", async () => {
    const value = player();
    const events = liveEvents();
    const first = value.playLive("What has he built?");
    await vi.advanceTimersByTimeAsync(0);
    pending[0]?.answer(() => stream(events.map((event) => `${JSON.stringify(event)}\n`).join("")));
    await vi.advanceTimersByTimeAsync(0);
    expect(await value.playLive("And what else?")).toEqual({ kind: "busy" });
    expect(pending).toHaveLength(1);
    await vi.runAllTimersAsync();
    expect(await first).toEqual({ kind: "played", outcome: "ended", dropped: 0 });
    expect(applied).toEqual(events);
  });

  it("tells onAccept once the server accepted, before the first event, and never on a refusal", async () => {
    const value = player();
    const accepted: number[] = [];
    const refusedAsk = value.playLive("q", { onAccept: () => accepted.push(applied.length) });
    await vi.advanceTimersByTimeAsync(0);
    pending[0]?.answer(liveOff);
    await refusedAsk;
    expect(accepted).toEqual([]);

    const events = liveEvents();
    const asked = value.playLive("q", { onAccept: () => accepted.push(applied.length) });
    await vi.advanceTimersByTimeAsync(0);
    pending[1]?.answer(() => stream(events.map((event) => `${JSON.stringify(event)}\n`).join("")));
    await vi.runAllTimersAsync();
    await asked;
    expect(accepted).toEqual([0]);
  });

  it("resolves with the count of lines that were not events", async () => {
    const value = player();
    const events = liveEvents();
    const lines = events.map((event) => `${JSON.stringify(event)}\n`);
    lines.splice(2, 0, "not json\n", '{"type":"nonsense"}\n');
    const asked = value.playLive("q");
    await vi.advanceTimersByTimeAsync(0);
    pending[0]?.answer(() => stream(lines.join("")));
    await vi.runAllTimersAsync();
    expect(await asked).toEqual({ kind: "played", outcome: "ended", dropped: 2 });
    expect(applied).toEqual(events);
  });

  it("a recorded start while a live run plays aborts it, and the next question is asked", async () => {
    const value = player();
    // A stream that never ends, so the live run is still playing when the chip is clicked.
    const events = liveEvents();
    const open = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(`${JSON.stringify(events[0])}\n`));
      },
    });
    const asked = value.playLive("q");
    await vi.advanceTimersByTimeAsync(0);
    pending[0]?.answer(
      () => new Response(open, { headers: { "Content-Type": "application/x-ndjson" } }),
    );
    await vi.advanceTimersByTimeAsync(10);
    void value.play(slowTrace(), { kind: "sample" });
    expect(await asked).toEqual({ kind: "cancelled" });
    void value.playLive("next");
    await vi.advanceTimersByTimeAsync(0);
    expect(pending).toHaveLength(2);
  });

  // Finding 1 of the review of batch b-25: a recorded start that stops an accepted live run is a
  // cancel, whatever the run had dropped, so no dropped-lines note appears under the run that
  // replaced it. The tool cards and `/whoami` start through `playQuery` with a query id, the contact
  // query plays its run in hand at once, and a trace in hand starts through `play`.
  const starters: { name: string; start: (value: PlayerValue) => void }[] = [
    { name: "a trace in hand", start: (value) => void value.play(slowTrace(), { kind: "sample" }) },
    { name: "a tool card or /whoami (a query id)", start: (value) => value.playQuery("about") },
    { name: "the contact run", start: (value) => value.playQuery(CONTACT_RUN.queryId) },
  ];
  for (const { name, start } of starters) {
    it(`${name} started while an accepted live run plays resolves it cancelled, dropped lines or not`, async () => {
      const value = player();
      const events = liveEvents();
      const open = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(`not an event\n${JSON.stringify(events[0])}\n`),
          );
        },
      });
      const asked = value.playLive("q");
      await vi.advanceTimersByTimeAsync(0);
      pending[0]?.answer(
        () => new Response(open, { headers: { "Content-Type": "application/x-ndjson" } }),
      );
      await vi.advanceTimersByTimeAsync(10);
      expect(applied).toEqual([events[0]]);
      start(value);
      expect(await asked).toEqual({ kind: "cancelled" });
    });
  }

  // Finding 2 of the review of batch b-25: the boot's replay stops the live question through the
  // player, so a request still waiting for the server is cancelled and its run never plays.
  it("stopLive cancels a request still waiting for the server, and the next question is asked", async () => {
    const value = player();
    const asked = value.playLive("q");
    await vi.advanceTimersByTimeAsync(0);
    value.stopLive();
    expect(await asked).toEqual({ kind: "cancelled" });
    expect(applied).toEqual([]);
    void value.playLive("next");
    await vi.advanceTimersByTimeAsync(0);
    expect(pending).toHaveLength(2);
  });

  // Finding 4 of the review of batch b-25: a request with no response in time is given up, so the
  // box is no longer busy and the next question is asked.
  it("a request with no response within the deadline is unreachable, and the slot is free", async () => {
    const value = player();
    const asked = value.playLive("q");
    await vi.advanceTimersByTimeAsync(LIVE_RESPONSE_TIMEOUT_MS);
    expect(await asked).toEqual({
      kind: "refused",
      refusal: null,
      status: null,
      retryAfterSec: null,
    });
    expect(applied).toEqual([]);
    void value.playLive("next");
    await vi.advanceTimersByTimeAsync(0);
    expect(pending).toHaveLength(2);
  });

  it("the unmount aborts a request still waiting for the server", async () => {
    const value = player();
    const asked = value.playLive("q");
    await vi.advanceTimersByTimeAsync(0);
    for (const effect of react.effects) {
      const cleanup = effect();
      if (typeof cleanup === "function") cleanup();
    }
    expect(await asked).toEqual({ kind: "cancelled" });
  });
});
