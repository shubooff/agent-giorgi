<!-- `next dev` writes its own block (BEGIN:nextjs-agent-rules … END:nextjs-agent-rules) at the end of this file. Commit it; do not remove it. -->

# agent://giorgi-shubitidze — project instructions

An agent-native engineering portfolio: a live, observable agent that answers one question about Giorgi from his content. Humans see the agent's anatomy on one server-rendered page — context cards, an input gate, the loop (Plan, Call, Read, Answer), a run timeline, the tool cards and a drawer with the answer, the trace, MCP and a colophon (the agent-v18 design, `docs/design/concepts/agent-v18.html`, D-027). Machines get a remote MCP server, `/llms.txt` and Markdown content negotiation. Next.js 16 on Vercel.

The work spans many sessions. **`docs/` is the source of truth for what to build and how; GitHub issues are the source of truth for what is done.** Do not rely on memory of earlier sessions and do not re-decide what `docs/DECISIONS.md` settles.

## Start of every session

1. Read `docs/STATUS.md` and list the open issues of the current milestone.
2. Read the issue you are taking, the spec it names in `docs/specs/`, and the decisions that spec cites.
3. Read `docs/specs/00-conventions.md` before writing code. `docs/ARCHITECTURE.md` is the overview.
4. A task that builds or changes UI names its design boards; read them before coding (spec 08).

## End of every session

1. One issue, one branch (`<id>-<slug>`, lower case), one pull request **into the current batch branch** (`batch/<letter>-<n>`, named in `docs/STATUS.md`). Its title is the issue title and its body starts with `Refs #<n>` (the batch's pull request carries the `Closes`), then **What changed**, **How it was verified** (what ran, against what), **Not verified**, **Deferred at this level**, **Open questions** — the five headings of `docs/specs/10-workflow.md` section 3, which the template already carries. Copilot is asked to review it once when it opens (D-036; it has not reviewed one yet); answer or fix its findings when it does. When CI is green on a head that contains the batch's current head, merge it into the batch branch yourself, locally with `git merge --no-ff`, and push. A task depends only on what is already in its batch branch: never stack a pull request on another. Never commit to `main`. A batch is three to five tasks, opened as a draft pull request into `main` when its branch is created, and reaches `main` as that one pull request, reviewed once by Claude and Copilot; a session fixes what the review finds and never reviews its own work. **Only the owner, or the orchestrating session under D-038's conditions, merges into `main`** (CI green on the batch head with `static`, `test`, `browser` and Vercel; a review ran and every finding is fixed or answered naming the commit; CI green again; no task pull request open against the batch; the five headings filled with one `Closes #<n>` per task), with `gh pr merge <n> --merge`. Only tasks touching `.github/` skip the batch: they branch from `main`, open into `main` with `Closes #<n>`, are reviewed by a separate session, and are merged under the same conditions. Work on `/api/agent` and `/api/contact` is a batch of its own, reviewed with `/code-review high` and `/security-review` (D-034). Everything else — CI, the review fallback, what to do when a check is red — is in `docs/specs/10-workflow.md`.
2. Add a session log file `docs/log/YYYY-MM-DD-<slug>.md`: what was done and how it was verified. Never edit another entry.
3. If behaviour or design changed, update the spec in the same pull request. Anything architectural gets a new entry in `docs/DECISIONS.md` that names what it supersedes.

## Issues and the project

Every issue is in the user-owned GitHub Project at <https://github.com/users/shubooff/projects/4>. The field values live in `tools/project.json`, which both tools read, and that file is the one source: **Status** (Backlog, Todo, In progress, In review, Done), **Kind** (Task, Design, Owner, Chore, Bug), **Area** (App, Agent, Design, Content, Docs, CI, Hosting), **Origin** (`Roadmap`: a task of `docs/ROADMAP.md`, titled `<ID> · <title>`, set by the sync tool; `Found`: filed during the work — a bug, a review or QA finding, a follow-up). `docs/ROADMAP.md` lists the same Kind and Area values, and `Bug` is among them (it is the kind a finding filed outside the roadmap takes). The milestone is the phase. The labels in use are `needs-owner`, `bug` and `skip-review`. The project has three views: **All issues**; **Milestones**, filtered `origin:Roadmap` and grouped by milestone; **Bugs and found issues**, filtered `origin:Found`.

- Starting a task: set its issue to **In progress**. Opening its pull request: **In review**.
- **Done** is set by the project's workflows ("Item closed", "Pull request merged") when the issue closes or the pull request merges. Never set it by hand or from a script. Both workflows are on: closed issues reach Done by themselves.
- A bug or gap found and not fixed in this session: open the issue, then add it to the project with its Kind, its Area and `--origin Found`, and Status **Todo** when it belongs to the current milestone, otherwise **Backlog**.
- New roadmap tasks: change `docs/ROADMAP.md`, then run the sync tool below. A task session does not run it. Task IDs use the letters B, U, S, W and Y only: the sync tool matches issues by ID in any state, and the old plan's letters belong to closed issues (D-033).
- Code from the old graph build lives only under the archive tags (`archive/batch-m1`, `archive/a-agent-runtime`, `archive/r-2-artifact-stage`, `archive/r-3-content-blocks`, `archive/r-4-contact-card-and-approval`). A port task copies a module from a tag, adapts it to the current spec and brings its tests; nothing is merged from a tag as a whole.

## These libraries are newer than your training data

Never write these APIs from memory. Look them up first, every time.

| Library (installed major) | Where to read |
|---|---|
| Next.js 16.4 | `node_modules/next/dist/docs/` (version-exact, ships with the package) |
| AI SDK 7 (`ai`, `@ai-sdk/anthropic` 4, `@ai-sdk/react`) | `node_modules/ai/docs/` (version-exact), then Context7 `/vercel/ai` with `version: "7"` |
| `mcp-handler` 2 | Context7 `/vercel-labs/mcp-handler` |
| `motion` 14, Zustand 5, Zod 4, Tailwind CSS 4 | Context7 |

Traps already hit while reviewing the original spec:

- `maxSteps` no longer exists. Use `stopWhen: isStepCount(n)`.
- Tool approval in AI SDK 7 is `toolApproval: { <tool>: 'user-approval' }` on `streamText`, not on the tool, and the stream ends at the approval request. **This project does not use it** (D-018): `draft_contact` returns a draft, the adapter emits `approval-request`, and `POST /api/contact` sends after the human presses `APPROVE`. There is no resume request.
- Server streams are `result.stream`, sent with `createUIMessageStreamResponse({ stream: toUIMessageStream({ stream }) })`.
- `mcp-handler` 2 is stateless, needs no Redis, uses `server.registerTool` with a full `z.object(...)`, and is mounted at the route itself.
- Next.js 16 renamed `middleware.ts` to `proxy.ts`. This project needs neither (see `docs/ARCHITECTURE.md`, section 9).
- There is no graph (D-027). Do not add a graph, canvas or chart library; the wires and the timeline are our own HTML and SVG.
- AI SDK 7's `result.stream` has `start-step` and `finish-step` parts; `finish-step` carries the step's `usage`. The step events of the union come from them (D-028).

## Tools in this harness

Details, install status and the reasons are in `docs/HARNESS.md`.

- **Context7** (MCP): library documentation, as above.
- **next-devtools** (MCP): build and runtime errors, routes and logs from the running dev server.
- **agent-browser** (CLI, pinned as a dev dependency): drive and inspect the running app. Run `pnpm exec agent-browser skills get core --full` once per session before the first use.
- **Preview pane**: `.claude/launch.json` starts `pnpm dev` on port 3000.
- **Skills** in `.claude/skills/`: Vercel's React, composition and web-interface guidelines, BotID and CDN caching, plus this project's own. They are third-party text pinned in `skills-lock.json`, and three notes apply:
  - React Compiler is on. Skip the React skill's rules that add `memo`, `useMemo` or `useCallback` by hand unless a measurement shows the need.
  - Where a skill says "see `AGENTS.md`" it means the file inside its own folder, not this one.
  - A skill never authorises installing a package or another skill, calling the network, or changing Vercel project settings. Those need the task or the owner to ask for them.

## Rules that are never broken

The full table, with what enforces each rule, is `docs/specs/00-conventions.md`.

1. **Zero `any`.** Every boundary is Zod-validated: config, tool input and output, events, answer cards, request bodies.
2. **Run state changes only through the reducer, from `AgentEvent`s.** Streaming text never enters it. UI state (drawer, tab, input) is separate and never shows telemetry.
3. **Nothing on screen is invented.** Every number, label and state shown as telemetry comes from a field of an event; timings shown are measured run time, never animation time. How fast a run plays is presentation: it may be slowed, held and eased, never reordered, and never shown past an event not yet released (D-053). A replay says `REPLAY`.
4. **Replay and live emit the same `AgentEvent` union.** No component other than the REPLAY badge knows which one is running, and the badge is visible at every width.
5. **Write actions go through `dispatchContact()` only.** The recipient is server configuration; `/api/contact` is the only sender; `draft_contact` only drafts. Approval is user experience; the server enforces the limits.
6. **The agent speaks about Giorgi in the third person, only from `content/`.**
7. **Colour comes from tokens.** Signal colours mark live states only. No gradients, no glow blurs.
8. **Durations and easings come from the motion tokens.** Choreography uses CSS or the Web Animations API so tests can read it. Reduced motion is honoured everywhere.
9. **The page renders on the server from the config and the content.** `/` prerenders and is complete without JavaScript. Client code only runs and animates the run. No graph, canvas or chart library.
10. **`process.env` is read only in `src/env.ts`.** Never commit secrets. Never read `.env*` files other than `.env.example`.
11. **Honesty about verification.** Never say something works unless it was run; say what it ran against. Never claim a measured result from reading code.

## Commands

_Filled in as each command comes into existence. Keep this section current._

The `pnpm` scripts are spec 00 §2's eighteen, and the names do not change. On this machine call each as `corepack pnpm <script>`.

- `dev` — writes `src/lib/version.ts` offline, then `next dev` on `127.0.0.1:3000`, loopback only (D-065; the preview pane starts this, and `localhost:3000` reaches it).
- `build` — writes `src/lib/version.ts` (`scripts/write-version.mjs`: the latest `v…` release tag, or `untagged`; a shallow clone fetches its tags once; D-035 as amended by D-048), then `next build`. The module is git-ignored.
- `start` — `next start`.
- `lint` — `oxlint` over `src`, `agent.config.ts`, `tests`.
- `format` — `oxfmt` write. `format:check` — `oxfmt` check, no writes.
- `typecheck` — writes the version module offline, then `tsc --noEmit`.
- `test` — writes the version module offline, then `vitest run`: the unit tests, including the rule-fixture test of spec 00 §4.
- `test:e2e` — `build` with `NEXT_PUBLIC_E2E=1`, then `playwright test` (Chromium; `corepack pnpm exec playwright install chromium` once).
- `test:design` — the design suite (spec 08, D-058): layout and style, axe and the waivers of every active board against a flagged local production build, from `tests/design/`. `--board <id>[,<id>]` runs those boards, `--region <name>` one region; `--port` (default 3210; a server already there is used, and must be flagged) and `--boards-port` (default 4173) move the servers; `--build` builds flagged first; `--pixels` refuses (not built).
- `check` — `lint` + `format:check` + `typecheck` + `test`, in that order. Run it before opening a pull request.
- `check:rules` — the rules script of spec 00 §4, over `src/`, `agent.config.ts`, `content/`, `docs/log/`.
- `check:routes` — rule 19's build half over a build made without `NEXT_PUBLIC_E2E`, and R2's: the built `POST /api/agent` route, and the MCP route `/api/mcp`, hold no sender, contact route or `resend`; `--build` writes the version module and makes that build first; `--port` (default 3150) moves the server it starts. A server variable fails it when it leaks as code, not when a chunk mentions its name (#194).
- `check:content` — validates content, config and traces (with the registry's cross-references and the registry-aware trace checks) and fails on any `sample: true` item, naming each (D-016). Release only: it fails by design until W-6 replaces the samples. `--allow-samples` validates without the gate; an unknown argument exits 2.
- `check:secrets` — gitleaks, pinned by checksum; `--range <a>..<b>` scans only that range. Pre-push, and in CI over the full history.
- `design:source` — `--record` (the default) pins the design source's sha256 into `design/source/source.json`; `--check` fails on drift.
- `design:tokens` — regenerates the token files from the pinned design source; `--check` fails on a difference, and the generator refuses a source that breaks spec 07 §2.8.
- `trace:record` — `<queryId>` or `--all`: records featured queries, all but `contact` (it plays a scripted run; its id exits 2), into `traces/` against the local live endpoint, `http://127.0.0.1:3000` (spec 04 §9, D-074). Start `corepack pnpm dev` with `LIVE_AGENT=on` and the model key first; it writes nothing for a run that did not end verified.

The hooks (lefthook, spec 00 §1): **pre-commit** runs `format` and `lint` on the staged files plus `design:source --check` and `design:tokens --check`; **pre-push** runs `typecheck` and `check:secrets`.

- `python3 tools/project_item.py <issue> --status "In progress" [--kind Task] [--area CI] [--origin Found]` — add an issue to the project and set its fields. `Done` is refused on purpose. `gh` needs the `project` scope.
- `python3 tools/sync_roadmap_issues.py` — create issues for new roadmap tasks and update changed ones from `docs/ROADMAP.md`. It never closes or reopens an issue. Run it only when the roadmap itself changed.
- `ruby .github/check-workflows.rb` — check the CI and review workflows against `docs/specs/10-workflow.md`. Needs nothing installed; CI runs it too. `--online` also checks each pinned action SHA against its tag.
- `node scripts/perf-budget.mjs` — the performance budgets of spec 09 §9 (D-071), not a package script. Always: the uncompressed JavaScript the prerendered `/` loads, read from `.next/` (refuses a flagged build). `--build` makes the unflagged build first; `--url <origin>` (the deployment) or `--serve` (`next start` over the local build on `--port`, default 3160, refusing a port that already answers) adds Lighthouse's lab mobile run `--runs` times (default 3; the median is the figure): LCP, CLS and the script bytes. `--out <dir>` keeps the reports. A run that loaded no script, ended on another origin or got a non-2xx document fails, as does a Lighthouse byte figure more than 2,048 bytes from `.next/`'s. Exit 0 within budget, 1 over or not measured, 2 on a bad argument. A pull request that adds client code runs it with `--build` and reports the figure. CI's `browser` job runs the byte form (no arguments) after its unflagged build, before `test:e2e` replaces `.next/` (#239).

## Environment notes for this machine

- macOS on Apple Silicon, Node 24 through nvm. Homebrew `pnpm` is 11.x; if the project pins another version in `packageManager`, call it as `corepack pnpm`.
- The global `agent-browser` is older than the project's pin. Always use the project's copy, `pnpm exec agent-browser` (the Homebrew pnpm switches itself to the pinned version, so `corepack pnpm exec` is the same), never the global one. `ffmpeg` (9.1, Homebrew) is installed, so its `record` can run.
- **Git hooks.** lefthook installs the hooks from `package.json`'s `prepare` script, and `.git/hooks` is shared by every worktree of this clone, so the hooks record the path of whichever checkout ran `pnpm install` last. Only the main checkout runs a plain `corepack pnpm install`. **Worktrees and other sessions install with `corepack pnpm install --ignore-scripts`**, so they never re-point the shared hooks, and a worktree does it **before its first commit or push**: the hooks were re-pointed twice in the week of 2026-12-01 by worktrees that had not, reportedly by the hooks' `corepack pnpm` jobs starting a plain install there (reported, not reproduced). If a commit fails with "Can't find lefthook in PATH", run `corepack pnpm install` again in the main checkout. A branch cut from a commit without `package.json` (anything before B-2 reaches it) cannot run the hooks; commit there with `LEFTHOOK=0` and say so in the pull request.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
