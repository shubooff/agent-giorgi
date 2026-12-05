// The design suite's bounds (#195, spec 08 section 5.7): a step that never settles fails within its
// bound, with the step named, and a timer that fires late says so. Real timers with short bounds:
// the point is that a never-settling promise really is cut off, measured on the clock.
import { describe, expect, it } from "vitest";
import {
  BoundExceeded,
  CLOSE_MS,
  LATE_MS,
  MARGIN_MS,
  OPEN_MS,
  PAGE_WORK_MS,
  boundMessage,
  capped,
  deadlineOf,
  inContext,
  within,
} from "../design/bound.ts";

const never = <T>(): Promise<T> => new Promise<T>(() => {});

/** How long `promise` takes to settle, and what it settled to. */
async function timed<T>(promise: Promise<T>): Promise<{ ms: number; value?: T; error?: unknown }> {
  const started = performance.now();
  try {
    const value = await promise;
    return { ms: performance.now() - started, value };
  } catch (error) {
    return { ms: performance.now() - started, error };
  }
}

describe("within", () => {
  it("passes a value through when the work settles first", async () => {
    await expect(within(Promise.resolve(7), 1_000, "step")).resolves.toBe(7);
  });

  it("passes the work's own failure through", async () => {
    await expect(within(Promise.reject(new Error("boom")), 1_000, "step")).rejects.toThrow("boom");
  });

  it("fails a promise that never settles within its bound, naming the step", async () => {
    const { ms, error } = await timed(within(never(), 50, "idle@1440 · axe"));
    expect(error).toBeInstanceOf(BoundExceeded);
    expect(String(error)).toContain("idle@1440 · axe: did not settle within 50 ms");
    expect(ms).toBeGreaterThanOrEqual(45);
    expect(ms).toBeLessThan(1_000);
  });

  it("says when its timer fired late, as after a sleep", async () => {
    // A clock that jumps 487 s between the start and the timer, as the machine's did in #195.
    const readings = [0, 487_050];
    const error = await within(never(), 50, "step", () => readings.shift() ?? 487_050).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(BoundExceeded);
    expect(error instanceof BoundExceeded ? error.late : 0).toBe(487_000);
    expect(String(error)).toContain("fired 487.0 s late");
    expect(String(error)).toContain("the machine slept");
  });
});

describe("boundMessage", () => {
  it("adds nothing for a timer on time", () => {
    expect(boundMessage("step", 50, LATE_MS - 1)).toBe("step: did not settle within 50 ms");
  });
});

describe("inContext", () => {
  const bounds = { open: 60, page: 60, close: 40 };

  function fakeContext(close: () => Promise<void>) {
    const calls = { close: 0 };
    return {
      calls,
      context: {
        close: () => {
          calls.close += 1;
          return close();
        },
      },
    };
  }

  it("keeps one context's three bounds inside the 60 s test timeout", () => {
    expect(OPEN_MS + PAGE_WORK_MS + CLOSE_MS).toBeLessThan(60_000);
  });

  it("returns the work's value and closes the context", async () => {
    const { calls, context } = fakeContext(() => Promise.resolve());
    const value = await inContext(
      async () => context,
      "board",
      async () => "read",
      bounds,
    );
    expect(value).toBe("read");
    expect(calls.close).toBe(1);
  });

  it("fails page work that never settles within the page bound, then closes", async () => {
    const { calls, context } = fakeContext(() => Promise.resolve());
    const { ms, error } = await timed(
      inContext(
        async () => context,
        "axe",
        () => never(),
        bounds,
      ),
    );
    expect(String(error)).toContain("axe: did not settle within 60 ms");
    expect(calls.close).toBe(1);
    expect(ms).toBeLessThan(1_000);
  });

  it("fails a close that never settles within the close bound", async () => {
    const { context } = fakeContext(() => never());
    const { ms, error } = await timed(
      inContext(
        async () => context,
        "axe",
        async () => 1,
        bounds,
      ),
    );
    expect(String(error)).toContain("axe: context.close: did not settle within 40 ms");
    expect(ms).toBeLessThan(1_000);
  });

  it("reports the work's failure when the close hangs too, within both bounds", async () => {
    const { context } = fakeContext(() => never());
    const { ms, error } = await timed(
      inContext(
        async () => context,
        "axe",
        () => never(),
        bounds,
      ),
    );
    expect(String(error)).toContain("axe: did not settle within 60 ms");
    expect(ms).toBeGreaterThanOrEqual(90);
    expect(ms).toBeLessThan(1_000);
  });

  it("fails a context that never opens", async () => {
    const { ms, error } = await timed(
      inContext(
        () => never<{ close(): Promise<void> }>(),
        "axe",
        async () => 1,
        bounds,
      ),
    );
    expect(String(error)).toContain("axe: browser.newContext: did not settle within 60 ms");
    expect(ms).toBeLessThan(1_000);
  });
});

describe("inContext with a context that opens late", () => {
  const bounds = { open: 30, page: 1_000, close: 1_000 };
  const later = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  it("closes a context that opens after its bound fired, and does not run the work", async () => {
    const calls = { close: 0, work: 0 };
    const context = {
      close: () => {
        calls.close += 1;
        return Promise.resolve();
      },
    };
    const { error } = await timed(
      inContext(
        () => later(80).then(() => context),
        "axe",
        async () => {
          calls.work += 1;
        },
        bounds,
      ),
    );
    expect(String(error)).toContain("axe: browser.newContext: did not settle within 30 ms");
    expect(calls.close).toBe(0);
    await later(150);
    expect(calls.close).toBe(1);
    expect(calls.work).toBe(0);
  });

  it("swallows the late context's close failure and an open that fails after its bound", async () => {
    const unhandled: unknown[] = [];
    const record = (reason: unknown) => unhandled.push(reason);
    process.on("unhandledRejection", record);
    try {
      const closing = timed(
        inContext(
          () => later(60).then(() => ({ close: () => Promise.reject(new Error("closed")) })),
          "board",
          async () => 1,
          bounds,
        ),
      );
      const failing = timed(
        inContext(
          () => later(60).then(() => Promise.reject(new Error("no browser"))),
          "page",
          async () => 1,
          bounds,
        ),
      );
      expect(String((await closing).error)).toContain("board: browser.newContext");
      expect(String((await failing).error)).toContain("page: browser.newContext");
      await later(150);
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", record);
    }
  });
});

describe("capped", () => {
  it("keeps a step's own bound when the test has time for it, or no deadline", () => {
    expect(capped(40_000, 1_000 + 60_000, 1_000)).toBe(40_000);
    expect(capped(40_000, undefined, 1_000)).toBe(40_000);
  });

  it("cuts a step's bound to the time left before the deadline, less the margin", () => {
    // 45 s into a 60 s test: 15 s left, of which the margin is kept for the failure to land.
    expect(capped(40_000, 60_000, 45_000)).toBe(15_000 - MARGIN_MS);
  });

  it("never goes below zero", () => {
    expect(capped(40_000, 60_000, 60_000)).toBe(0);
  });
});

describe("deadlineOf", () => {
  it("is the start plus the test's timeout, and none for a timeout of 0", () => {
    expect(deadlineOf(60_000, 1_000)).toBe(61_000);
    expect(deadlineOf(0, 1_000)).toBeUndefined();
  });
});

describe("inContext under a deadline", () => {
  const bounds = { open: 5_000, page: 5_000, close: 5_000 };
  const context = { close: () => Promise.resolve() };

  it("cuts a second context's page work to the time left, naming it, before the deadline", async () => {
    // Two contexts chained in one test, as a region test with its axe run: the first takes
    // 60 ms, the second never settles. Its 5 s bound is cut to what is left of the test.
    const started = performance.now();
    const deadline = started + MARGIN_MS + 150;
    await inContext(
      async () => context,
      "extract",
      () => new Promise((resolve) => setTimeout(resolve, 60)),
      { ...bounds, deadline },
    );
    const { error } = await timed(
      inContext(
        async () => context,
        "axe",
        () => never(),
        { ...bounds, deadline },
      ),
    );
    const ended = performance.now();
    expect(error).toBeInstanceOf(BoundExceeded);
    expect(String(error)).toContain("axe: did not settle within");
    expect(String(error)).toContain("the time left in the test");
    expect(ended).toBeLessThan(deadline - MARGIN_MS + 500);
    expect(ended - started).toBeGreaterThanOrEqual(140);
  });

  it("does not mention the deadline when the step's own bound is shorter", async () => {
    const { error } = await timed(
      inContext(
        async () => context,
        "axe",
        () => never(),
        {
          open: 50,
          page: 50,
          close: 50,
          deadline: performance.now() + 60_000,
        },
      ),
    );
    expect(String(error)).toContain("axe: did not settle within 50 ms");
    expect(String(error)).not.toContain("the time left in the test");
  });
});
