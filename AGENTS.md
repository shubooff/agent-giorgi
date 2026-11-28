<!-- `next dev` writes its own block (BEGIN:nextjs-agent-rules … END:nextjs-agent-rules) at the top of this file once the app is scaffolded. Commit it; do not remove it. -->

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

- `python3 tools/project_item.py <issue> --status "In progress" [--kind Task] [--area CI]` — add an issue to the project and set its fields. `Done` is refused on purpose. `gh` needs the `project` scope.
- `python3 tools/sync_roadmap_issues.py` — create issues for new roadmap tasks and update changed ones from `docs/ROADMAP.md`. It never closes or reopens an issue. Run it only when the roadmap itself changed.
- `ruby .github/check-workflows.rb` — check the CI and review workflows against `docs/specs/10-workflow.md`. Needs nothing installed; CI runs it too. `--online` also checks each pinned action SHA against its tag.

## Environment notes for this machine

- macOS on Apple Silicon, Node 24 through nvm. Homebrew `pnpm` is 11.x; if the project pins another version in `packageManager`, call it as `corepack pnpm`.
- The global `agent-browser` is older than the project's pin. Always use `pnpm exec agent-browser`.
