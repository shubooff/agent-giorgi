### 2026-12-05 — Fixes from the review of batch b-16 (#198)

This session fixed the five findings from the review of batch b-16 (the comment on #198, at `92fafde`), following the orchestrating session's rulings. The work was done on `b-16-fixes` and fast-forwarded onto `batch/b-16`, one commit per finding.

#### What was done

1. **A cut anywhere before the assembly ends clears `data-boot`** (baecbca). The boot sequence keeps a `running` flag that `play()` sets and the assembly's last timer clears, and the cleanup asks that flag, not which phase the overlay shows. A cut between `boot-fade` and `assemblyMs` (the overlay `off`, the board still assembling) used to leave `data-boot="assemble"` on `<html>` for good. Spec 02 §12 says the window includes that stretch.
2. **`approve()` handles a `post` or `wait` that throws synchronously** (3a06816). Both calls are awaited inside `try`, so a throw before the promise exists and a rejection are the same outcome. Spec 03 §8.3 says so.
3. **The leak shapes of `check:routes` and their header agree** (1a6e46b). `scripts/server-name-leaks.mjs` has no JavaScript lexer, on purpose: a lexer that guessed wrong at a regular expression literal would read code as a string and hide a leak. Each shape reads the characters around the name instead.
   - Now pass as mentions: a one-element array (`required:["NAME"]`), since a bracket read must follow an expression; a member read followed by a space and a word other than `in` or `instanceof`, by a closing quote, or by a full stop and then a space or a quote.
   - Newly caught: a shorthand key with no space around it (`{NAME}`, `{NAME,`, `,NAME}`, `let{NAME}=r`) and a key in escaped quotes (`JSON.parse("{\"NAME\":…}")`).
   - Still flagged, and the header says why: a bare `NAME:` after a comma inside a string (`"a, NAME: unset"`), which is the same text as an unminified object key, and a comma-joined list without spaces (`"A,NAME,B"`).
   - Every shape the review listed as caught is tested and still fails: `globalThis.process.env.NAME`, `` `${e.NAME}` ``, `` e[`NAME`] ``, `e?.["NAME"]`, `JSON.parse('{"NAME":…}')`.
   - Spec 00 (rule 19's row and the `process.env` paragraph) is updated.
4. **`check:routes` reads `--port=<n>`** (ca7c1de). The arguments are parsed in a new pure module, `scripts/check-routes-args.mjs`. An unknown argument or a malformed port exits 2 with a message and a usage line, as `check:content` does. Spec 00's `check:routes` row and its scripts tree are updated.
5. **Strict Mode's synthetic cleanup leaves the once-per-tab key unset** (dc88b55). A cut during `play` sets the key a microtask later, and the same instance's next mount cancels it. Strict Mode's cleanup and second mount run in one synchronous pass, so its synthetic cut never sets the key; a real cut has no such mount and sets it. The attribute and `bootSeen` still change at once, so finding 1 holds for a new island that mounts in the same commit: it reads no attribute and shows the board. Spec 02 §12 says so.

#### How it was verified

Each behavioural fix has a test that was first seen failing:

| Finding | Test | What it saw before the fix |
|---|---|---|
| 1 | `boot-sequence.test.ts`, a cut at nine points from the first frame to 1 ms before the assembly ends, plus a cut after the end | the three cuts in the `off` window (as the overlay goes off, 650 ms into the assembly, 1 ms before its end) left `data-boot` set |
| 2 | `contact.test.ts`, a `post` and a `wait` that throw synchronously | both: `approve` rejected |
| 3 | `check-routes-leaks.test.ts`, four new mentions and thirteen new leak cases | the four mentions were flagged; the escaped-quote JSON key and the three shorthand keys were not caught |
| 4 | `check-routes-args.test.ts`, fifteen argument cases and a spawn of the script | the module did not exist; the old script, run with `--port=nope`, ignored it and exited 2 only for "no .next/ to check" |
| 5 | `boot-sequence.test.ts`, the double mount with the key unset until the hold ends, and a real cut after it | the key was set at the synthetic cleanup |

The test "during play clears data-boot, sets the key and marks the boot seen" now waits one microtask before reading the key, which is finding 5's contract.

These ran on the final code head (ca7c1de), in the worktree:

- **`corepack pnpm check`**: lint, format and typecheck clean; 810 unit tests pass in 39 files.
- **`corepack pnpm check:rules`** passes.
- **`corepack pnpm check:routes --build --port 3361`**, then **`check:routes --port=3361`** on that build and **`check:routes --build --port=3361`**: 11 of 11 assertions each time. That `--port=3361` reaches the server was shown by holding 3361 with a throwaway server of this session's: the check refused with `http://127.0.0.1:3361 already answers`. `check:routes --prot 3361` exited 2 with the message.
- **`corepack pnpm test:design --build --port 3361 --boards-port 4311`**: 219 passed in 58.7 s.
- **e2e**, against a local production build with `NEXT_PUBLIC_E2E=1` and `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3361`, served on 3361 through a temporary Playwright config (deleted afterwards): `boot.spec.ts` and `contact.spec.ts` 25 of 25, then the full suite 258 of 258.

#### Not verified

- Strict Mode in `next dev`: finding 5 is verified on the extracted sequence with a simulated double mount, which assumes React runs the cleanup and the second mount in one synchronous pass.
- A real unmount of the island on the page, for finding 1.
- Safari and Firefox.
