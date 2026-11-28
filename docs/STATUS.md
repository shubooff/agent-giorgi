# Status

The plan, not the progress. What is done lives in the GitHub issues of `shubooff/agent-giorgi`, in the open pull requests, and in `docs/log/`.

## Now

Milestone **M0 — Foundations**. The documents sessions work from are merged (F-1 to F-4): architecture, decisions D-001 to D-026, specs 00 to 11, the design brief, CI and the review workflow. The repository is public and `main` is protected by a ruleset (D-023, D-024).

**The design is version 2 (D-026).** The owner looked at the first design, asked for "more complex in general, and canvas style where the view follows the request from the agent to nodes and back", and chose four additions. Three interactive prototypes of the result were built and tried, and the camera was rejected in each: "camera jumps right and left, should be smoother", then "the camera moves left and right and also crazy fast and it's kinda hard to follow". So: a world of twenty-eight nodes in seven zones, small enough (1600 × 1050) that **the camera does not move during a run at all** — the agent is pinned, the one automatic move is the stage shift, and what follows the request is the run itself; a pacer between the event source and the reducer; an explorable graph with an inspector; three more blocks; an opening sequence; a command palette and a reading view. **`docs/specs/11-world-and-camera.md` is the design**; specs 02, 03, 04, 07, 08 and 09 were amended to match and what version 1 said that is now false was removed. The world's coordinates live in `layout.ts` (G-2 built it), not in the spec, which states the constraints instead: the whole world in view at the idle zoom, and no text below about 9 px.

Next, in any order: **F-5** scaffolds the application, and **F-7** produces the design system and boards from `docs/design/BRIEF.md` (the owner runs the brief). F-7 now also owes boards for the seven surfaces version 2 adds, which have none.

**Batches (D-025).** The open batch is `batch/m1`: **F-5**, then **C-1** schemas, **C-2** config and content registry, **C-3** sample content, **C-4** tools and block registry, **C-5** the launch gate for sample content, and **D-026** (this design fold: spec 11, the amended specs, the design system's new tokens and components, and the roadmap). The owner asked on 2026-11-28 for the build to be finished in two days, so tasks run in parallel wherever their files do not overlap.

Version 2 adds six tasks to the roadmap: **G-11** camera and minimap, **G-12** explorable graph and inspector, **G-13** opening sequence, **G-14** command palette (all M2), **R-7** the three new blocks and **R-8** the reading view (M3). Each is separately shippable, and the site is complete and honest without any of them — which is the hedge against the two-day target (D-026, "Known limits").

Nothing is rendered yet: the schemas, the config, the registry and the sample content exist, and there is no graph, no camera and no stage.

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
| M2 Graph and shell | Layout, reducer, store, world view, camera and minimap, strip, dock, mobile timeline, inspector, opening sequence, palette | The world is complete in the HTML with JavaScript off, and the camera is smooth by spec 09's check 4 |
| M3 Replay and stage | Replay player, pacer, stage, eight blocks, contact approval, trace view, reading view | A chip plays a fixture trace end to end by keyboard, in about 10.7 seconds |
| M4 Agent runtime | Live endpoint, adapter, evaluator, dispatch, recorded traces | Chips play traces recorded from the model |
| M5 Machine protocols and launch | MCP, `/llms.txt`, Markdown, `/resume`, deep QA | Launch (owner) |
| M6 Public live prompts | Shared limits, live mode, abuse pass | Live prompts on (owner) |

## Waiting on the owner

1. **F-6** Vercel project linked with preview deployments; `CLAUDE_CODE_OAUTH_TOKEN` repository secret (until it is set the Claude review job fails and the fallback in spec 10, section 5 applies); Resend key.
2. Switch on "Item closed → Done" and "Pull request merged → Done" in the project's Workflows page. They cannot be set through the API.
3. Confirm the Copilot plan includes automatic code review: none appeared on pull request #54, automatically or when requested by hand.
4. In GitHub Settings → Emails, switch on "Keep my email addresses private", so merges made on github.com carry the noreply address like every other commit here.
5. **F-7** Run the design brief in Claude Design and approve the boards — now including boards for the seven surfaces of D-026 that have none (spec 09, section 7.2).
6. Nothing. Every number the design needed is pinned: the camera spring (16 / 8 / 1), the pacer's costs and the world's coordinates all came from the final prototype.
7. Two architecture questions, still open (`docs/ARCHITECTURE.md`, section 14): whether "forkable as a template" is a launch requirement, and whether the sample content may be drawn from the `M2 Next.js` decisions.
8. **P-7** Real content in place of the samples. **P-9** Launch. **L-4** Live prompts on.

## What has been verified, and how

| Claim | How |
|---|---|
| Library facts in `docs/ARCHITECTURE.md` and the specs | Read from Context7 on 2026-11-28 against the installed major. Anything that could not be checked is marked "not verified" where it is named. |
| Vendored skills carry no scripts and no injected instructions | Each file read before it was committed (`docs/HARNESS.md`, section 3). |
| Hobby plan limits for BotID, the firewall and functions | Vercel documentation, read 2026-11-28, including that the rate-limit SDK's rule is the one rate-limit rule Hobby allows, which is why the launch path uses a dashboard rule and no SDK call (spec 06, section 4). |
| CI runs on the public repository | The `static`, `test` and `browser` jobs passed on `main` on 2026-11-28 (run 46157436641). Every application step skipped itself, because there is no `package.json` yet; only the workflow validator did real work. |
| The ruleset on `main` exists | Created through the API on 2026-11-28 (id 28295549): pull request required, `static` and `test` required, no force push or deletion, Copilot review on open. That it blocks a direct push, and that Copilot reviews, are first exercised by the pull request that adds this line. |
| The world's node sizes and the pacer's costs | Read from the final prototype's own source on 2026-11-28, not from a report: every size token, every choreography cost and every designed run length was recomputed from that source and matched (10.7 s, 10.5 s, 9.0 s, 4.5 s). |
| The world's coordinates | **Fixed only in `layout.ts`** (G-2), from the final prototype. Spec 11 section 2.2 states the constraints instead; the one this fold adds — the whole world in view at the idle zoom with the telemetry line at or above 9 px — has **not** been asserted by a test yet. No coordinate has been checked against a rendered page. |
| The camera in spec 11 | Written from the final prototype and the ruling that followed three rejected versions. Its spring (16 / 8 / 1) is read from that source; **the two zoom figures (0.834 and 0.766) and the 9.18 px text size are quoted from it, not re-derived** — an independent reconstruction of the viewport arithmetic gave 0.766 for the all-node box and did not reproduce 0.834, so the spec attributes them rather than claiming them. Nothing in the camera has been run. |
| Everything else | Nothing is running yet, so nothing else is verified. No spec claims a measured number. |
