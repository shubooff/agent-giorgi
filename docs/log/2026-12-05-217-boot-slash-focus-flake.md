# 2026-12-05 — #217 · Flaky smoke test: / during the boot does not always focus the ask box

Branch `217-boot-slash-focus-flake`, cut from `batch/b-21` at `2f5dc9d`. Local servers on port 3440 (app) and 4440 (boards), so as not to clash with the sibling tasks.

## The cause

The test pressed `/` as soon as the overlay was visible. The overlay is visible from the first paint, drawn by the head script's `data-boot=""` and `boot.css`, before any island has hydrated, so the press often landed before the islands' listeners existed. Two things then happened, both found by instrumenting the page (a wrapped `document.addEventListener`, a wrapped `setAttribute` for `data-boot`, and window keydown listeners in the capture and bubble phases), against a local flagged production build with the CPU throttled 4x through `Emulation.setCPUThrottlingRate`:

1. **An app bug: the first key was taken for a replay's key.** A key pressed once React's root listeners are attached, but before the page has hydrated, makes React hydrate synchronously inside that key's dispatch. The log showed, 12 runs of 12: the key's capture phase with `data-boot=""`, then the ask box's listener added, `data-boot=play`, the overlay's skip listener added, and the same key's bubble phase with `defaultPrevented=true` and the ask box focused. The skip listener ran, but `skip` ignores any event older than the sequence's start (`event.timeStamp < startedAt`, meant for the click or key that asked for a replay), and the island had started the sequence after the key was pressed. So the key focused the box and the lines played to their own end, about 3.8 s later, inside `toBeHidden()`'s five seconds: the test passed without the skip it names ever happening.
2. **A window the island cannot reach.** A key that arrives before React's root listeners exist, or after the hydration has committed but before the islands' effects have run, reaches no listener at all: no skip and no focus, and the boot ends on its own. That is the CI failure's signature (the overlay hidden, the box never focused). Filed as #229: closing it means the head script handling input, which spec 02 §12 and D-048 do not give it.

## What was done

- **The app** (`src/components/shell/boot-sequence.ts`): the guard is `skipsFrom`, set per sequence. The first boot, which the head script started before the first paint, takes every key since the page began (`-Infinity`); a replay, by the mark or `/replay`, takes only keys from its own start, as before; so does the still list under reduced motion.
- **Unit tests** (`tests/unit/boot-sequence.test.ts`, "a key during the boot"): a key older than the island's mount skips the first boot (red before the fix), a key at a later line skips it, the key that asked for a replay does not skip it and the next one does, and a development double mount keeps the first boot's rule (red before the fix).
- **E2E** (`tests/e2e/boot.spec.ts`): a new test makes a `keydown` of `/` in an init script, before the island takes over, and dispatches it from a mutation observer the moment `data-boot` turns `play`, which is what React's synchronous hydration does with a real key. It failed before the fix (`data-boot` still `play` after the key) and passes after it. The tests that skip the boot by key or click now wait for the island's takeover (`data-boot` `play`) and then check that the skip happened at once (`data-boot` is `assemble` right after the press or click, the key set right after Shift), instead of passing on the sequence's own end. That covers the issue's test, "any key skips it", "a click skips it", the assembly timing test, "once per tab", and the two replay tests (whose 4 s poll for the end would not have outlasted a natural end of about 4.5 s).
- **Spec 02 §12**, "Skippable": the first boot takes any key since the page began, including one that made React hydrate inside its dispatch; a key that reaches no listener is lost (#229).
- **Filed**: #229 (the pre-hydration window, Backlog) and #231 (a flaky timeline test found by the full run, Todo).

## How it was verified

All against a local production build made with `NEXT_PUBLIC_E2E=1`, served by `next start` on port 3440, Chromium through Playwright, on this machine.

- **Reproduced**, with the issue's flow (press `/` once the overlay is visible) and a probe recording `data-boot` before and after the press and whether the ask box was focused, 20 runs per rate:
  - before the fix: unthrottled 20 of 20 skipped (the islands were there, about 60 ms after navigation, before `goto` resolved); throttled 4x and 6x, 40 of 40 did **not** skip (`data-boot` still `play` after the press) though the box was focused;
  - after the fix: 4x and 6x, 40 of 40 skipped and focused.
  - With a delay of 0 to 8 ms after the overlay showed, at 4x, the key reached no listener in 1 of 10 runs before the fix (at 5 ms) and in 7 of 64 after it: #229's window, which the fix does not close.
- **The new test flow** (wait for `play`, press `/`), throttled 4x and 6x: 80 of 80 skipped at once and focused the box.
- `tests/e2e/boot.spec.ts` with `--repeat-each 10`, unthrottled, 4 workers: 160 of 160 passed.
- `corepack pnpm check`: lint, format check, typecheck, 1,277 unit tests in 61 files. `corepack pnpm check:rules`: pass.
- The whole e2e suite (a copy of `playwright.config.ts` on port 3440, no retries, `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3440` for the MCP tab's install command): 266 passed, 1 failed, the timeline test of #231. That test fails without this change too: 7 of 30 runs on `2f5dc9d`.
- `corepack pnpm test:design --build --port 3440 --boards-port 4440`: 219 passed in 60.1 s.

## Not verified

- CI's runner: whether the issue's test is now steady there is known only after this branch's runs. Safari and Firefox did not run.
- A real slow device or network; CPU throttling stood in for both.
