# 00 — Toolchain, layout and rules

This spec fixes the tools, the scripts, the folders, the never-broken rules and what enforces each rule, and how code is named and commented. It serves **B-2**, which ports the scaffold, the tooling, the scripts and the hooks from `archive/batch-m1` to `main` (D-033), and every other task, because every other task is written against it. Section 4 is its centre: each rule, and the check that fails when the rule is broken.

Relies on: **D-001** and **D-028** (one event union, a pure reducer, derived state), **D-009** (no `proxy.ts`), **D-010** as amended by **D-027** (choreography in CSS or the Web Animations API), **D-016** (samples fail the release gate), **D-019** and **D-030** (checks that can fail), **D-023** (CI is the gate), **D-027** (no graph, server-rendered page), **D-029** (six tools), **D-032** (named fixture states), **D-033** (port from archive tags), **D-035** as amended by **D-048** and **D-050** (the generated version module).

Read this before writing any code.

## 1. Toolchain

All of these are settled. A session does not choose a different tool; it adds one only if a task says to. B-2 brings each of them over from `archive/batch-m1` as it was there.

| Concern | Choice | Notes |
|---|---|---|
| Package manager | **pnpm through Corepack**, with `packageManager` pinned in `package.json` | Always call `corepack pnpm` on this machine: the Homebrew `pnpm` is a different major. One package, not a monorepo. |
| Node | **24** | `.nvmrc` holds `24`. `engines.node` is `>=24`. |
| Language | **TypeScript, strict, zero `any`** | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`. Explicit return types on exported functions. |
| Framework | **Next.js 16.4**, App Router, React Compiler on | Version-exact docs ship in `node_modules/next/dist/docs/` once installed. |
| Styling | **Tailwind CSS 4** plus a token layer | Tokens are generated from the pinned v18 design system (spec 07, spec 08). |
| Lint | **oxlint** | `pnpm lint`. Configuration in `.oxlintrc.json`. |
| Format | **oxfmt** | `pnpm format` writes, `pnpm format:check` verifies. |
| Unit tests | **Vitest** | `tests/unit/`. |
| Browser tests | **Playwright** | `tests/e2e/`, Chromium only. |
| Git hooks | **lefthook** | `lefthook.yml`, two stages. **pre-commit** (the commit level, 20 s): `format` and `lint` on **staged files only**, plus `design:source --check` and `design:tokens --check`, which are project-wide but cost a few hashes and one regeneration into memory. **pre-push** (about one minute): `pnpm typecheck` and `pnpm check:secrets`. The type-check is in pre-push because `tsc` has no staged-file mode: a project-wide `tsc --noEmit` is the only honest answer, and it is too slow for every commit. Every job calls `corepack pnpm`, not a bare `pnpm`. The hooks are installed by `package.json`'s `prepare` script; spec 10 §2 has the rules for installing them. |
| Secret scan | **gitleaks**, pinned by checksum | `pnpm check:secrets`. In the pre-push hook and in CI's `static` job, where it runs over the full history. |
| Browser driving | **agent-browser**, a pinned dev dependency | Always `pnpm exec agent-browser`; the global one is older. |

## 2. Scripts

These eighteen are the whole set, the same eighteen as before the restart. CI, the hooks and the other specs call them by name, no other script is assumed anywhere, and the names do not change. **None of them was graph-only**, so none is retired: `test:design`, `design:source` and `design:tokens` work on the v18 boards instead of the graph boards, and `check:routes` checks the new state route.

| Script | What it does |
|---|---|
| `dev` | writes `src/lib/version.ts` offline (D-048), then `next dev` on `127.0.0.1:3000`, loopback only (D-065; the preview pane starts this) |
| `build` | writes `src/lib/version.ts` from the latest release tag (D-035 as amended by D-048, `scripts/write-version.mjs`), then `next build` |
| `start` | `next start` |
| `lint` | `oxlint` over `src`, `agent.config.ts`, `tests` |
| `format` | `oxfmt` write |
| `format:check` | `oxfmt` check, no writes |
| `typecheck` | writes `src/lib/version.ts` offline (D-048), then `tsc --noEmit` |
| `test` | writes `src/lib/version.ts` offline (D-048), then `vitest run` (unit tests, including the rule-fixture test of section 4 and the trace validation) |
| `test:e2e` | `build` with `NEXT_PUBLIC_E2E=1`, and `NEXT_PUBLIC_SITE_ORIGIN` set to the test server's origin (`http://127.0.0.1:3100`) unless the environment names one, so the MCP tab prints its install command (D-052); then `playwright test`. It builds rather than assuming a build, because the test-only routes (`/?state=…`, `/e2e/states`; ARCHITECTURE §8) exist only in a build made with the flag, and nothing else sets it: CI's build step takes no environment, and Playwright's `webServer` env reaches only the server process, after the flag has been inlined. |
| `test:design` | the design suite (spec 08, D-058): checks 5.1 and 5.4 of every active board against a flagged local production build. `--board <id>` runs one board (`answer@1440`; several separated by commas), `--region <name>` one region; `--port`, `--boards-port`, `--build` and `--pixels` (which refuses: not built) as spec 08 §8 gives them |
| `check` | `lint` + `format:check` + `typecheck` + `test`, in that order |
| `check:rules` | the rules script of section 4, over `src/`, `agent.config.ts`, `content/`, `docs/log/` |
| `check:routes` | rule 19's build half: `scripts/check-no-test-routes.mjs` over a build made **without** `NEXT_PUBLIC_E2E`, which also reads the built `POST /api/agent` route's chunks, source maps and traced files, and the MCP server's `/api/mcp` the same way (W-1, D-069), and fails if the sender, the contact route or `resend` is among them (spec 04 §11, R2; `scripts/agent-route-build.mjs`). `--build` makes that build first, the version module included; without it the existing `.next` is used. `--port <n>` or `--port=<n>` moves the server it starts (default 3150); an unknown argument or a malformed port exits 2 |
| `check:content` | validates `content/`, `agent.config.ts` and `traces/` against the schemas, and fails on any `sample: true` item (D-016). Release only (W-8), never per push |
| `check:secrets` | gitleaks, pinned by checksum. Pre-push, and in CI's `static` job over the full history (rule 23) |
| `design:source` | `--record` pins the approved v18 design system and boards into `design/`; `--check` fails when `design/` differs from what the manifest records (spec 08) |
| `design:tokens` | regenerates the token files from the pinned design source, and fails when the generated output differs from what is committed (spec 08) |
| `trace:record` | records one featured query into `traces/` against the local live endpoint (spec 04, D-005) |

`check` is what a session runs before opening a pull request. `check:rules` and `check:secrets` are part of the fast part of the pull request level but not of `check`: neither needs an install step, so both run separately when only documents changed.

**The version module.** `src/lib/version.ts` is generated and git-ignored. It holds the latest **release** tag reachable from the built commit, `git describe --tags --abbrev=0 --match 'v[0-9]*'` checked against `v<n>[.<n>[.<n>]][-…]` and at most 64 characters (`src/lib/release-tag.mjs`, the one rule the script and `ReleaseTagSchema` share, D-050), asked again past any nearer `v…` tag that fails that check, so a malformed tag never hides an older release (D-050), or `null`, which the page reads as `untagged`: the repository's `archive/*` tags and the owner's `milestone/<letter>` tags are not releases (D-048). `build` writes it, and when the clone is shallow and finds none, as Vercel's is, it asks `origin` for its release tags (`git ls-remote`) and fetches the history and the tags once only if there is one; a remote it cannot reach, or a failed fetch, reads `untagged` and never fails the build (D-050); `dev`, `typecheck` and `test` write it with `--offline`, which never touches the network. So a fresh clone, and a worktree installed with `--ignore-scripts`, need no other step; `prepare` only installs the hooks (D-048 moved the write out of it, because `--ignore-scripts` skips it). The script's name is the one new file this spec adds to `scripts/`; it is not a nineteenth package script. `src/lib/release.ts` parses the module with Zod and is the one place the page reads it. The module also holds the **build facts** the Colophon and the MCP tab print (D-052): the installed major version of each package in `src/lib/stack-packages.mjs` (`next`, `ai`, `mcp-handler`, `zod`, `zustand`), read from `node_modules/<name>/package.json` and `null` for one not installed, and whether `src/app/api/mcp/route.ts` exists in the tree, so a row cannot drift from what was built. A missing or extra package, or a major that is not a whole number, fails the parse.

## 3. Folder layout

As `docs/ARCHITECTURE.md` §15 states it, with the files this spec adds. Where the two differ, ARCHITECTURE wins and this section is corrected.

```text
agent.config.ts            identity, model and limits, tools, context cards, gate lists, chips, switches
content/                   about, skills, projects, roles, lab (validated)
traces/                    recorded runs, one file per featured query
design/                    pinned v18 design system and boards, board manifest
docs/                      ARCHITECTURE, HARNESS, DECISIONS, STATUS, ROADMAP, specs/, log/, design/concepts/
scripts/
  check-rules.mjs          the rules script (section 4)
  check-content.mjs        content, config and trace validation
  check-no-test-routes.mjs check:routes (rule 19)
  server-name-leaks.mjs    what check:routes counts as a server variable leak (#194)
  check-routes-args.mjs    check:routes' arguments
  agent-route-build.mjs    what check:routes reads in the built agent and MCP routes (R2, D-069)
  check-secrets.mjs        gitleaks, pinned by checksum
  design-source.mjs        design:source
  design-tokens.mjs        design:tokens
  design-suite.mjs         test:design
  record-trace.mjs         trace:record
  write-version.mjs        src/lib/version.ts (D-035, D-048, D-052)
src/
  env.ts                   the only reader of process.env
  app/
    page.tsx               the board, server-rendered
    tokens.css             generated from the pinned design system
    resume/page.tsx        plain résumé
    llms.txt/route.ts
    opengraph-image.tsx
    api/agent/route.ts     live run (gate, streamText, adapter)
    api/contact/route.ts   contact dispatch
    api/mcp/route.ts       MCP server
    api/markdown/route.ts  Markdown view
    e2e/states/page.tsx    every component state (test builds only)
  lib/
    schema/                Zod: config, content, AgentEvent, answer cards, requests
    content/               registry over agent.config.ts and content/
    agent/                 tools, gate, live adapter, evaluator, dispatch, prompt
    run/                   reducer, store, selectors, lanes()
    replay/                player, pacer, fixture states
    motion/                tokens (generated)
    version.ts             generated, git-ignored (D-035, D-048, D-052)
    release.ts             reads version.ts through Zod: the tag, its release link and the build facts (D-048, D-052)
    stack-packages.mjs     the packages whose major the version module records, shared with write-version.mjs (D-052)
    release-tag.mjs        what a release tag is, shared by release.ts and write-version.mjs (D-050)
    boot.ts                the boot's lines, timing and inline head script (spec 02 §12)
  components/
    board/                 context cards, gate, agent loop, timeline, tool cards, wires
    ask/                   ask box, chips, slash commands
    drawer/                tabs, answer cards, trace, MCP, colophon
    shell/                 top bar, boot overlay, REPLAY badge, JSON-LD
tests/
  unit/                    reducer, lanes, gate, evaluator, schemas, adapter, rules
  unit/contract/           the event, trace and answer-card contract suites (spec 09)
  e2e/                     states, replay, approval, keyboard, reduced motion
  e2e/abuse/               the abuse suites (spec 06, spec 09)
  design/                  boards and interactions (spec 08)
  fixtures/                hand-written traces for development and tests; never shipped
  fixtures/rules/<slug>/   deliberately failing files that prove each check works
qa/                        git-ignored. Milestone-pass artefacts: screenshots, traces,
                           axe output. The report itself is summarised in docs/log/
```

## 4. Rules, and what enforces them

Rules 1 to 11 are the never-broken rules of `AGENTS.md`, with their numbers and their wording. Rules 12 and up are the more specific ones the other specs need. Rule 24 is new with the restart.

### 4.1 Mechanisms and levels

`Enforced by` is one or more of:

- **lint** — oxlint, configured in `.oxlintrc.json`.
- **script** — `scripts/check-rules.mjs`, run as `pnpm check:rules`. Where a check needs the syntax tree it parses with `oxc-parser`; it uses regular expressions only on file names and on the text of string literals, comments, CSS and Markdown, matched with comments removed so that a header documenting a rule does not report itself. Until `oxc-parser` is a dependency, the checks that need code structure (rules 1, 4, 5, 10 and 18) read it through `scripts/source-scan.mjs`, a lexer that blanks comments, string and template text, JSX text and regular-expression bodies, keeps offsets, and reads every import form, `import.meta.glob` included; its module graph is the one the R2 test of spec 04 walks (S-2, #116). It is not a parser, so it says when it is unsure rather than guessing quietly (review of batch b-19): a load it cannot read is returned as one (an aliased `require`, `module.require`, `createRequire`, `eval`, `Function`, a non-literal specifier or glob), a file it cannot read to the end (an unclosed string, template, comment, regular expression or JSX element, an unbalanced brace) is returned with the problem, and every import it reads is compared with a plain regular expression over the comment-stripped text, an import only the expression finds being reported as the lexer's misread.
- **types** — `pnpm typecheck` fails.
- **build** — `pnpm build` fails, or `pnpm check:routes` over a build fails.
- **test** — a named unit or browser test fails.
- **review** — the batch review checks it (spec 10 §5). There is no automated check; the table says so rather than pretend.

`Level` says where the check runs, in the names spec 09 uses:

- **commit** — the lefthook `pre-commit` stage, on staged files.
- **push** — the lefthook `pre-push` stage.
- **PR** — CI on every push to a pull request: the `static` job (lint, format, type-check, secrets, rules), the `test` job (unit tests) and the `browser` job (build and browser tests). Spec 10 §4 says exactly what each job runs.
- **batch** — the one review of a batch pull request into `main` (spec 10 §5).
- **milestone** — the deep pass (spec 09).
- **release** — `pnpm check:content` before launch (W-8).

Each scripted or linted rule names a **fixture**: a deliberately wrong file under `tests/fixtures/rules/<slug>/` with an `expect.json` listing the file and rule number it must be reported for. `tests/unit/rules.test.ts` runs `check-rules.mjs --root <folder>` and oxlint over every fixture folder and fails unless each expected report appears and nothing else does, and unless every report carries the folder's own rule number, so a fixture that also trips another rule cannot stand in for the one it is named for. It also fails when a rule the script enforces has **no** fixture folder, reading that list from the script's own success line; the only exemptions are the checks that read the repository rather than `--root` (rule 9's `package.json`, rule 10's tracked `.env*` files and `.env.example`). `tests/fixtures/rules/allowed/` is the control and must stay clean. This is how we know a check still reports and is not quietly passing everything.

### 4.2 The table

| # | Rule | Enforced by | Level | Mechanism, and the fixture that proves it |
|---|---|---|---|---|
| 1 | **Zero `any`.** Every boundary is Zod-validated: config, content, tool input and output, trace events, answer cards, request bodies. | lint, script, types | commit, PR | lint: `typescript/no-explicit-any` as an error; `@ts-ignore` and a bare `@ts-expect-error` are errors too. script: `as any`, `as unknown as`, `<any>` and `satisfies any` in `src/`; a route handler that reads its request body (`.json()`, `.text()`, `.formData()` and the like) parses it with `<Name>Schema.parse(` or `.safeParse(` of a schema exported from `src/lib/schema/`. Guards that read no body may come before it — the live switch and the deployed guard of spec 04 §2, `checkBotId()` of spec 04 §8 — which is why the check is no longer the **first statement** (S-2). That the parsed value is then the only thing used is a **review** item: following a value through assignments and helpers needs a data-flow analysis the script does not have. Fixture `01-no-any/`. |
| 2 | **Run state changes only through the reducer, from `AgentEvent`s. Streaming text never enters it. UI state (drawer, tab, input) is separate and never shows telemetry.** | script, test, review | PR, batch | script: `.setState(` appears only in `src/lib/run/store.ts` and in the UI store's own file (spec 02 names it); the run store exports one mutator, `apply(event: AgentEvent)`; `reduce` is imported only inside `src/lib/run/`; the UI store's file imports nothing from `src/lib/run/` and no event schema. test: `tests/unit/reducer.test.ts` asserts `reduce(s, textDelta) === s` and `reduce(s, block) === s` by reference. review: that no component renders a UI-store value as a number, label or state of the run. Fixture `02-store-setter/`. |
| 3 | **Nothing on screen is invented. Every number, label and state shown as telemetry comes from a field of an event; timings shown are measured run time, never animation time. How fast a run plays is presentation: it may be slowed, held and eased, never reordered, and never shown past an event not yet released (D-053). A replay says `REPLAY`.** | review, test, script | PR, batch | **review first**, and it carries most of the weight: that each selector in `src/lib/run/selectors.ts` and `lanes()` reads a field of an event rather than computing a plausible value. A counter, a `Date.now()` difference, a timer that ticks a check or a committed list of durations is the failure this rule exists for, and no parser sees it. test: `tests/unit/lanes.test.ts` asserts the timeline's numbers come from the recorded `atMs` and `durationMs`, and that the same events give the same numbers whatever the pacer does; `tests/e2e/reduced-motion.spec.ts` asserts a run under reduced motion ends with the same timings on screen. script: under `src/components/`, a template literal or JSX text node may not contain a digit followed by `ms`, `s`, `tokens`, `calls` or `%`, which catches only the literal case. Fixture `03-invented-telemetry/`. |
| 4 | **Replay and live emit the same `AgentEvent` union. No component other than the REPLAY badge knows which one is running, and the badge is visible at every width.** | script, types, test | PR | script: `ai`, `@ai-sdk/anthropic` and `@ai-sdk/react` are imported only by `src/lib/agent/` and `src/app/api/agent/route.ts`, and by no file a `'use client'` file reaches through a value import (a file in `src/lib/agent/` included, the old runtime review's plant, finding L1; `import type` is erased and not followed, `import { type X }` is kept under `verbatimModuleSyntax` and is); the selector that returns the run's `mode` is imported only by `src/components/shell/ReplayBadge.tsx`; both halves read imports through the source scanner, every form it reads, and an import its backstop found and it missed is reported here (the first half was a comment-stripping regular expression that dropped a line after `//` in JSX text; review of batch b-19, findings L1 and correctness 7). types: one `AgentEvent` type, `z.infer` of one schema (rule 12). test: `tests/e2e/replay-badge.spec.ts` plays a replay at 1440, 820 and 390 px and asserts the badge is visible and reads `REPLAY` at each. Fixture `04-ai-sdk-import/`. |
| 5 | **Write actions go through `dispatchContact()` only.** The recipient is server configuration. Approval is user experience; the server enforces the limits, and `POST /api/contact` is the only path that sends, on the replay path and the live path alike (D-018, D-029). | script | PR | script: `resend` is imported, in any form the source scanner reads, only by `src/lib/agent/dispatch.ts`; the sender's module is imported (other than `import type`) and `dispatchContact` named only by `src/app/api/contact/route.ts`, so a namespace import or an alias is reported as the import it is; no string or template literal anywhere under `src/` holds an absolute URL (`http`, `https`, `ws`, `wss` or scheme-relative), except the script's short list, by file and exact value, each with its reason (the SVG namespace; the model provider's pinned base URL, D-065; the loopback origins the live request guard compares; JSON-LD's vocabulary `https://schema.org`, a name no one fetches, D-070) (the archived exemption of `src/lib/agent/` let the review's plant through, finding L1; the sender reaches its provider through the client); `fetch(` and `new Request(` take a literal or a template of a path on this origin, never a value, and the global `fetch` is passed as a value only by `src/lib/contact/endpoint.ts`, whose test stubs it; no load the scanner cannot read, because whether it loads `resend` cannot be known (review of batch b-19, finding L1: `globalThis.fetch`, `fetch(CONST)`, `fetch(new Request(…))`, an aliased `require`, `module.require` and an aliased `dispatchContact` passed); the recipient is read from `env.ts` and never from a request body or a tool input — a `to`, `recipient` or `email` property assigned from a parsed input inside `dispatch.ts` fails. `draft_contact` only drafts; that it returns without sending is a unit test in spec 04. Fixture `05-direct-send/`. |
| 6 | **The agent speaks about Giorgi in the third person, only from `content/`.** | test, review | PR, milestone | test: `tests/unit/system-prompt.test.ts` asserts the prompt contains each required clause of spec 04 and is the only prompt string in the repository. review: the red-team part of the runtime batch's `/security-review` (S-7) and the abuse pass (Y-3). |
| 7 | **Colour comes from tokens.** Signal colours mark live states only. No gradients, no glow blurs. | script, review | PR, batch | script: under `src/components/`, `src/app/` and `src/lib/`, no `#rgb`/`#rrggbb` literal and no `rgb(`, `hsl(`, `hwb(`, `lab(`, `lch(`, `oklab(`, `oklch(` in a string, template literal, CSS file or `style` attribute; no `gradient(`; no `blur(` and no `drop-shadow(`; no `box-shadow` whose blur or spread is over 2px, read positionally so that `0 0 24px …`, the usual spelling of a glow, is caught. A `#` value in an `href`, `xlinkHref` or `hash` is a fragment and is skipped; `element.blur()`, a member call, is not a CSS filter and is skipped. **One carve-out, and it is the whole list:** `src/app/tokens.css`, the generated file, is exempt from the colour-literal and shadow-radius checks, because `pnpm design:tokens --check` proves it equals the pinned tokens. The dot-grid and backdrop-blur carve-outs of the graph design are gone: v18 has no dock, and if the pinned design keeps a dot grid it is drawn without a gradient. review: that a signal colour appears only on a live state (`data-s`), never as decoration. Fixtures `07-raw-colour/` (one clause each) and `07-glow/`, with the carve-out in `allowed/`. |
| 8 | **Durations and easings come from the motion tokens.** Choreography uses CSS or the Web Animations API so tests can read it. Reduced motion is honoured everywhere. | script, test | PR | script: outside `src/lib/motion/` and the generated token CSS, no duration or easing literal in a `transition`, `animation`, `animation-duration` or `transition-duration` declaration or in a CSS custom property (a transition could read it through `var()`), no Tailwind `duration-<n>`, `delay-<n>` or `ease-[…]` in a class name or a stylesheet's `@apply`, and no numeric `duration`, `delay` or `easing` in an `animate(` or `.animate(` options object; no `<animateMotion`, `<animate` or `<set` element in TSX (D-010); no `requestAnimationFrame` under `src/components/` (the prototype moved tickets with it; ARCHITECTURE §11). test: `tests/e2e/motion.spec.ts` reads `document.getAnimations()` and compares each animation's `duration` and `easing` with the generated tokens, then repeats the run under `prefers-reduced-motion: reduce` and asserts no animation and the same end state. Fixture `08-raw-duration/`. |
| 9 | **The page renders on the server from the config and the content; `/` prerenders and is complete without JavaScript. Client code only runs and animates the run. No graph, canvas or chart library.** | script, build, test | PR | script: `package.json` may not depend on a graph, canvas or chart library — `@xyflow/react`, `reactflow`, `d3`, `d3-*`, `cytoscape`, `elkjs`, `dagre`, `three`, `@react-three/*`, `pixi.js`, `konva`, `react-konva`, `fabric`, `chart.js`, `react-chartjs-2`, `recharts`, `echarts`, `@visx/*`, `victory`, `@nivo/*`, `plotly.js`, `vega`, `vega-lite`; no `<canvas` element in TSX and no `getContext(` under `src/`; `'use client'` appears only in the island files spec 02 lists, and the script holds the same list. build: `/` must prerender; a dynamic `/` fails the build. test: `tests/e2e/no-js.spec.ts` loads `/` with JavaScript disabled and asserts every region of ARCHITECTURE §5 is present with its idle text. Fixture `09-canvas/` for the `<canvas` and `getContext(` clauses (B-2), and `09-client-island/` with the island list (U-2). |
| 10 | **`process.env` is read only in `src/env.ts`.** Never commit secrets. Never read `.env*` files other than `.env.example`. | script | PR | script: in every code file under `src/`, `.js` and `.mjs` included, `process.env` outside `src/env.ts` fails; `env.ts` reads each variable as `process.env.NAME`; read through the source scanner, `process`, `globalThis` and `global` appear only as `<name>.<member>` (or after `typeof`, or as `declare global`), so a computed key (`process[…]`), `globalThis.process` and any use as a value (an alias, a destructuring, `[process]`, `Reflect.get(globalThis, …)`) fail, and nothing imports `process` or `node:process` (review of batch b-19, finding L1; `eval` and `Function` are rule 5's unreadable loads); every variable `env.ts` reads has a row in `.env.example`; no tracked file other than `.env.example` is named `.env*`. Configuration files, `scripts/` and `tests/` may read the environment. Fixture `10-process-env/`. |
| 11 | **Honesty about verification.** Never say something works unless it was run; say what it ran against. Never claim a measured result from reading code. | script, review | PR, batch | script: every file in `docs/log/` except its README contains `How it was verified` and at least one of `unit test`, `browser test`, `deployed preview`, `by hand in the browser`, `read only`, `not verified`. review: that the method named is the method used — the one rule nothing can check. Fixture `11-log-verification/`. |
| 12 | **One schema source.** Every shared type is `z.infer` of a schema in `src/lib/schema/`. No `interface` or `type` restates a schema's shape. | script, types | PR | script: in `src/`, a declared `interface X` or `type X = {` fails when `XSchema` is exported from `src/lib/schema/`; component prop types are exempt when they are not a schema name. Fixture `12-duplicate-type/`. |
| 13 | **Boundary schemas are strict.** Every `z.object(` inside a config, content, tool-input, request-body, event or answer-card schema is `z.strictObject(` (or followed by `.strict()`), and none uses `z.any()`, `.passthrough()` or `.catchall()`. `z.unknown()` is forbidden with **one** carve-out the script knows by name: `tool-call.input`, which must keep whatever the model sent, including a malformed value, and is re-parsed by the tool's own input schema before use (spec 01). | script | PR | script: walks `src/lib/schema/` and the tool definitions, following schema names and imports one level; a schema built from a variable object is reported as a **review** item instead. Fixture `13-loose-object/`. |
| 14 | **Every answer card records where it came from.** A card carries the content ids its data came from, and a `tool-result` carries the ids it returned, so the evaluator's grounding check is a set comparison and not a guess (D-003, D-004, D-029). | types, test | PR | types: `sourceIds: readonly string[]` is required on the answer-card base schema and on `tool-result`, so a card without it does not compile. test: `tests/unit/evaluator.test.ts` has a case where a card cites an id no tool returned and the grounding check fails. |
| 15 | **The URI strings shown on screen (`agent://giorgi-shubitidze`, `eval://engineering-standards`, tool names) live only in the config and the registry.** | script | PR | script: an `agent://` or `eval://` literal anywhere under `src/` other than `src/lib/content/registry.ts` fails; under `src/components/` and `src/app/`, a string literal or JSX text equal to one of the six tool names fails, because those files read the name from the registry. `agent.config.ts`, `src/lib/schema/` (the `ToolName` enum) and `src/lib/agent/` may hold tool names. `/e2e/states` has no carve-out: it reads from the registry like every other page. Fixture `15-uri-literal/`, with the registry's own literals in `allowed/`. |
| 16 | **No `loading.tsx` and no `proxy.ts`** (D-009). Suspense boundaries are explicit in the component that needs one. | script | PR | script: a file named `loading.tsx` under `src/app/`, or a `proxy.ts` at the root, fails. Fixture `16-loading-file/`. |
| 17 | **`dangerouslySetInnerHTML` appears only in `src/components/shell/JsonLd.tsx`.** | script | PR | script: in every code file under `src/` but that one, read through the source scanner so that a comment naming it is not a use, the attribute fails in each form the text shows: the word in code (the JSX attribute, a key or shorthand of a props object spread onto an element or passed to `createElement`, a member read), a string or template literal holding it (a quoted or computed key), and its value's key `__html`, as a word or a literal, which React reads from this attribute alone, so a name built from pieces is still reported when its value is written out. Not caught: both names built from pieces, a package's component that renders raw HTML itself, and the DOM's own sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`), which the rule does not name. The boot's head script (spec 02 §12) is the `<script>` element's string child, which React writes unescaped, not this attribute (#233). Fixture `17-inner-html/`, with the allowed file and a string child in `allowed/`. |
| 18 | **No per-request data at module scope.** Vercel serves concurrent requests from one process. | script, review | PR, batch | script: at module scope in `src/lib/` and in every route handler file, a `let` or `var` fails, at any indentation, and so does a `const` that starts as an empty mutable collection — `new Map()`, `new Set()`, `new WeakMap()`, `new WeakSet()`, `new Array()`, `[]` or `{}` — unless its type is read-only (`readonly T[]`, `ReadonlySet<…>`, `Readonly<…>`), the shape of a shared empty sentinel. The archived check saw `let` alone and the review's `PLANTED_CACHE = new Map<string, number>()` passed it (finding L1). One file is exempt, `src/lib/replay/player.ts`, whose play count is the browser page's (D-043), and only while no route handler reaches it, which the script checks with the module graph; Y-1's shared limiter is the second, and narrower: in `src/lib/agent/limits.ts` the one module-level `let` named `current` passes, the server's limiter built on first use from an environment that does not change while a process lives (spec 06 §5, D-076); any other `let` or mutable collection in that file still fails. A file the source scanner cannot read to the end fails too, because its module scope is then unknown (review of batch b-19, correctness 7: a misread shifted the brace depth and hid a `let`). review: a collection built full and changed later, and an object literal changed later, which the script does not catch. Fixture `18-module-state/`. |
| 19 | **The test-only state route (`/?state=`) and `/e2e/states` never reach a build without `NEXT_PUBLIC_E2E=1`.** | script, build | PR | script: `NEXT_PUBLIC_E2E` is read only in `src/env.ts`; `tests/fixtures/` is imported only by `src/lib/replay/fixture-states.ts` (spec 03 may rename it, and the script follows), and that module never reads the flag and its body is inside the check of the presets the server hands it, which are null without the flag (D-043). build: `pnpm check:routes` builds without the variable and asserts that the flag is not inlined as on, that no fixture name or state preset reaches `.next/static/` and no server variable leaks into it (a leak, not a mention, #194: a name `src/env.ts` reads fails as code — a member or bracket read, an object, shorthand or destructuring key — or where the env module's own error text is; as words inside a string it passes, except where the characters around it cannot tell prose from code without a lexer, which the script's header lists and which fail (a bare `NAME:` after a comma, a comma-joined list `A,NAME,B`); source maps are skipped; the shapes are measured in `scripts/server-name-leaks.mjs`, review of batch b-16, finding 3), that the fixture route answers 404 for a fixture that exists, that `/e2e/states` is prerendered with status 404 and the server answers 404 for it, and that `/?state=answer` serves the same idle page as `/`. Fixture `19-state-leak/` for the script half. |
| 20 | **Content, config and traces validate.** A bad file fails with its path and the failing field. | build, test, script | PR, release | build: the registry parses at module load, so `pnpm build` fails. test: `pnpm test` validates every file in `traces/` against the event schema (D-005), so a contract change that breaks a recorded run fails on the pull request. script: `pnpm check:content` validates all three and prints `z.prettifyError` output, as the build's loader does (spec 01 §5); release only, because it also fails on samples (D-016). |
| 21 | **A behaviour change updates its spec in the same pull request**, and an architectural change adds a `docs/DECISIONS.md` entry naming what it supersedes. | review | batch | The batch review checks it. Section 6 says how. |
| 22 | **Comments explain why, or there are none.** No comment restates the code, no section banners, no `TODO` without an issue number. | script, review | PR, batch | script: a `TODO` or `FIXME` without a `#<number>` fails. review: everything else. Fixture `22-todo/`. |
| 23 | **No secret reaches a commit.** | script | push, PR | `pnpm check:secrets`: gitleaks, pinned by checksum, with the repository's own allowlist for `.env.example` and the fixtures. lefthook runs it pre-push; CI's `static` job runs it with full history, so a secret committed earlier on a branch is still found. It is a separate script from `check:rules` because it reads the git history, not the working tree. Fixture `23-secret/` holds a fake key of a shape gitleaks detects. |
| 24 | **Every gate and evaluator check can fail on a real run, and its label says only what it checks.** | test, review | PR, batch | test: `tests/unit/gate.test.ts` has one input that fails each gate check (`length`, `injection`, `on-topic`, `personal-data`) and one that passes all four, each asserting the failing check by name and a `refuse` verdict (D-030); `tests/unit/evaluator.test.ts` has one run that fails each evaluator check (`schema`, `grounding`, `tool-use`, `completion`), each asserting the check by name and the verdict (D-019). `tests/fixtures/` holds a gate-refused run and an evaluator-failed run, and the browser suite plays both so the failed states are on screen at least once. review: that each label on the gate card and the drawer's status line says what the check does and no more. |

### 4.3 What B-2 changes in the script

`archive/batch-m1` holds a first `check-rules.mjs` that enforces rules 2, 7, 9, 10, 11, 15, 16, 19 and 22 from file names and text, with fixture folders `02-store-setter`, `07-raw-colour`, `07-glow`, `10-process-env`, `11-log-verification`, `15-uri-literal`, `16-loading-file`, `19-fixture-leak`, `22-todo`, `23-secret` and `allowed`. B-2 ports it and makes these changes, each with its fixture:

| Rule | Change |
|---|---|
| 2 | Paths move from `src/lib/graph/` to `src/lib/run/`; the UI store's file is allowed to call `.setState(` and is checked for imports from `src/lib/run/`. |
| 7 | Remove the `var(--color-grid-dot)` gradient carve-out and the `backdrop-filter` carve-out; move both cases in the fixtures from `allowed/` to the failing folders. |
| 9 | The graph-library list becomes the graph, canvas and chart list of the table, plus the `<canvas` and `getContext(` clauses. The old per-file `'use client'` list for `src/components/graph/` goes; the island list arrives with U-2. |
| 15 | Drop `memory://` and `tool://`; keep `agent://` and `eval://`; add the tool-name clause once B-5's registry exists. |
| 19 | The hook module and the fixture folder are renamed for `?state=` (`fixture-states.ts`, `19-state-leak/`); `check-no-test-routes.mjs` gains the `/?state=answer` assertion. |
| 24 | New, enforced by tests, not by the script: no script change, but the tests named in the table arrive with S-3 (evaluator) and S-4 (gate). |

The parser-backed parts — rules 1, 3, 4, 5, 8, 12, 13, 17 and 18, and the island list of rule 9 — arrive with the code each one guards. Rule 17 arrived with #233, after W-3 added `JsonLd.tsx`, with fixture `17-inner-html/`; the head script that also used the attribute became the element's string child, so the rule's one file stands. Rules 12 and 13 arrived with the schemas (B-3), read from the text with comments removed, with fixtures `12-duplicate-type/` and `13-loose-object/`; `oxc-parser` is not yet a dependency, so the forms only a parser sees (a schema imported under another name, or built from a variable object) stay review items until it is. Rules 1, 5 and 18, and rule 4's client-reachability clause, arrived with S-2 (#116), each with its fixture (`01-no-any/`, `05-direct-send/`, `18-module-state/`, and the plants added to `04-ai-sdk-import/`), each fixture failing with the archived matcher in place. Each comes with its fixtures, and the script's success line names which rules it enforces, so the fixture test knows. A rule whose check has not arrived is enforced by review until it does, and the batch review says so.

## 5. Naming

- **Files**: `kebab-case.ts` for modules, `PascalCase.tsx` for components. One component per file, named as the file.
- **Schemas**: `ThingSchema` exported from `src/lib/schema/`, with `export type Thing = z.infer<typeof ThingSchema>` beside it. Nothing else declares `Thing`.
- **Events**: the `type` field is `kebab-case` (`tool-call`, `gate-result`), matching spec 01 exactly.
- **Tools**: the tool's name is `snake_case` (`get_projects`, `draft_contact`), because AI SDK and MCP tool names must be plain identifiers; it is what the `ToolName` enum holds and what is registered with both. The exported function is that name in camel case (`getProjects`), with input type `GetProjectsInput` and output `GetProjectsOutput`.
- **Content ids**: `<kind>-<slug>` as spec 01 §1.1 fixes them (`project-checkout`), which is the form the model cites.
- **Board ids**: `<state>@<width>` (`answer@1440`), the eight states of D-032 at 1440, 820 and 390.
- **Tests**: `tests/unit/<subject>.test.ts`, `tests/e2e/<flow>.spec.ts`.
- **CSS custom properties**: `--<group>-<name>`, for example `--color-signal-agent`. The group prefixes are not ours to invent: spec 07 generates them from the pinned design system. Tokens only; components use them, never define them.

## 6. Comments, environment and changing a document

**Comments.** The default is none. Write one when the reason for the code is not in the code: a limit that comes from a provider, a workaround with a link, a non-obvious ordering. Never write a comment that says what the next line does. No JSDoc on internal functions; types say it.

**`process.env`.** Read only in `src/env.ts`, which parses the whole environment with one Zod schema at module load and exports a frozen object. Everything else imports from there, so a missing variable is one error naming the variable, not a crash at the point of use. `src/env.ts` is the only file in `src/` that may branch on `NODE_ENV`. Client-visible values are the `NEXT_PUBLIC_*` ones, and `env.ts` exports them in a separate `publicEnv` object. **`env.ts` is server only** (`import "server-only"`, which Next.js resolves itself, without the package; D-043): a client module never imports it, because the import ships the whole file, server variable names included, into `.next/static/`, and Next.js fails the build on it. A client component gets any value it needs as a prop from a server component, as the state route's runner gets its presets. `pnpm check:routes` asserts that no name `env.ts` reads, other than a `NEXT_PUBLIC_*` one, appears in `.next/static/` as code (read, keyed or inlined), and that the module's own error text does not either; a mere mention of a name in a string passes (#194), but for the few string shapes `scripts/server-name-leaks.mjs`'s header names, which fail on the stricter side. The full table is spec 06.

**Changing a spec.** Edit the spec in the pull request that changes the behaviour, in the same commit if possible. Keep the header's task and decision lists current. If the change contradicts a decision, do not edit the decision: add a new entry in `docs/DECISIONS.md` that supersedes it, add it to the index, and cite it from the spec.

**Changing a decision.** Never edit an accepted entry's ruling. Add `D-NNN` with a later date, name what it supersedes in its bold paragraph, and fill the index's `Superseded by` column for the old entry. A decision marked `Accepted (draft)` may be overturned by the owner at no cost; say in the new entry that the owner did so.

**Spec ownership.** One spec is changed by one pull request at a time. Specs 00 to 06 are one document family; 07 and 08 are the design pair; 09 is quality; 10 is workflow. Refer to another spec by number and section (`spec 02 §4`), never by copying its content.

## 7. How this is verified

| Claim | How |
|---|---|
| The toolchain installs and the scripts exist and pass | B-2: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm test:e2e` run locally and in CI on `main`'s first `package.json`. |
| Every scripted rule still reports its rule | `tests/unit/rules.test.ts` runs `check-rules.mjs` and oxlint over each `tests/fixtures/rules/<slug>/` folder and asserts the expected reports and no others; `allowed/` must stay clean. Part of `pnpm test`, so the `test` job runs it on every push. |
| The table covers the eleven rules of `AGENTS.md` | By inspection: numbers 1 to 11 above, in the same order and wording. B-1 keeps `AGENTS.md` pointing here. |
| Rule 19 holds on a real build | `pnpm check:routes --build`, run by the author of any pull request that touches `src/lib/replay/`, `src/app/e2e/` or `src/env.ts`; CI's `browser` job runs `pnpm check:routes` over its unflagged build on every push (#73). |
| `pnpm check` is the gate before a pull request | Spec 10 wires it into CI's `static` and `test` jobs. At the commit level lefthook runs `format` and `lint` on staged files; pre-push it runs `typecheck` and `check:secrets`. |
| The import restrictions are enforceable | They are in `check:rules`, not oxlint, because they need "forbidden everywhere except this one file", which is an overrides-style feature rather than a rule option. Whether the installed oxlint can express it was **not** checked; B-2 may move a restriction to lint if it can. |
