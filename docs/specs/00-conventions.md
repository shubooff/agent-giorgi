# 00 — Toolchain, layout and rules

Serves: **F-5** (scaffold), and every other task, because every other task is written against it.
Relies on: **D-001**, **D-009**, **D-010**, **D-012**, **D-016**, **D-017**.

Read this before writing any code. Section 4 is the centre of this spec: the rules, and what enforces each one.

## 1. Toolchain

All of these are settled. A session does not choose a different tool; it adds one only if a task says to.

| Concern | Choice | Notes |
|---|---|---|
| Package manager | **pnpm through Corepack**, with `packageManager` pinned in `package.json` | Always call `corepack pnpm` on this machine: the Homebrew `pnpm` is a different major. One package, not a monorepo. |
| Node | **24** | `.nvmrc` holds `24`. `engines.node` is `>=24`. |
| Language | **TypeScript, strict, zero `any`** | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`. Explicit return types on exported functions. |
| Framework | **Next.js 16.4**, App Router, React Compiler on | Version-exact docs ship in `node_modules/next/dist/docs/` once installed. |
| Styling | **Tailwind CSS 4** plus a token layer in `globals.css` | Tokens come from the design system (spec 07). |
| Lint | **oxlint** | `pnpm lint`. Configuration in `.oxlintrc.json`. |
| Format | **oxfmt** | `pnpm format` writes, `pnpm format:check` verifies. |
| Unit tests | **Vitest** | `tests/unit/`. |
| Browser tests | **Playwright** | `tests/e2e/`, Chromium only. |
| Git hooks | **lefthook** | `lefthook.yml`, two stages. **pre-commit** (the commit level): `format` and `lint` on **staged files only**, plus `design:source --check` and `design:tokens --check`, which are project-wide by nature and cost a few hashes and one regeneration into memory (spec 08 §5.5); budget 20 seconds. **pre-push**: `pnpm typecheck` and `pnpm check:secrets`, budget about one minute. The type-check is in pre-push because it cannot run on staged files — a project-wide `tsc --noEmit` is the only honest answer, and it is too slow for every commit. |
| Secret scan | **gitleaks**, pinned by checksum | `pnpm check:secrets`. In the pre-push hook and in CI's `static` job, where it runs with full history. |
| Browser driving | **agent-browser**, a pinned dev dependency | Always `pnpm exec agent-browser`; the global one is older. |

## 2. Scripts

These eighteen are the whole set. CI, the hooks and the other specs call them by name, no other script is assumed anywhere, and the names do not change.

| Script | What it does |
|---|---|
| `dev` | `next dev` on port 3000 (the preview pane starts this) |
| `build` | `next build` |
| `start` | `next start` |
| `lint` | `oxlint` over `src`, `agent.config.ts`, `tests` |
| `format` | `oxfmt` write |
| `format:check` | `oxfmt` check, no writes |
| `typecheck` | `tsc --noEmit` |
| `test` | `vitest run` (unit tests, including the rule-fixture test of section 4) |
| `test:e2e` | `next build` with `NEXT_PUBLIC_E2E=1`, then `playwright test` (the browser suites). It builds rather than assuming a build, because the two test-only routes of spec 03 §7.2 exist only in a build made with the flag and nothing else sets it: CI's build step takes no environment, and Playwright's `webServer` env reaches only the server process, after the flag has already been inlined (G-1) |
| `test:design` | the design suite (spec 08, section 8). `--board <id>` runs one board, `--region <name>` one region |
| `check` | `lint` + `format:check` + `typecheck` + `test`, in that order |
| `check:rules` | the rules script of section 4, over `src/`, `agent.config.ts`, `content/`, `docs/log/` |
| `check:routes` | rule 19's build half: `scripts/check-no-test-routes.mjs` over a build made **without** `NEXT_PUBLIC_E2E`. `--build` makes that build first; without it the existing `.next` is used, which is how it runs after a build step that already happened |
| `check:content` | validates `content/`, `agent.config.ts` and `traces/` against the schemas, and fails on any `sample: true` item (D-016, C-5). Release only, never per push |
| `check:secrets` | gitleaks, pinned by checksum. Pre-push over the pushed range; in CI's `static` job over full history (rule 23) |
| `design:source` | `--record` pins the approved design system and boards into `design/`; `--check` fails when `design/` differs from what the manifest records (spec 08, section 2) |
| `design:tokens` | regenerates the token files from the pinned design source, and fails when the generated output differs from what is committed (spec 08) |
| `trace:record` | records one featured query into `traces/` against the local live endpoint (spec 04, D-005) |

`check` is what a session runs before opening a pull request. `check:rules` and `check:secrets` are part of the fast part of the pull request level but not of `check`: neither needs an install step, so both run separately when only documents changed.

## 3. Folder layout

As `docs/ARCHITECTURE.md` section 15 states it, with the files this spec adds:

```text
agent.config.ts            identity, graph, featured queries, switches
content/                   ADRs, case studies, stack (validated)
traces/                    recorded runs, one file per featured query
design/                    pinned design source, board manifest, motion spec
docs/                      ARCHITECTURE, HARNESS, DECISIONS, STATUS, ROADMAP, specs/, log/
scripts/
  check-rules.mjs          the rules script (section 4)
  check-content.mjs        content, config and trace validation
  record-trace.mjs         trace:record
  design-tokens.mjs        design:tokens
src/
  env.ts                   the only reader of process.env
  app/
    page.tsx               static shell + server-rendered graph
    resume/page.tsx        plain résumé
    llms.txt/route.ts
    opengraph-image.tsx
    api/agent/route.ts     live run
    api/contact/route.ts   contact dispatch
    api/mcp/route.ts       MCP server
    api/markdown/route.ts  Markdown view
  lib/
    schema/                Zod: config, content, events, blocks
    content/               registry over agent.config.ts and content/
    agent/                 tools, live adapter, evaluator, dispatch, blocks, limits
    replay/                player, the fixture test hook
    graph/                 layout, reducer, store
    motion/                tokens (generated)
    telemetry/             the functions that turn events into the strings on screen
  components/
    graph/                 GraphView, nodes/, edges/, MobileTimeline
    dock/  telemetry/  stage/ (+ blocks/)
tests/
  unit/                    reducer, evaluator, schemas, adapter, layout, rules
  unit/contract/           the event, trace and block contract suites (spec 09)
  unit/budget/             the bundle-byte and limit suites (spec 09)
  e2e/                     replay, approval, keyboard, reduced motion
  e2e/abuse/               the abuse suites (spec 09, spec 06 section 6)
  design/                  boards and interactions (spec 08)
  fixtures/                hand-written traces for development; never shipped
  fixtures/rules/<slug>/   deliberately failing files that prove each check works
qa/                        git-ignored. Milestone-pass artefacts: screenshots, traces,
                           axe output. The report itself is summarised in docs/log/
```

## 4. Rules, and what enforces them

Rules 1 to 11 are the never-broken rules of `AGENTS.md`, with their numbers kept. Rules 12 and up are the more specific ones the other specs need.

`Enforced by` is one or more of:

- **lint** — oxlint, configured in `.oxlintrc.json`.
- **script** — `scripts/check-rules.mjs`, run as `pnpm check:rules`. It parses source with `oxc-parser`; it uses regular expressions only on the text of string literals, comments, CSS and Markdown.
- **types** — `pnpm typecheck` fails.
- **build** — `pnpm build` fails.
- **test** — a named test fails.
- **review** — a human or a reviewing session checks it. There is no automated check; say so rather than pretend.

Each scripted or linted rule names a **fixture**: a deliberately wrong file under `tests/fixtures/rules/<slug>/` with an `expect.json` listing the file and rule number it must be reported for. `tests/unit/rules.test.ts` runs `check-rules.mjs` and oxlint over every fixture folder and fails unless each expected report appears and nothing else does — and unless every report carries the folder's own rule number, so a fixture that also tripped another rule cannot stand in for the one it is named for. It also fails when a rule the script enforces has **no** fixture folder, reading that list from the script's own success line; the only exemptions are the checks that read the repository rather than `--root` (rule 9's `package.json`, rule 10's `.env*` and `.env.example` clauses). `tests/fixtures/rules/allowed/` is the control: it must stay clean. This is how we know a check is still working and not quietly passing everything.

| # | Rule | Enforced by | Mechanism, and the fixture that proves it |
|---|---|---|---|
| 1 | **Zero `any`.** Every boundary is Zod-validated: config, tool input and output, trace events, UI blocks, request bodies. | lint, script, types | lint: `typescript/no-explicit-any` as an error; `@ts-ignore` and a bare `@ts-expect-error` are errors too. script: `as any`, `as unknown as`, `<any>` and `satisfies any` in `src/`; and every exported `POST`/`GET` handler's **first statement** must reference a schema exported from `src/lib/schema/`. That last part is all a parser without type information can decide: whether the parsed value is then the only thing used is a **review** item, because following a value across assignments and into helpers needs a data-flow analysis the script does not have, and a check that fires on correct code gets tuned until it means nothing. Fixture `tests/fixtures/rules/01-no-any/`. |
| 2 | **The graph store changes only through the reducer, from `AgentEvent`s.** Streaming text never enters graph state. | script, test | script: `src/lib/graph/store.ts` is the only file that may call the store's `set`; it exports exactly one mutator, `apply(event: AgentEvent)`; `reduce` is imported only inside `src/lib/graph/`. test: `tests/unit/reducer.test.ts` asserts `reduce(s, textDelta) === s` and `reduce(s, block) === s` by reference. Fixture `tests/fixtures/rules/02-store-setter/`. |
| 3 | **Nothing on screen is invented.** Every number, label and state shown as telemetry comes from a field of an event. A replay says `REPLAY`. | review, script | **review first**, and it carries most of the weight: that each function in `src/lib/telemetry/` reads a field of an event rather than computing a plausible number. A counter, a `Math.round(a / b)`, a `Date.now()` difference or a committed list of fake durations is exactly the failure this rule exists for and no parser sees it. script: under `src/components/`, a template literal or JSX text node may not contain a digit followed by `ms`, `tokens`, `req` or `%`, which catches only the literal case. Fixture `tests/fixtures/rules/03-invented-telemetry/`. |
| 4 | **Replay and live emit the same `AgentEvent` union.** No component other than the mode badge knows which one is running. | script, types | script: `ai`, `@ai-sdk/anthropic`, `@ai-sdk/react` and `@ai-sdk/provider` are imported only under `src/lib/agent/` and `src/app/api/agent/`; `run.source` is read only under `src/lib/graph/` — the store's own selector and the state it reads from — and by `src/components/telemetry/ModeBadge.tsx` (A-2 added the graph half: the field has to be readable where it is kept). types: there is one `AgentEvent` type and it is `z.infer` of one schema (rule 12). Fixture `tests/fixtures/rules/04-ai-sdk-import/`. |
| 5 | **Write actions go through `dispatchContact()` only.** The recipient is server configuration. Approval is user experience; the server enforces the limits, and `POST /api/contact` is the only path that sends, on the replay path and the live path alike (D-018). | script | script: `resend` is imported only by `src/lib/agent/dispatch.ts`; `dispatchContact` is called only by `src/app/api/contact/route.ts`; no `fetch(` with an absolute URL outside `src/lib/agent/`; the recipient is read from `env.ts` and never from a request body or a tool input — a `to`, `recipient` or `email` property assigned from a parsed input inside `dispatch.ts` fails. The import restriction is in `check:rules` rather than in oxlint on purpose: it needs a per-path form ("forbidden everywhere except this one file"), which is an overrides-style feature rather than a rule option, and the script already walks these files. F-5 may move it to lint if oxlint turns out to support it. Fixture `tests/fixtures/rules/05-direct-send/`. |
| 6 | **The agent speaks about Giorgi in the third person, only from `content/`.** | test, review | test: `tests/unit/system-prompt.test.ts` asserts the prompt contains each required clause of spec 04 section 3 and is the only prompt string in the repository. review: the red-team pass, L-3. |
| 7 | **Colour comes from tokens.** Signal colours mark live states only. No gradients, no glow blurs. | script | script: under `src/components/`, `src/app/` and `src/lib/`, no `#rgb`/`#rrggbb` literal and no `rgb(`, `hsl(`, `hwb(`, `lab(`, `lch(`, `oklab(`, `oklch(` in a string, template literal, CSS file or `style` attribute; no `gradient(`; no `blur(` and no `drop-shadow(`; and no `box-shadow` whose blur or spread is over 2px, read positionally so that a unitless zero offset counts as a length — `0 0 24px …`, the canonical spelling of a glow, is the case a px-only match misses. A `#` value in an `href`, `xlinkHref` or `hash` is a fragment and is skipped. **Three carve-outs, and they are the whole list (G-1):** (a) `src/app/tokens.css`, the one generated file, is exempt from the colour-literal and shadow-radius checks, because its values are the design source's own and `pnpm design:tokens --check` proves they still equal the pinned `tokens.json` — a literal there cannot be a hand-written colour; (b) a `gradient()` is allowed on a declaration that names `var(--color-grid-dot)`, which is the canvas dot grid, a repeating 1px dot rather than a gradient fill; (c) `blur()` and `drop-shadow()` are allowed in a `backdrop-filter` declaration, which is the dock's one static backdrop blur (spec 07 §1) — in `filter`, which is how a glow is drawn, either still fails. Fixtures `tests/fixtures/rules/07-raw-colour/` (one clause each) and `tests/fixtures/rules/07-glow/` (the two glow spellings and nothing else, so the folder reports only while both fire), with all three carve-outs in the control `tests/fixtures/rules/allowed/`. A `blur(` preceded by a `.` or a word character is a member call, not a CSS filter — `element.blur()` drops focus, which the command dock's `Esc` does (G-8) — and the script skips it; that is the rule reading its own scope, not a fourth carve-out, and the control fixture holds the case. |
| 8 | **Durations and easings come from the motion tokens.** Choreography uses CSS or the Web Animations API so tests can read it. Reduced motion is honoured everywhere. | script, test | script: outside `src/lib/motion/` and `globals.css`'s token block, no duration or easing literal in a `transition`, `animation`, `animation-duration` or `transition-duration` declaration, and no numeric `duration`, `delay` or `ease` in an `animate(` or `.animate(` options object; no `<animateMotion`, `<animate` or `<set` element in TSX (D-010). test: `tests/e2e/motion.spec.ts` reads `document.getAnimations()` and compares each animation's `duration` and `easing` with the generated tokens, then repeats the interaction under `prefers-reduced-motion: reduce` and asserts no animation and the same end state. Fixture `tests/fixtures/rules/08-raw-duration/`. |
| 9 | **The graph and the mobile timeline render on the server from `layout.ts` and the config.** Client code only animates state. No graph library (D-012). | script, build | script: `package.json` may not depend on `@xyflow/react`, `reactflow`, `d3`, `d3-*`, `cytoscape`, `elkjs` or `dagre`; under `src/components/graph/`, `'use client'` is allowed only in the files spec 02 sections 5, 7, 10 and 11 name (`NodeStatus.tsx`, `EdgePacket.tsx`, `IdleHeartbeat.tsx`, `GraphShift.tsx`, `TimelineSteps.tsx`), and no other file there imports `react-dom` or a hook. build: `/` must prerender; a dynamic `/` fails the build. Fixture `tests/fixtures/rules/09-client-graph/`. |
| 10 | **`process.env` is read only in `src/env.ts`.** Never commit secrets. Never read `.env*` files other than `.env.example`. | script | script: `process.env` outside `src/env.ts` fails; `env.ts` reads each variable as `process.env.NAME` and nothing else; `process`, `globalThis` and `global` are used only as `<object>.<name>` or under `typeof`, never aliased, destructured or imported as `node:process`; every variable in `env.ts` has a row in `.env.example`; no file in the repository other than `.env.example` may be named `.env*`. Configuration files (`next.config.ts`, `playwright.config.ts`, `vitest.config.ts`), `scripts/` and `tests/` may read it. Fixture `tests/fixtures/rules/10-process-env/`. |
| 11 | **Honesty about verification.** Never say something works unless it was run; say what it ran against. Never claim a measured result from reading code. | script, review | script: every file in `docs/log/` must contain the words `How it was verified` and at least one of `unit test`, `browser test`, `deployed preview`, `by hand in the browser`, `read only`, `not verified`. review: that the method named is the method used — the one rule nothing can check. Fixture `tests/fixtures/rules/11-log-verification/`. |
| 12 | **One schema source.** Every shared type is `z.infer` of a schema in `src/lib/schema/`. No `interface` or `type` restates a schema's shape. | script, types | script: in `src/`, a declared `interface X` or `type X = {` fails when `XSchema` is exported from `src/lib/schema/`; component prop types are exempt when they are not a schema name. Fixture `tests/fixtures/rules/12-duplicate-type/`. |
| 13 | **Boundary schemas are strict.** Every `z.object(` inside a config, content, tool-input, request-body or event schema is `z.strictObject(` (or followed by `.strict()`), and none of them uses `z.any()`, `.passthrough()` or `.catchall()`. `z.unknown()` is forbidden too, with **one** carve-out the script knows by name: `AgentEventSchema`'s `tool-call.input`, which must keep whatever the model actually sent, including a malformed value, and is re-parsed by the tool's own input schema before use (spec 01, section 1.4). Any other `z.unknown()` fails. | script | script: walks `src/lib/schema/` and the tool definitions, following schema names and imports one level; a schema built from a variable object is reported as a **review** item instead. Fixture `tests/fixtures/rules/13-loose-object/`. |
| 14 | **Every block records where it came from.** A UI block carries the content ids its data came from, so the evaluator's grounding check is a set comparison and not a guess (D-003, D-004). | types, test | types: `sourceIds: readonly string[]` is required on the block base schema, so a block without it does not compile. test: `tests/unit/evaluator.test.ts` has a case where a block cites an id no tool returned and the check fails. |
| 15 | **URIs live in the registry.** `agent://`, `memory://`, `tool://` and `eval://` strings appear only in `agent.config.ts` and `src/lib/content/registry.ts`. Code uses slugs. | script | script: any of those four schemes anywhere under `src/` other than the registry fails, matched against the file with its comments removed so that the headers documenting this rule do not report themselves. There is **no carve-out for the test-only sheet**: `/e2e/states` reads each URI from the registry by the same slug its `data-region` attributes already use. The second half — that a tool name given to the AI SDK or to MCP matches `^[a-z][a-z0-9_]*$` — needs the parser to find the registration call and arrives with A-1. Fixture `tests/fixtures/rules/15-uri-literal/`, with the registry's own literals in the control `tests/fixtures/rules/allowed/`. |
| 16 | **No `loading.tsx` and no `proxy.ts`** (D-009). Suspense boundaries are explicit in the component that needs one. | script | script: a file named `loading.tsx` anywhere under `src/app/`, or a `proxy.ts` at the project root, fails. Fixture `tests/fixtures/rules/16-loading-file/`. |
| 17 | **`dangerouslySetInnerHTML` appears only in `src/components/telemetry/JsonLd.tsx`.** | script | script: the attribute anywhere else in `src/` fails. Fixture `tests/fixtures/rules/17-inner-html/`. |
| 18 | **No per-request data at module scope.** Vercel serves concurrent requests from one process. | script, review | script: a module-level `let` in `src/lib/` fails outside the two files allowed to hold process-wide state — `src/lib/agent/limits.ts` (the in-memory limiter, spec 06) and `src/lib/agent/github.ts` (the hourly memo, spec 04). review: mutable module-level objects, which the script does not catch. Fixture `tests/fixtures/rules/18-module-state/`. |
| 19 | **The fixture test hook never reaches production.** `/?fixture=…&pause=…` works only when `NEXT_PUBLIC_E2E` is `1` (spec 03 section 7). | script, build | script: `NEXT_PUBLIC_E2E` is read only in `src/env.ts`; `tests/fixtures/` is imported only by `src/lib/replay/fixture-hook.ts`, and that module's whole body is inside the env check. build: `pnpm check:routes` (`scripts/check-no-test-routes.mjs`) builds without the variable and asserts, over that build, that no fixture name or test-only page marker appears in `.next/static/`, that `NEXT_PUBLIC_E2E` is not inlined as on, that each route under `src/app/e2e/` is prerendered with status 404, and that the built server answers 404 for it. The routes are built without the flag — only their content is unreachable. Fixture `tests/fixtures/rules/19-fixture-leak/` for the script half. |
| 20 | **Content, config and traces validate.** A bad file fails the build with its path and the failing field. | build, script | build: the registry parses at module load, so `pnpm build` fails. script: `pnpm check:content` validates `traces/` too, which the build does not import, and prints `z.treeifyError` output. |
| 21 | **A behaviour change updates its spec in the same pull request**, and an architectural change adds a `docs/DECISIONS.md` entry naming what it supersedes. | review | The pull request review checks it. Section 6 says how. |
| 22 | **Comments explain why, or there are none.** No comment restates the code, no section banners, no `TODO` without an issue number. | script, review | script: a `TODO` or `FIXME` without a `#<number>` fails. review: everything else. Fixture `tests/fixtures/rules/22-todo/`. |
| 23 | **No secret reaches a commit.** | script | `pnpm check:secrets`: gitleaks, pinned by checksum, with the repository's own allowlist for `.env.example` and the fixtures. `lefthook` runs it **pre-push** over the range being pushed; CI's `static` job runs it with full history, so a secret committed earlier on a branch is still found. It is a separate script from `check:rules` because it needs the git history, not the working tree. Fixture `tests/fixtures/rules/23-secret/` holds a fake key of a shape gitleaks detects. |

## 5. Naming

- **Files**: `kebab-case.ts` for modules, `PascalCase.tsx` for components. One component per file, named as the file.
- **Schemas**: `ThingSchema` exported from `src/lib/schema/`, with `export type Thing = z.infer<typeof ThingSchema>` beside it. Nothing else declares `Thing`.
- **Events**: the `type` field is `kebab-case` (`tool-call`), matching the architecture's table exactly.
- **Slugs**: `snake_case`, because AI SDK and MCP tool names must be plain identifiers. URIs are `scheme://kebab-case`.
- **Tools**: the slug (`read_memory`) is the tool's name — what `ToolNameSchema` holds and what is registered with the AI SDK and with MCP. The exported function is that slug in camel case (`readMemory`), as spec 04 section 4 calls it, with input type `ReadMemoryInput` and output `ReadMemoryOutput`.
- **Tests**: `tests/unit/<subject>.test.ts`, `tests/e2e/<flow>.spec.ts`.
- **CSS custom properties**: `--<group>-<name>`, for example `--color-signal-agent` and `--duration-packet`. The group prefixes are not ours to invent: spec 07 section 2 generates them from the design source, and they are `--color-*`, `--type-*`, `--space-*`, `--radius-*`, `--border-*`, `--shadow-*`, `--duration-*` and `--ease-*`, plus the size group. Tokens only; components use them, never define them.

## 6. Comments, environment and changing a document

**Comments.** The default is none. Write one when the reason for the code is not in the code: a limit that comes from a provider, a workaround with a link, a non-obvious ordering. Never write a comment that says what the next line does. No JSDoc on internal functions; types say it.

**`process.env`.** Read only in `src/env.ts`, which parses the whole environment with one Zod schema at module load and exports a frozen object. Everything else imports from there, so a missing variable is one error naming the variable, not a crash at the point of use. `src/env.ts` is the only file in `src/` that may branch on `NODE_ENV`. Client-visible values are the `NEXT_PUBLIC_*` ones, and `env.ts` exports them in a separate `publicEnv` object so a server-only value cannot be read in a client component by mistake. The full table is spec 06 section 1.

**Changing a spec.** Edit the spec in the pull request that changes the behaviour, in the same commit if possible. Keep the header's task and decision lists current. If the change contradicts a decision, do not edit the decision: add a new entry in `docs/DECISIONS.md` that supersedes it, add it to the index table, and cite it from the spec.

**Changing a decision.** Never edit an accepted entry's ruling. Add `D-NNN` with a later date, name what it supersedes in its bold paragraph, and fill the index's `Superseded by` column for the old entry. A decision marked `Accepted (draft)` may be overturned by the owner at no cost; say in the new entry that the owner did so.

**Spec ownership.** One spec is changed by one pull request at a time. Specs 00 to 06 are one document family; 07 and 08 are the design pair; 09 is quality; 10 is workflow. Refer to another spec by number and name, never by copying its content.

## 7. How this is verified

| Claim | How |
|---|---|
| The toolchain installs and the scripts exist and pass | F-5: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e` run locally and in CI on an empty page. |
| Every rule's check actually reports its rule | `tests/unit/rules.test.ts` runs `check-rules.mjs` and oxlint over each `tests/fixtures/rules/<slug>/` folder and asserts the expected reports and no others; `allowed/` must stay clean. Part of `pnpm test`. |
| The rules table covers the eleven rules of `AGENTS.md` | By inspection, numbers 1 to 11 above, in the same order and wording. F-4 keeps `AGENTS.md` pointing here. |
| `pnpm check` is the gate before a pull request | Spec 10 (F-4) wires it into the fast part of the pull request level. At the commit level `lefthook` runs `format` and `lint` on staged files (20 seconds); pre-push it runs `typecheck` and `check:secrets` (about a minute). |
| The import restrictions are enforceable | They are in `check:rules`, not oxlint, because they need a per-path form. oxlint's published configuration supports `no-restricted-imports` with `paths` and `patterns`, but "forbidden everywhere except this one file" is an overrides-style feature; this was **not** testable here, since nothing is installed. The script is the plan, not a fallback, and F-5 may promote a rule to lint if the installed oxlint supports it. |
