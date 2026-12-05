# agent://giorgi-shubitidze

An engineering portfolio built as an observable agent. It answers one question about Giorgi Shubitidze from his content, and shows how: the context it was given, the gate that screened the question, its loop (Plan, Call, Read, Answer), every tool call on a timeline, and the answer as cards in a drawer, beside the trace, the MCP tab and a colophon. Machines get the same content without the screen.

Live: <https://agent-giorgi.vercel.app>. Next.js 16 on Vercel.

The site plays recorded runs; a recorded run is labelled `REPLAY`. While the content is still placeholder, items are marked `SAMPLE`.

## For machines

- **MCP server** at `/api/mcp`, read-only, four tools: `get_about`, `get_skills`, `get_projects`, `get_roles`. Contact is never exposed. To add it to Claude Code, run the command the drawer's MCP tab prints:

  ```sh
  claude mcp add --transport http agent-giorgi https://agent-giorgi.vercel.app/api/mcp
  ```

- **`/llms.txt`**: the whole content as plain text.
- **Markdown of `/`**: send `Accept: text/markdown`.

  ```sh
  curl -H 'Accept: text/markdown' https://agent-giorgi.vercel.app/
  ```

- **`/resume`**: a plain HTML résumé.

## Run it locally

Requirements: git, Node 24 (`.nvmrc`; CI runs 24) and Corepack. Corepack ships with Node 24 but not with Node 25 or later, so on a later Node install it first (`npm install -g corepack`): `package.json`'s `engines` says `>=24`, a range that does not promise Corepack. pnpm is pinned in `package.json` (`packageManager`); `corepack pnpm` runs that exact version, so call every script through it.

```sh
git clone https://github.com/shubooff/agent-giorgi.git
cd agent-giorgi
nvm use
corepack pnpm install
corepack pnpm dev
```

`nvm use` reads `.nvmrc`; without nvm, use Node 24, or a later Node with Corepack installed as above. Open <http://localhost:3000>. The dev server listens on `127.0.0.1` only. To move it, `corepack pnpm dev --port 3520`.

The install may end with `Run "pnpm approve" to review the packages awaiting approval`: leave them unapproved. Only `lefthook` and `agent-browser` may run install scripts, and no package may add a skill ([`pnpm-workspace.yaml`](pnpm-workspace.yaml)).

No environment file is needed: the board, the drawer, `/llms.txt`, `/resume` and `/api/mcp` all work from the content in the repository. Without `NEXT_PUBLIC_SITE_ORIGIN` the MCP tab prints a note instead of the install command.

**Worktrees.** `corepack pnpm install` runs `prepare`, which installs the git hooks (lefthook) into `.git/hooks`. A fresh clone has its own `.git`, so the plain install is right. A `git worktree` shares `.git/hooks` with the clone it came from, so install there with `corepack pnpm install --ignore-scripts`, which leaves the hooks pointing at the main checkout.

### Environment variables

Every variable the code reads is listed, with a comment, in [`.env.example`](.env.example). Copy it to `.env.local` to set any. The table behind it is [spec 06 §1](docs/specs/06-hosting-and-protection.md).

| Variable | What it does |
|---|---|
| `LIVE_AGENT` | `on` lets `POST /api/agent` call the model. Off by default. |
| `ANTHROPIC_API_KEY` | The model key. Local only until live prompts open. |
| `CONTACT_TO` | The one contact recipient. Absent: contact is not configured. |
| `RESEND_API_KEY` | The mail provider's key. Absent: a labelled mock. |
| `CONTACT_SEND` | `on` sends real mail. Off by default, which answers the mock even with a key. |
| `NEXT_PUBLIC_SITE_ORIGIN` | The absolute origin the MCP tab and the metadata print. Required on a deployment. |
| `NEXT_PUBLIC_E2E` | `1` enables the test-only routes. Test runs only. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | The shared limit store (Upstash, through the Vercel Marketplace). Both or neither. Required for live mode on a deployment; absent locally, the limits are in memory. |
| `LIVE_DAILY_TOKEN_BUDGET` | Output tokens a day across all visitors, after which live mode rests. Required for live mode on a deployment. |
| `OVERRIDE_BOTID_SERVER_URL`, `RESEND_DEBUG` | Never set. While either is set, `/api/contact` refuses to send; while the first is set, `/api/agent` refuses to run. |
| `VERCEL`, `VERCEL_ENV`, `VERCEL_URL`, `NODE_ENV` | Set by Vercel and Next.js, never by hand. |

**The live agent runs only under local `next dev`** ([D-065](docs/DECISIONS.md)): `POST /api/agent` calls the model only with `LIVE_AGENT=on` and a key, under `corepack pnpm dev` with neither `VERCEL` nor `VERCEL_ENV` set, for a same-origin request from a loopback host. A deployment answers `live-off` unless it is production and holds the switch, the key, the shared store and the daily budget ([D-076](docs/DECISIONS.md)); none of those is set before milestone Y's owner step. A `.env.local` written by `vercel env pull` sets `VERCEL` and `VERCEL_ENV`, so live mode stays off locally too until those two lines are removed.

## Checks

```sh
corepack pnpm check
corepack pnpm check:rules
corepack pnpm build
```

`check` is lint, format check, typecheck and the unit tests, in that order; `check:rules` is the project's rules script; `build` writes the version module and runs `next build`. The browser and design suites (`test:e2e`, `test:design`) and the rest of the eighteen scripts are described in [spec 00 §2](docs/specs/00-conventions.md) and in [`AGENTS.md`](AGENTS.md) under "Commands". CI runs the checks a pull request needs ([spec 10](docs/specs/10-workflow.md)).

`node scripts/perf-budget.mjs --build` checks the performance budgets of [spec 09 §9](docs/specs/09-quality-and-testing.md) on an unflagged local build (the JavaScript `/` loads); `--url <deployment>` or `--serve` adds Lighthouse's lab mobile LCP and CLS. It is not a package script. CI's `browser` job runs the byte form after its unflagged build on every push; a pull request that adds client code runs it too and reports the figure.

## Where things are

| Path | What it holds |
|---|---|
| [`AGENTS.md`](AGENTS.md) | How work is done here: batches, branches, the rules that are never broken, the commands |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | The system in one document |
| [`docs/specs/`](docs/specs) | What to build and how, `00-conventions.md` to `10-workflow.md` |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Every architectural decision, `D-001` onward, and what each supersedes |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | The milestones (B, U, S, W, Y) and their tasks |
| [`docs/STATUS.md`](docs/STATUS.md) | The current batch and what waits on the owner |
| [`docs/log/`](docs/log) | One session log per piece of work: what was done, how it was verified |
| [`content/`](content), [`agent.config.ts`](agent.config.ts) | The content and the agent's configuration, validated with Zod |
| [`design/`](design) | The pinned design system and boards |

What is done lives in the GitHub issues and the project at <https://github.com/users/shubooff/projects/4>.
