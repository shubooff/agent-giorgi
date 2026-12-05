### 2026-12-05 — Fixes from the reviews of batch b-19: source scanner

Branch `b19-review-fixes-scanner`, from `batch/b-19` at `9bb4a34`, for the security and correctness reviews of pull request #209. Scope: the source scanner (`scripts/source-scan.mjs`) and the rules script (`scripts/check-rules.mjs`) only; `src/` was not touched, except planted fixture files under `tests/fixtures/rules/`. One commit per finding.

**What was done**

1. **Security M5** (`6eb9d63`). The R2 walk reads `import.meta.glob`. Literal patterns, or an array of them, are expanded under the project root and walked. A negation is not applied, so the walk follows a superset. A pattern it cannot read is refused. Every load it cannot read is also refused: a `require` not called by name, `module.require`, `createRequire`, `eval`, `Function` and `new Function`. A `/` after a property word (`x.of / 2`), after a postfix `++`/`--` or after a name called `of` is division. The build is checked as well: `scripts/agent-route-build.mjs` reads the built `POST /api/agent` route's chunks, their source maps and its traced files. It fails on the sender, the contact route or the `resend` package, and on a chunk without a map or maps without the route. `pnpm check:routes` runs it, no new script name.
2. **Correctness 7** (`2fe9bff`). `.tsx` and `.jsx` are lexed with a JSX mode, so `</`, an apostrophe, `/*`, `//` and `https://` in JSX text are text. A misread is reported, not passed: the scanner returns the problems it met (an unclosed string, template, comment, regular expression or JSX element; a stray `}`; braces open at the end), and rule 18 reports each, because module scope is then unknown. `importsOf` is checked by a backstop, a plain regular expression over the comment-stripped text. An import only the backstop finds fails the R2 walk and is reported under rule 4.
3. **Security L1** (`7a8e3ea`). Rule 4's first half reads imports through the scanner. Rule 5 adds four checks under `src/`. No literal may hold an absolute URL, except the SVG namespace. `fetch(` and `new Request(` may not take a value that is not a literal or a same-origin template. No load the scanner cannot read is allowed. The sender's module may not be imported, nor `dispatchContact` named, outside the sender and the contact route. Rule 10 now covers `.js` and `.mjs`, from tokens: `process`, `globalThis` and `global` only as `<name>.<member>`, `typeof` or `declare global`. The scanner reads `eval` as the global only, because the run state has a field called `eval`.

4. **The merge of #219** (`4cdea6e`, then `641661f`). `origin/batch/b-19` moved while this branch was open, and was merged in. The conflict was spec 04 §11, where #219 changed R1's row and this branch changed R2's; both rows were kept. #219 brought two absolute URL literals into `src/`, both on purpose:
   - the provider's pinned base URL (`src/lib/agent/provider.ts`, D-065);
   - the loopback origins `src/lib/agent/request-guard.ts` compares.

   Rule 5's allow-list is now keyed by file and exact value, each entry with its reason.

Spec 04 §11 (R2's status) and §12, spec 00 §2's `check:routes` row, §4.1 and the rows of rules 4, 5, 10 and 18, and `AGENTS.md`'s `check:routes` line say the same.

**How it was verified**

- **unit test:** `tests/unit/agent-module-graph.test.ts`, 44 tests; `tests/unit/agent-route-build.test.ts`, 12 tests; `tests/unit/rules.test.ts` over every fixture folder. Each planted case was run against the code it replaces, and each failed:
  - the M5 plants failed with the original scanner (16 of the 37 graph tests then);
  - the JSX plants, the backstop plant, `label.tsx` and `shifted.mjs` failed with the M5 commit's scanner;
  - the L1 fixture plants failed with the Correctness 7 commit's rules script;
  - the `eval` field control failed with the Correctness 7 commit's scanner.
- **unit test:** `corepack pnpm check` (lint, format, type-check, 1023 unit tests) passes on `7a8e3ea`. `corepack pnpm check:rules` passes on the real tree, with no new report in `src/`.
- **unit test, on the merged tree:**
  - before `641661f`, `check:rules` reported the two URLs #219 brought;
  - on `641661f`, `corepack pnpm check` (1089 unit tests) and `check:rules` pass.
- **build, on the merged tree:** `corepack pnpm build`, then `check:routes --port 3157`, passes (6 chunks, 719 map sources, no failure).
- **build:** `corepack pnpm build`, then `corepack pnpm check:routes --port 3157`, passes: 6 chunks, 716 map sources, no failure. A scratch copy of the tree, outside the repository, was built with `next build` after its `src/app/api/agent/route.ts` imported a planted `src/lib/agent/dispatch.ts`. `agentRouteBuild` then failed it: "bundles the sender (../../../src/lib/agent/dispatch.ts)".
- **script run:** the review's probes, re-run:
  - `scan-probe`: every case reads the load or refuses it. Postincrement, `x.of`, a name called `of`, glob, the unicode escape, the require alias, `module.require`, `createRequire`, `eval` and `Function` are read or refused by the lexer. Its three JSX cases are read in JSX mode. "Block then regex-like division" is found by the backstop.
  - The `r2-content`, `r2-division` and `r2-glob` trees: each walk reaches `dispatch.ts` and `resend`.
  - `check-rules --root` over the probe tree: R5 reports each of `r5-fetch-global`, `r5-fetch-var`, `r5-request`, `r5-require-alias`, `r5-mod-require`, `r5-dispatch-alias`, `r5-of` and `r5-template`. R10 reports `env1` to `env4`. R4 reports `helper.ts` and `shared-label.tsx`.

**Not verified**

- The scanner is still hand-written, and still tested on this repository and the planted cases only. A brace after a block (`if (a) { } / 2 …`) is still read as a possible regular expression. The backstop finds an import hidden that way, but not other code hidden that way.
- `check:routes` does not run in this branch's CI: `batch/b-19` does not yet contain #210, which adds it to the `browser` job. It ran locally only.
- The build check was measured on Next.js 16.4.6 with Turbopack, and depends on its output shape: the route's `R.c(…)` chunk names, `route.js.nft.json` and chunk source maps. A different shape fails it loudly, because no map listing the route is a failure.
