// Explicit bounds for the design suite's context opens, page work and context closes (#195, spec 08
// section 5.7). Playwright's test timeout already ends a test whose page stalls, but its message
// names no step, and a `page.evaluate` or `context.close` has no timeout of its own. `within` races
// one step against its own timer and names the step when the timer wins. One context's three
// bounds add up to 55 s, inside the 60 s test timeout; a test that opens a second context (a region
// test with its axe run, the waiver test) cuts each later step to the time left in the test, so a
// bounded step still fires first. It also says when that timer fired late: on macOS the monotonic
// clock runs on while the machine sleeps, so a run that slept mid-test ends, on wake, with a
// timeout that looks like minutes of hanging (#195 was a 487 s sleep, not a hang). Erasable
// TypeScript only, so Node and Vitest can import it.

/** Opening a browser context. */
export const OPEN_MS = 5_000;

/** The page work of one side of a board, or of one axe run: open, settle, read or analyze. */
export const PAGE_WORK_MS = 40_000;

/** Closing a browser context. With the open and the page work, 55 s of the 60 s test timeout. */
export const CLOSE_MS = 10_000;

/** What a step cut to a test's deadline leaves before it, for the failure to reach the test. */
export const MARGIN_MS = 1_000;

/** A timer that fires this much past its delay means this process did not run meanwhile. */
export const LATE_MS = 2_000;

export class BoundExceeded extends Error {
  readonly label: string;
  readonly ms: number;
  /** How far past its delay the timer fired, in ms. */
  readonly late: number;

  constructor(label: string, ms: number, late: number, cut = false) {
    super(boundMessage(label, ms, late, cut));
    this.name = "BoundExceeded";
    this.label = label;
    this.ms = ms;
    this.late = late;
  }
}

/** `cut`: the bound is the time left in the test, shorter than the step's own. */
export function boundMessage(label: string, ms: number, late: number, cut = false): string {
  const base = `${label}: did not settle within ${ms} ms${cut ? ", the time left in the test" : ""}`;
  if (late < LATE_MS) return base;
  return `${base}; its timer fired ${(late / 1000).toFixed(1)} s late, so this process did not run meanwhile (the machine slept, or the process was suspended or blocked)`;
}

/**
 * Settles as `work` settles, or rejects with a `BoundExceeded` naming `label` once `ms` have
 * passed, whichever comes first. The timer is cleared either way. `work` keeps running after the
 * bound wins; whatever it settles to then is ignored.
 */
export function within<T>(
  work: Promise<T>,
  ms: number,
  label: string,
  now: () => number = () => performance.now(),
  cut = false,
): Promise<T> {
  const started = now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const bound = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new BoundExceeded(label, ms, now() - started - ms, cut)), ms);
  });
  return Promise.race([work, bound]).finally(() => clearTimeout(timer));
}

/**
 * A step's bound under a test's deadline: its own `ms`, or the time left before `deadline` less
 * `MARGIN_MS`, whichever is less, and never below 0. No deadline leaves the step's own bound.
 */
export function capped(ms: number, deadline: number | undefined, now: number): number {
  if (deadline === undefined) return ms;
  return Math.max(0, Math.min(ms, Math.floor(deadline - MARGIN_MS - now)));
}

/** A test's deadline on `performance.now()`'s clock, from its timeout; none for a timeout of 0. */
export function deadlineOf(timeout: number, now: number = performance.now()): number | undefined {
  return timeout > 0 ? now + timeout : undefined;
}

type Closable = { close(): Promise<void> };

/**
 * The bounds `inContext` holds its steps to; the suite uses `SUITE_BOUNDS` and its test's
 * deadline, the unit test less.
 */
export type Bounds = { open: number; page: number; close: number; deadline?: number | undefined };

export const SUITE_BOUNDS: Bounds = { open: OPEN_MS, page: PAGE_WORK_MS, close: CLOSE_MS };

/**
 * Opens a context within `bounds.open`, runs `work` in it within `bounds.page` and closes it
 * within `bounds.close`, each step named in its failure and each cut to the time left before
 * `bounds.deadline`, so a stalled open, page or close fails the test inside its timeout, before
 * Playwright's own timeout fires. The context is closed whether or not the work settled, and a
 * context that opens after its bound fired is closed when it opens; when the work and the close
 * both fail, the work's failure is the one reported. A close that never settles leaves the context
 * open: the test fails, Playwright replaces the worker, and its browser goes with it.
 */
export async function inContext<C extends Closable, T>(
  open: () => Promise<C>,
  label: string,
  work: (context: C) => Promise<T>,
  bounds: Bounds = SUITE_BOUNDS,
): Promise<T> {
  const step = <R>(promise: Promise<R>, ms: number, name: string): Promise<R> => {
    const bound = capped(ms, bounds.deadline, performance.now());
    return within(promise, bound, name, undefined, bound < ms);
  };
  const opening = open();
  let context: C;
  try {
    context = await step(opening, bounds.open, `${label}: browser.newContext`);
  } catch (error) {
    // The bound fired first, or the open failed: a context that opens later is closed at once,
    // and whatever that open or close settles to is ignored.
    opening.then((late) => late.close()).catch(() => {});
    throw error;
  }
  let outcome: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    outcome = { ok: true, value: await step(work(context), bounds.page, label) };
  } catch (error) {
    outcome = { ok: false, error };
  }
  try {
    await step(context.close(), bounds.close, `${label}: context.close`);
  } catch (error) {
    if (outcome.ok) throw error;
  }
  if (!outcome.ok) throw outcome.error;
  return outcome.value;
}
