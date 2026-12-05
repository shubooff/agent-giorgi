### 2026-12-05 — Fixes from the review of batch b-18

Branch `b18-review-fixes`, from `batch/b-18` at `1f610d4`, for the review of pull request #208 ("Review of batch b-18"). One commit per finding.

**What was done**

1. **The bounds fit the 60 s test timeout** (`8a5797c`). Opening a context has its own bound, `OPEN_MS` (5 s), so one context's three bounds add up to 55 s. `inContext` cuts each step to the time left before the test's deadline, less `MARGIN_MS` (1 s), so a test that opens two contexts (a region test with its axe run, the waiver test) still fails on a named step before Playwright's timeout. A cut step says "the time left in the test". Each design test reads its deadline from `test.info().timeout` (`deadlineOf`) and passes it to `extractBoard` and `runAxe`. The `bound.ts` comments, spec 08 §5.7 and its verification row, and the #195 log now add up.
2. **The late-timer note appears below Playwright's timeout line** (`6084f5a`). Spec 08 §5.7, the qa-pass skill and the #195 log tell a reader to look below the "Test timeout" line. The #195 log's and the batch log's "Not verified" item about the clock cites the review's measurement: `process.hrtime` on this Mac matches `CLOCK_MONOTONIC_RAW`, which counts sleep.
3. **A context that opens after its bound fired is closed** (`3db2205`) as soon as it opens, and its open's or close's failure is ignored.
4. **Spec 08 §5.7's table** (`f01d90d`) names the steps as the suite does: `<label>: browser.newContext`, `<label>: context.close`, and both extract labels in the page work's row.

The review asked for fixes to the #195 log and the batch log, so this session edited those entries, marking each correction as the review's.

**How it was verified**

- **unit test:** `tests/unit/design-bound.test.ts`, 19 tests with real timers. These tests failed before their change: `OPEN_MS + PAGE_WORK_MS + CLOSE_MS < 60_000`, `capped` and `deadlineOf`, the deadline test, and the late-opening context's close. The deadline test chains two contexts; the second never settles, and it fails named, with "the time left in the test", before the deadline less the margin. The late-opening test gave "expected +0 to be 1" before the fix.
- **unit test:** `corepack pnpm check` (lint, format, type-check, 829 unit tests in 40 files) passes on `3db2205`. `check:rules` passes.
- **browser test, with a stub that was not committed,** on the change committed as `8a5797c`: `builder.analyze()` was replaced by a never-settling promise and the test timeout set to 30 s. `corepack pnpm test:design --build --board idle@1440 --port 3531 --boards-port 4531` then failed `idle@1440 › axe` in 29.0 s with `BoundExceeded: … did not settle within 28998 ms, the time left in the test`. It failed `waivers` in 29.0 s with 27907 ms; that test extracted the board again in the new worker first. No "Test timeout" line appeared. The stub and the timeout were restored from copies; `git diff` showed neither.
- **browser test:** `corepack pnpm test:design --build --port 3531 --boards-port 4531` on `f01d90d`: 219 passed in 58.5 s (`test:design: 58.7 s`), against a flagged local production build, Chromium 1440, 820 and 390.

**Not verified**

- The order of the "Test timeout" line and the `fired … late` note after a real sleep, with the steps now cut to the deadline. The wording follows the review's simulated sleep, made before this change.
- A context that really opens late in Playwright: only the unit test's fake opener was run.
