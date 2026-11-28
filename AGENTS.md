<!-- `next dev` writes its own block (BEGIN:nextjs-agent-rules … END:nextjs-agent-rules) at the top of this file once the app is scaffolded. Commit it; do not remove it. -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# agent://giorgi-shubitidze — project instructions

An agent-native engineering portfolio: a live, observable agent runtime where the career content is a node graph. Humans get a server-rendered graph and an artifact stage; machines get a remote MCP server, `/llms.txt` and Markdown content negotiation. Next.js 16 on Vercel.

The work spans many sessions. **`docs/` is the source of truth for what to build and how; GitHub issues are the source of truth for what is done.** Do not rely on memory of earlier sessions and do not re-decide what `docs/DECISIONS.md` settles.

## Start of every session

1. Read `docs/STATUS.md` and list the open issues of the current milestone.
2. Read the issue you are taking, the spec it names in `docs/specs/`, and the decisions that spec cites.
3. Read `docs/specs/00-conventions.md` before writing code. `docs/ARCHITECTURE.md` is the overview.
4. A task that builds or changes UI names its design boards; read them before coding (spec 08).

## End of every session

1. One issue, one branch (`<id>-<slug>`, lower case), one pull request **into the current batch branch** (`batch/<name>`, named in `docs/STATUS.md`). Its title is the issue title and its body starts with `Refs #<n>` (the batch's pull request carries the `Closes`), then **What changed**, **How it was verified** (what ran, against what), **Not verified**, **Deferred at this level**, **Open questions** — the five headings of `docs/specs/10-workflow.md` section 3, which the template already carries. When CI is green on a head that contains the batch's current head, merge it into the batch branch yourself, locally with `git merge --no-ff`, and push. Never commit to `main`. A batch reaches `main` as one pull request, reviewed once by Claude and Copilot; a session fixes what the review finds and never reviews its own work. **Only the owner merges into `main`.** Tasks touching `/api/agent`, `/api/contact` or `.github/` skip the batch: they branch from `main`, open into `main` with `Closes #<n>`, and are merged by the owner (D-025). Everything else — CI, the review fallback, what to do when a check is red — is in `docs/specs/10-workflow.md`.
2. Add a session log file `docs/log/YYYY-MM-DD-<slug>.md`: what was done and how it was verified. Never edit another entry.
3. If behaviour or design changed, update the spec in the same pull request. Anything architectural gets a new entry in `docs/DECISIONS.md` that names what it supersedes.

## Issues and the project

Every issue is in the user-owned GitHub Project at <https://github.com/users/shubooff/projects/4>. The field values live in `tools/project.json`, which both tools read, and that file is the one source: **Status** (Backlog, Todo, In progress, In review, Done), **Kind** (Task, Design, Owner, Chore, Bug), **Area** (App, Agent, Design, Content, Docs, CI, Hosting). `docs/ROADMAP.md` lists the same Kind and Area values, and `Bug` is among them (it is the kind a finding filed outside the roadmap takes). The milestone is the phase. The labels in use are `needs-owner`, `bug` and `skip-review`.

- Starting a task: set its issue to **In progress**. Opening its pull request: **In review**.
- **Done** is set by the project's workflows when the issue closes or the pull request merges. Never set it by hand or from a script.
- A bug or gap found and not fixed in this session: open the issue, then add it to the project with its Kind and Area, and Status **Todo** when it belongs to the current milestone, otherwise **Backlog**.
- New roadmap tasks: change `docs/ROADMAP.md`, then run the sync tool below. A task session does not run it.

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
- Tool approval in AI SDK 7 is `toolApproval: { <tool>: 'user-approval' }` on `streamText`, not on the tool, and the stream ends at the approval request. **This project does not use it** (D-018): `contact_dispatch` returns a draft, the adapter emits `approval-request`, and `POST /api/contact` sends after the human presses `APPROVE`. There is no resume request.
- Server streams are `result.stream`, sent with `createUIMessageStreamResponse({ stream: toUIMessageStream({ stream }) })`.
- `mcp-handler` 2 is stateless, needs no Redis, uses `server.registerTool` with a full `z.object(...)`, and is mounted at the route itself.
- Next.js 16 renamed `middleware.ts` to `proxy.ts`. This project needs neither (see `docs/ARCHITECTURE.md`, section 9).
- The original spec's React Flow canvas was replaced by our own HTML and SVG graph view (D-012). Do not add `@xyflow/react`.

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

1. **Zero `any`.** Every boundary is Zod-validated: config, tool input and output, trace events, UI blocks, request bodies.
2. **The graph store changes only through the reducer, from `AgentEvent`s.** Streaming text never enters graph state.
3. **Nothing on screen is invented.** Every number, label and state shown as telemetry comes from a field of an event. A replay says `REPLAY`.
4. **Replay and live emit the same `AgentEvent` union.** No component other than the mode badge knows which one is running.
5. **Write actions go through `dispatchContact()` only.** The recipient is server configuration. On-graph approval is user experience; the server enforces the limits.
6. **The agent speaks about Giorgi in the third person, only from `content/`.**
7. **Colour comes from tokens.** Signal colours mark live states only. No gradients, no glow blurs.
8. **Durations and easings come from the motion tokens.** Choreography uses CSS or the Web Animations API so tests can read it. Reduced motion is honoured everywhere.
9. **The graph and the mobile timeline render on the server from `layout.ts` and the config.** Client code only animates state. No graph library (D-012).
10. **`process.env` is read only in `src/env.ts`.** Never commit secrets. Never read `.env*` files other than `.env.example`.
11. **Honesty about verification.** Never say something works unless it was run; say what it ran against. Never claim a measured result from reading code.

## Commands

_Filled in as each command comes into existence. Keep this section current._

The eighteen `pnpm` scripts are the whole set (spec 00, section 2); the names do not change. On this
machine prefer `corepack pnpm <script>`: Corepack ships with Node 24 and always runs the version
`packageManager` pins. A bare `pnpm` also works — the Homebrew pnpm 11.25.0 self-switches to the
pinned 12.23.0 — but it first prints a `[WARN] … not recognized … "permissions"` from its own
older settings schema, which describes that launcher and not the install (see `pnpm-workspace.yaml`).
No composed script nests a package-manager call: `check` chains its four steps with `node --run`, so
it behaves the same under either invocation.

- `pnpm dev` — `next dev` on port 3000. The preview pane (`.claude/launch.json`) starts this.
- `pnpm build` — `next build`. `/` must prerender; a dynamic `/` fails the build (rule 9).
- `pnpm start` — `next start`, the production server over the last build.
- `pnpm lint` — oxlint over `src`, `agent.config.ts` and `tests`, configured in `.oxlintrc.json`.
- `pnpm format` — oxfmt, writing. It skips `docs/`, `.claude/` and Markdown (`.oxfmtrc.json`).
- `pnpm format:check` — oxfmt, no writes.
- `pnpm typecheck` — `tsc --noEmit` over the project. Also the pre-push hook.
- `pnpm test` — `vitest run` over `tests/unit/`.
- `pnpm test:e2e` — `next build` with `NEXT_PUBLIC_E2E=1`, then `playwright test` over
  `tests/e2e/`, Chromium only, against that local production build. It builds itself, because the
  test-only routes exist only in a build made with the flag; Playwright starts and stops the
  server. It leaves `.next` holding a flagged build, so run `pnpm build` again before looking at
  the production shape of the application.
- `pnpm test:design` — the design suite (spec 08). `--board <id>`, `--region <name>`. **Stub**: no
  boards yet (F-7 pins them, G-4 runs the first one).
- `pnpm check` — `lint`, `format:check`, `typecheck`, `test`, in that order, each through
  `node --run` so no nested `pnpm` has to resolve. The gate before a pull request.
- `pnpm check:rules` — `scripts/check-rules.mjs`. Today it enforces rules 2, 4, 5, 7, 9, 10, 11, 15, 16, 18, 19 and 22;
  the parser-backed rules arrive with the code they guard (see the script's header).
  `--root <dir>` scans another tree, which is how `tests/unit/rules.test.ts` runs it over the
  fixtures of `tests/fixtures/rules/`. A repository-wide run skips that folder: every file in it is
  deliberately wrong.
- `pnpm check:routes` — rule 19's build half: `/e2e/states` answers 404, `NEXT_PUBLIC_E2E` is not
  inlined as on, and no marker from the page reaches `.next/static/`, all over a build made
  **without** the flag. `--build` makes that build first; without it the existing `.next` is used.
  It refuses to run with `NEXT_PUBLIC_E2E` set, because `pnpm test:e2e` leaves a flagged build
  behind.
- `pnpm check:content` — content, config and trace validation: parses `agent.config.ts`, every
  `content/**/*.ts` and every `traces/*.json` through the real schemas and runs the registry's
  cross-reference checks. It is **also the launch gate** and exits non-zero while any item carries
  `sample: true`, which it is meant to do until P-7 (D-016). `--allow-samples` validates without
  the gate, which is the form to use at the pull request level. Release only: it is in no composed
  script and in no CI job.
- `pnpm check:secrets` — gitleaks, pinned by version and sha256, cached in `.cache/gitleaks/`. Full
  history by default; `--range <a>..<b>` for the pushed range, which the pre-push hook passes.
- `pnpm design:source` — write `design/source/source.json` from the pinned files; `--check` fails
  when one no longer matches its sha256 (spec 08 section 2). The design system is pinned; the
  canvas, the board manifest and the waiver checks arrive with F-7.
- `pnpm design:tokens` — regenerate `src/app/tokens.css` and `src/lib/motion/tokens.ts` from
  `design/source/design-system/tokens.json`; `--check` fails when either has drifted. Never edit
  either file by hand: change the design system and run this.
- `pnpm trace:record <queryId>` — record one featured query from the live endpoint into `traces/`
  (spec 04 §9). `--server <origin>` / `--port <n>` for another server, `--no-start` to refuse to
  start one. It needs `LIVE_AGENT=on` and `ANTHROPIC_API_KEY` where the server reads them, and it
  reports which variable to set rather than reading `.env.local`. Costs model tokens.
- `pnpm exec lefthook run pre-commit` / `pre-push` — run a hook stage by hand. `lefthook.yml` holds
  both: pre-commit formats and lints the staged files and runs the two design `--check` jobs
  (spec 08 §5.5), pre-push runs `typecheck` and `check:secrets`.
- `python3 tools/project_item.py <issue> --status "In progress" [--kind Task] [--area CI]` — add an issue to the project and set its fields. `Done` is refused on purpose. `gh` needs the `project` scope.
- `python3 tools/sync_roadmap_issues.py` — create issues for new roadmap tasks and update changed ones from `docs/ROADMAP.md`. It never closes or reopens an issue. Run it only when the roadmap itself changed.
- `ruby .github/check-workflows.rb` — check the CI and review workflows against `docs/specs/10-workflow.md`. Needs nothing installed; CI runs it too. `--online` also checks each pinned action SHA against its tag.

## Environment notes for this machine

- macOS on Apple Silicon, Node 24 through nvm. Homebrew `pnpm` is 11.x; if the project pins another version in `packageManager`, call it as `corepack pnpm`.
- The global `agent-browser` is older than the project's pin. Always use `pnpm exec agent-browser`.
