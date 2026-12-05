// The design suite's bounds (#195, spec 08 section 5.7): a step that never settles fails within its
// bound, with the step named, and a timer that fires late says so. Real timers with short bounds:
// the point is that a never-settling promise really is cut off, measured on the clock.
import { describe, expect, it } from "vitest";
import {
  BoundExceeded,
  CLOSE_MS,
  LATE_MS,
  PAGE_WORK_MS,
  boundMessage,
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
  const bounds = { page: 60, close: 40 };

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

  it("keeps the suite's bounds inside the 60 s test timeout", () => {
    expect(PAGE_WORK_MS + CLOSE_MS).toBeLessThan(60_000);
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
