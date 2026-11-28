import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tokens } from "@/lib/motion/tokens";
import { createPacer, MIN_STEPS, minStepAfter, type StepTable } from "@/lib/replay/pacer";
import { createPlayer } from "@/lib/replay/player";
import type { AgentEvent, Trace } from "@/lib/schema";
import { TraceSchema } from "@/lib/schema";
import {
  block,
  evalResult,
  MEMORY,
  runFinish,
  runStart,
  sequence,
  synthesisStart,
  TOOL,
  toolCall,
  toolResult,
} from "./helpers/events";

// The pacer's numbers are the final prototype's, and each one is a sum of the motion tokens of the
// choreography it waits for (spec 11 section 5.1). These cases test the mechanism rather than the
// arithmetic: that a minimum is built from tokens and not from a literal, that the longer of the
// recorded gap and the minimum wins, and that reduced motion removes the minimum altogether. A
// retuned token therefore moves the pacing without touching a case here.

function eventsOf(pending: Parameters<typeof sequence>[0], gaps?: readonly number[]): AgentEvent[] {
  return [...sequence(pending, gaps === undefined ? {} : { gaps })];
}

describe("the minimum step after an event", () => {
  it("comes from the motion tokens, never from a number typed here", () => {
    const [start, call, result] = eventsOf([
      runStart(),
      toolCall("c1", TOOL, "search_adrs"),
      toolResult("c1", TOOL, { sourceIds: ["adr-001", "adr-002"] }),
    ]);

    expect(minStepAfter(start as AgentEvent)).toBe(tokens.duration.dim);
    // The pill, then the packet out, then the called node's status change.
    expect(minStepAfter(call as AgentEvent)).toBe(
      tokens.delay["after-pill"] + tokens.duration.packet + tokens.duration.status,
    );
    // The beat, the return packet, the status change, and one stagger per returned item.
    expect(minStepAfter(result as AgentEvent)).toBe(
      tokens.duration.hold +
        tokens.duration.packet +
        tokens.duration.status +
        2 * tokens.duration.stagger,
    );
  });

  it("a result that returned no ids waits no stagger", () => {
    const [, , result] = eventsOf([
      runStart(),
      toolCall("c1", TOOL, "search_adrs"),
      toolResult("c1", TOOL, { sourceIds: [] }),
    ]);
    expect(minStepAfter(result as AgentEvent)).toBe(
      tokens.duration.hold + tokens.duration.packet + tokens.duration.status,
    );
  });

  it("prose holds back only its own line, and the table covers every event type", () => {
    expect(MIN_STEPS.after["text-delta"]).toBe(tokens.duration.fast);
    expect(Object.keys(MIN_STEPS.after)).toHaveLength(12);
    for (const value of Object.values(MIN_STEPS.after)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
    }
  });

  it("takes a table of its own, so the owner's tuning is one constant", () => {
    const flat: StepTable = {
      after: { ...MIN_STEPS.after, "tool-call": 42 },
      perReturnedItem: 0,
    };
    const [, call] = eventsOf([runStart(), toolCall("c1", TOOL, "search_adrs")]);
    expect(minStepAfter(call as AgentEvent, flat)).toBe(42);
  });
});

describe("the pacer", () => {
  it("releases the first event at once", () => {
    const pacer = createPacer();
    const [start] = eventsOf([runStart()]);
    expect(pacer.next(start as AgentEvent)).toBe(0);
  });

  it("holds an event until the previous event's choreography has finished", () => {
    const pacer = createPacer();
    // 40 ms recorded between the call and its result: far less than the packet's flight.
    const [start, call, result] = eventsOf(
      [runStart(), toolCall("c1", TOOL, "search_adrs"), toolResult("c1", TOOL, { sourceIds: [] })],
      [20, 40],
    );
    pacer.next(start as AgentEvent);
    expect(pacer.next(call as AgentEvent)).toBe(tokens.duration.dim);
    expect(pacer.next(result as AgentEvent)).toBe(
      tokens.delay["after-pill"] + tokens.duration.packet + tokens.duration.status,
    );
  });

  it("the recorded gap wins when it is longer, still capped at 1.2 s", () => {
    const pacer = createPacer();
    const [start, call, result] = eventsOf(
      [runStart(), toolCall("c1", TOOL, "search_adrs"), toolResult("c1", TOOL, { sourceIds: [] })],
      [900, 4000],
    );
    pacer.next(start as AgentEvent);
    expect(pacer.next(call as AgentEvent)).toBe(900);
    expect(pacer.next(result as AgentEvent)).toBe(1200);
  });

  it("reduced motion applies events with no minimum step", () => {
    const pacer = createPacer({ reducedMotion: true });
    const [start, call, result] = eventsOf(
      [runStart(), toolCall("c1", TOOL, "search_adrs"), toolResult("c1", TOOL, { sourceIds: [] })],
      [20, 40],
    );
    pacer.next(start as AgentEvent);
    expect(pacer.next(call as AgentEvent)).toBe(20);
    expect(pacer.next(result as AgentEvent)).toBe(40);
  });

  it("the speed factor scales the minimum and the recorded gap alike", () => {
    const pacer = createPacer({ speed: 2 });
    const [start, call, result] = eventsOf(
      [runStart(), toolCall("c1", TOOL, "search_adrs"), toolResult("c1", TOOL, { sourceIds: [] })],
      [20, 4000],
    );
    pacer.next(start as AgentEvent);
    expect(pacer.next(call as AgentEvent)).toBe(tokens.duration.dim / 2);
    expect(pacer.next(result as AgentEvent)).toBe(600);
  });

  it("reset puts the next event back at the front of a run", () => {
    const pacer = createPacer();
    const [start, call] = eventsOf([runStart(), toolCall("c1", TOOL, "search_adrs")], [20]);
    pacer.next(start as AgentEvent);
    pacer.reset();
    expect(pacer.next(call as AgentEvent)).toBe(0);
  });
});

// A featured run's shape: three retrievals with their results, prose, two blocks, the verdict and
// the finish, with a four-second model pause before synthesis.
const FEATURED_GAPS = [300, 700, 400, 800, 500, 900, 4000, 400, 900, 1000, 1100];

function featured(): Trace {
  return TraceSchema.parse({
    queryId: "agent-harness",
    recordedAt: "2026-11-28",
    model: "claude-haiku-5-5",
    prompt: "What has Giorgi built with AI agents?",
    events: sequence(
      [
        runStart(),
        toolCall("c1", MEMORY, "read_memory"),
        toolResult("c1", MEMORY, { sourceIds: ["ai-harnesses", "adr-001"] }),
        toolCall("c2", MEMORY, "read_memory"),
        toolResult("c2", MEMORY, { sourceIds: ["adr-002"] }),
        toolCall("c3", TOOL, "search_adrs"),
        toolResult("c3", TOOL, { sourceIds: ["adr-001", "adr-002"] }),
        synthesisStart(),
        block(),
        block(),
        evalResult(),
        runFinish(),
      ],
      { gaps: FEATURED_GAPS },
    ),
  });
}

describe("a featured run's length", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // Loose on purpose: the band is the owner's "roughly 8 to 12 seconds at 1×", and the numbers
  // inside the step table will move.
  async function lengthOf(speed: number): Promise<number> {
    const started = Date.now();
    let settled = false;
    const done = createPlayer({ apply: () => {}, speed }).play(featured());
    void done.then(() => {
      settled = true;
    });
    while (!settled && Date.now() - started < 60_000) {
      await vi.advanceTimersByTimeAsync(50);
    }
    expect(await done).toBe("finished");
    return Date.now() - started;
  }

  it("takes roughly eight to twelve seconds at 1×", async () => {
    const ms = await lengthOf(1);
    expect(ms).toBeGreaterThan(7000);
    expect(ms).toBeLessThan(13_000);
  });

  it("the speed factor shortens the whole run", async () => {
    const ms = await lengthOf(2);
    expect(ms).toBeGreaterThan(3000);
    expect(ms).toBeLessThan(7000);
  });
});
