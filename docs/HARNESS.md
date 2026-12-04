# Harness

> What a Claude session has at hand in this repository, why, and what is still waiting on the owner.

The harness has one job: a session that opens this repository cold should be able to look up current APIs, run the app, see it, and check its own work without the owner explaining anything. It is deliberately much smaller than the one in `M2 Next.js`; section 5 says what was borrowed and what was left out.

## 1. Components

| Component | What it is for | How it is wired | Status |
|---|---|---|---|
| `AGENTS.md` (+ `CLAUDE.md` importing it) | Session start and end routine, the never-broken rules, the "newer than training data" table | Repository root. Kept under about 100 lines; detail lives in `docs/` | Drafted |
| Next.js bundled docs | Version-exact Next.js 16 documentation | `node_modules/next/dist/docs/`; `next dev` adds its own block to `AGENTS.md` | In use |
| Context7 | Current docs for AI SDK 7, `mcp-handler`, `motion`, Zod, Tailwind, Zustand | `.mcp.json`, hosted endpoint, no key needed for light use | Drafted |
| next-devtools MCP | Build errors, runtime errors, routes and logs from the running dev server | `.mcp.json`, `next-devtools-mcp` pinned to 0.4.0 | Drafted |
| agent-browser | Drive the app: snapshot, click, screenshot, `diff url`, `diff screenshot`, `set media reduced-motion`, `record`, `react renders`, `vitals`, `a11y` | Dev dependency, called as `corepack pnpm exec agent-browser`. Its skills ship inside the CLI (`skills get core --full`, `skills get dogfood`). `record` needs `ffmpeg`: 9.1 from Homebrew is installed (its `doctor` passes, 2026-12-05) | In use |
| Preview pane | The owner watches the same dev server the session uses | `.claude/launch.json` | Drafted |
| Vercel skills | React and Next.js performance rules, composition patterns, web interface guidelines, BotID, CDN caching | Vendored into `.claude/skills/`, pinned in `skills-lock.json`, provenance in `.claude/skills/SOURCES.md` (section 3) | Done |
| Vercel platform | Deployments, logs, environment variables | Vercel CLI as `pnpm dlx vercel` after the owner's `vercel login`; the GitHub integration builds previews | The integration deploys (its `Vercel` status is on every commit of `main`); the CLI waits on the owner |
| Project skills | `design-check` (compare a region with its board), `qa-pass` (the milestone deep pass) | `.claude/skills/`. Both were rewritten for v18: `design-check` in B-6, with the 24 boards (its `agent-browser` commands are not yet run against a v19 page, and it says so), and `qa-pass`, run and corrected by U-14; W-7 brings it in line with the final board | In use |
| Git hooks | Format and lint staged files on commit; type-check and secret scan on push (spec 00 §1) | `lefthook.yml`, installed by `prepare` from the main checkout; a worktree installs with `--ignore-scripts` before its first commit (spec 10 §2) | In use |
| `.claude/settings.json` | Deny rules only: sessions cannot read `.env`, `.env.local`, `.env.*.local` | Repository | Drafted |

## 2. Which tool answers which question

- "What is the current API for X?" Next.js: the bundled docs. Everything else: Context7 with the installed major as `version`. If Context7 has no index for that major, read the package's own `README`, `CHANGELOG` and types.
- "Why is the dev server failing?" next-devtools MCP first, then the terminal.
- "Does it look and behave right?" agent-browser against `pnpm dev` for a quick look; the Playwright suites for anything that must stay true (step 6).
- "Does it match the design?" `pnpm test:design --board <id>` (the suite, spec 08), and the `design-check` skill for what the suite does not read (step 5).
- "Is it deployed and healthy?" Vercel CLI.

## 3. Vendored skills

Third-party instruction files that sessions follow, so each was downloaded at a pinned commit and read before being kept (2026-11-28, owner approved the download). The review found no scripts, nothing that edits agent settings, and no injected instructions in any of them.

| Skill | From | Why it is here |
|---|---|---|
| `vercel-react-best-practices` | `vercel-labs/agent-skills` (MIT) | 70 React and Next.js performance rules |
| `vercel-composition-patterns` | `vercel-labs/agent-skills` (MIT) | Component API and composition rules, React 19 aware |
| `web-design-guidelines` | `vercel-labs/agent-skills` | Interface review checklist; its rules file is vendored and hash-pinned, not fetched |
| `botid` | `vercel/vercel-plugin` | The contact endpoint's bot check |
| `cdn-caching` | `vercel/vercel-plugin` | Cache headers and `Vary` for the Markdown negotiation |

Downloaded, reviewed and removed: `ai-sdk` (documents version 6 and fetches a model list at run time), `vercel-firewall` (changes the production firewall from the CLI) and `vercel-functions` (changes project environment variables). Reasons are in `.claude/skills/SOURCES.md`, with the commits and the licence note for launch. `AGENTS.md` carries the three standing notes on how sessions use the kept skills.

To add or update one: `npx -y skills add <repo> --skill <name> --agent claude-code --copy -y` (repeat `--skill` for several), then read every changed file before committing.

## 4. Waiting on the owner

1. `vercel login`, then link the project (after the repository exists).
2. For the review workflow (step 7): `claude setup-token` in iTerm and save it as the `CLAUDE_CODE_OAUTH_TOKEN` repository secret, as in `M2 Next.js`.
3. Optional permission allowlist. A session may not loosen its own permissions, so this is the owner's edit to `.claude/settings.json`. Suggested entries once the scripts exist: `Bash(pnpm lint)`, `Bash(pnpm typecheck)`, `Bash(pnpm test:*)`, `Bash(pnpm build)`, `Bash(pnpm exec agent-browser:*)`, `Bash(gh issue view:*)`, `Bash(gh pr view:*)`.

## 5. Borrowed from `M2 Next.js`, and left behind

Borrowed, because they were cheap and held up:

- `docs/` as the memory between sessions, issues as the record of what is done.
- A rules table where every rule names what enforces it (lint, script, types, test, or review by hand).
- Session log as one file per entry, so parallel pull requests never conflict.
- Decisions as numbered entries that name what they supersede.
- "Expected fail" as a state in data: an unbuilt design region runs as a test that is expected to fail, and the pull request that builds it must flip it.
- Motion checked by reading `document.getAnimations()` against the tokens, and reduced motion checked by running the same interaction again.
- Claude review once per pull request (opened, reopened, ready for review), never per push.
- Three check levels: commit, pull request, milestone.

Left behind, because they caused the cost:

- Ninety-two boards with a byte-exact reference export and a 0.1 % pixel gate. This project has twenty-four boards (eight states at three widths, D-032), and compares layout and computed styles first (those do not differ between macOS and Linux).
- A Docker browser pinned by digest for every local run. Pixel comparison here runs only in CI, where the browser is always the same Linux Chromium.
- Local checks standing in for CI as the normal case. This repository is public (D-023), where GitHub Actions minutes on standard runners are not metered, so CI is the gate and local runs are for speed. If Actions cannot run, the fallback is the local check plus `/code-review` in a separate session.
- A 38 KB `CLAUDE.md`. Here it stays short and points to `docs/`.
- A release check of over an hour run by a script. Here the deep pass is a session at the end of a milestone (step 6).
