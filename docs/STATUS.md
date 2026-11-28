# Status

The plan, not the progress. What is done lives in the GitHub issues of `shubooff/agent-giorgi`, in the open pull requests, and in `docs/log/`.

## Now

Milestone **M0 — Foundations**. The documents sessions work from are merged (F-1 to F-4): architecture, decisions D-001 to D-024, specs 00 to 10, the design brief, CI and the review workflow. The repository is public and `main` is protected by a ruleset (D-023, D-024).

Next, in any order: **F-5** scaffolds the application, and **F-7** produces the design system and boards from `docs/design/BRIEF.md` (the owner runs the brief).

**Batches (D-025).** The open batch is `batch/m1`: F-5, then C-1, C-2, C-3, C-4, C-5. The owner asked on 2026-11-28 for the build to be finished in two days, so tasks run in parallel wherever their files do not overlap.

Nothing is built yet: there is no `package.json`, no `node_modules` and no application code.

## How work runs

1. One issue, one branch, one pull request into the current batch branch, merged there by its author once CI is green. A batch reaches `main` as one pull request with `Closes #<n>` for each task; Claude and Copilot each review it once, when it opens. `main` accepts changes only through a pull request with the `static` and `test` checks passing. Only the owner merges into `main`.
2. A session reads this file, the issue, the spec the issue names, and the decisions that spec cites. `docs/specs/00-conventions.md` before writing code.
3. Every pull request says how it was verified. Every session adds `docs/log/YYYY-MM-DD-<slug>.md`.
4. Three check levels, named the same everywhere: **commit level** (git hooks), **pull request level** (`pnpm check`, the touched design boards, and CI), **milestone level** (the deep pass, spec 09). What CI runs on each push is the fast part of the pull request level.
5. Behaviour change updates the spec in the same pull request. Architectural change adds an entry to `docs/DECISIONS.md` naming what it supersedes.

## Next

| Milestone | What it delivers | Gate to the next |
|---|---|---|
| M0 Foundations | Docs, specs, CI, scaffold, design system | `pnpm check` and `pnpm build` pass in CI |
| M1 Contracts and content | Schemas, registry, sample content, tools, block registry | One import gives validated content by id |
| M2 Graph and shell | Layout, reducer, store, graph view, strip, dock, mobile timeline | The graph is complete in the HTML with JavaScript off |
| M3 Replay and stage | Replay player, stage, blocks, contact approval, trace view | A chip plays a fixture trace end to end by keyboard |
| M4 Agent runtime | Live endpoint, adapter, evaluator, dispatch, recorded traces | Chips play traces recorded from the model |
| M5 Machine protocols and launch | MCP, `/llms.txt`, Markdown, `/resume`, deep QA | Launch (owner) |
| M6 Public live prompts | Shared limits, live mode, abuse pass | Live prompts on (owner) |

## Waiting on the owner

1. **F-6** Vercel project linked with preview deployments; `CLAUDE_CODE_OAUTH_TOKEN` repository secret (until it is set the Claude review job fails and the fallback in spec 10, section 5 applies); Resend key.
2. Switch on "Item closed → Done" and "Pull request merged → Done" in the project's Workflows page. They cannot be set through the API.
3. Confirm the Copilot plan includes automatic code review: none appeared on pull request #54, automatically or when requested by hand.
4. In GitHub Settings → Emails, switch on "Keep my email addresses private", so merges made on github.com carry the noreply address like every other commit here.
5. **F-7** Run the design brief in Claude Design and approve the boards.
6. Two architecture questions, still open (`docs/ARCHITECTURE.md`, section 14): whether "forkable as a template" is a launch requirement, and whether the sample content may be drawn from the `M2 Next.js` decisions.
7. **P-7** Real content in place of the samples. **P-9** Launch. **L-4** Live prompts on.

## What has been verified, and how

| Claim | How |
|---|---|
| Library facts in `docs/ARCHITECTURE.md` and the specs | Read from Context7 on 2026-11-28 against the installed major. Anything that could not be checked is marked "not verified" where it is named. |
| Vendored skills carry no scripts and no injected instructions | Each file read before it was committed (`docs/HARNESS.md`, section 3). |
| Hobby plan limits for BotID, the firewall and functions | Vercel documentation, read 2026-11-28, including that the rate-limit SDK's rule is the one rate-limit rule Hobby allows, which is why the launch path uses a dashboard rule and no SDK call (spec 06, section 4). |
| CI runs on the public repository | The `static`, `test` and `browser` jobs passed on `main` on 2026-11-28 (run 46157436641). Every application step skipped itself, because there is no `package.json` yet; only the workflow validator did real work. |
| The ruleset on `main` exists | Created through the API on 2026-11-28 (id 28295549): pull request required, `static` and `test` required, no force push or deletion, Copilot review on open. That it blocks a direct push, and that Copilot reviews, are first exercised by the pull request that adds this line. |
| Everything else | Nothing is running yet, so nothing else is verified. No spec claims a measured number. |
