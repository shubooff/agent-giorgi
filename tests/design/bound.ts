// Explicit bounds for the design suite's page work and context closes (#195, spec 08 section 5.7).
// Playwright's test timeout already ends a test whose page stalls, but its message names no step,
// and a `page.evaluate` or `context.close` has no timeout of its own. `within` races one step
// against its own timer and names the step when the timer wins. It also says when that timer fired
// late: on macOS the monotonic clock runs on while the machine sleeps, so a run that slept
// mid-test ends, on wake, with a timeout that looks like minutes of hanging (#195 was a 487 s
// sleep, not a hang). Erasable TypeScript only, so Node and Vitest can import it.

/** The page work of one side of a board, or of one axe run: open, settle, read or analyze. */
export const PAGE_WORK_MS = 40_000;

/** Closing a browser context. Together with the page work it stays inside the 60 s test timeout. */
export const CLOSE_MS = 10_000;

/** A timer that fires this much past its delay means this process did not run meanwhile. */
export const LATE_MS = 2_000;

export class BoundExceeded extends Error {
  readonly label: string;
  readonly ms: number;
  /** How far past its delay the timer fired, in ms. */
  readonly late: number;

  constructor(label: string, ms: number, late: number) {
    super(boundMessage(label, ms, late));
    this.name = "BoundExceeded";
    this.label = label;
    this.ms = ms;
    this.late = late;
  }
}

export function boundMessage(label: string, ms: number, late: number): string {
  const base = `${label}: did not settle within ${ms} ms`;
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
): Promise<T> {
  const started = now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const bound = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new BoundExceeded(label, ms, now() - started - ms)), ms);
  });
  return Promise.race([work, bound]).finally(() => clearTimeout(timer));
}

type Closable = { close(): Promise<void> };

/** The bounds `inContext` holds its steps to; the suite uses the defaults, the unit test less. */
export type Bounds = { page: number; close: number };

/**
 * Opens a context, runs `work` in it within `bounds.page` and closes it within `bounds.close`,
 * each step named in its failure, so a stalled page or close fails the test inside its timeout
 * (`PAGE_WORK_MS` plus `CLOSE_MS` is 50 s of the 60). The context is closed whether or not the
 * work settled; when both fail, the work's failure is the one reported. A close that never settles
 * leaves the context open: the test fails, Playwright replaces the worker, and its browser goes
 * with it.
 */
export async function inContext<C extends Closable, T>(
  open: () => Promise<C>,
  label: string,
  work: (context: C) => Promise<T>,
  bounds: Bounds = { page: PAGE_WORK_MS, close: CLOSE_MS },
): Promise<T> {
  const context = await within(open(), bounds.page, `${label}: browser.newContext`);
  let outcome: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    outcome = { ok: true, value: await within(work(context), bounds.page, label) };
  } catch (error) {
    outcome = { ok: false, error };
  }
  try {
    await within(context.close(), bounds.close, `${label}: context.close`);
  } catch (error) {
    if (outcome.ok) throw error;
  }
  if (!outcome.ok) throw outcome.error;
  return outcome.value;
}
