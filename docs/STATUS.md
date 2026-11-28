# Status

The plan, not the progress. What is done lives in the GitHub issues of `shubooff/agent-giorgi`, in the open pull requests, and in `docs/log/`.

## Now

Milestone **M0 — Foundations**. The documents sessions work from are merged (F-1 to F-4): architecture, decisions D-001 to D-026, specs 00 to 11, the design brief, CI and the review workflow. The repository is public and `main` is protected by a ruleset (D-023, D-024).

**The design is version 2 (D-026).** The owner looked at the first design, asked for "more complex in general, and canvas style where the view follows the request from the agent to nodes and back", and chose four additions. Three interactive prototypes of the result were built and tried, and the camera was rejected in each: "camera jumps right and left, should be smoother", then "the camera moves left and right and also crazy fast and it's kinda hard to follow". So: a world of twenty-eight nodes in seven zones, small enough (1600 × 1050) that **the camera does not move during a run at all** — the agent is pinned, the one automatic move is the stage shift, and what follows the request is the run itself; a pacer between the event source and the reducer; an explorable graph with an inspector; three more blocks; an opening sequence; a command palette and a reading view. **`docs/specs/11-world-and-camera.md` is the design**; specs 02, 03, 04, 07, 08 and 09 were amended to match and what version 1 said that is now false was removed. The world's coordinates live in `layout.ts` (G-2 built it), not in the spec, which states the constraints instead: the whole world in view at the idle zoom, and no text below about 9 px.

### Paused on 2026-11-28, mid-build. Resume here.

The owner paused the build. Everything is pushed; nothing lives only on a laptop. **Read `docs/log/2026-11-28-pause-handoff.md` first**: it has the state of every branch, what each open pull request still needs, and the order to resume in. The rulings made during the build that are not yet in every spec are in `docs/research/01-rulings-spec-reconciliation.md` and `docs/research/02-rulings-prototype-and-audit.md` (P1 to P20; later ones win), the design audit is `docs/research/03-prototype-design-audit.md`, and the interactive prototype's source is `design/prototype/`.

**In `batch/m1` (green, not yet in `main`):** the scaffold (F-5), schemas, config and registry, sample content, tools and block registry, launch gate (C-1 to C-5), tokens and global styles (G-1), the page frame, top strip and dock (G-7, G-8), the reducer, store, replay player and pacer (G-3, R-1), the world's layout, the server-rendered graph view and every node kind (G-2, G-4, G-5), the fixes from the batch's first independent review, the version 2 specs (D-026), and the Vercel build and deployment-limit configuration. The dock's chips play runs through the graph's nodes. There is no motion yet, no camera, no stage in the batch, and no mobile timeline.

**Open, in the order to pick them up:**

1. **#85 R-2 stage, #87 R-3 blocks, #90 R-4 contact (draft).** A chain: each is stacked on the one before. All three conflict with `batch/m1`, which is why they have no CI runs; merge the batch into #85 first. #90 has four failing browser tests for one reason, now ruled on (handoff note, "Rulings made at the pause").
2. **#88 the agent runtime (draft, into `main`, stacked on the batch).** An independent security review found four required fixes and six lesser ones and was cut short; its comment lists what it did not cover. Fix, finish the review, and only then is it mergeable.
3. **Not started:** G-6 run choreography (packets are causal: P9), G-11 the stage shift, pan, zoom and minimap (P10, P19, P20), G-9 mobile timeline, G-10 idle heartbeat, G-12 inspector, G-13 opening sequence, G-14 palette, R-5 trace view, R-6 accessible run log, R-8 reading view, P-1 to P-4 machine protocols and the résumé page, A-7.
4. **Then:** an independent review of everything in `batch/m1` since commit `23ddfab` (the first review covered the batch up to there), the batch pull request #68 with its `Closes` list, and the merge into `main`.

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

1. Add `CONTACT_TO=<the owner's address>` to `.env.local` and to the Vercel project. Without it the contact endpoint cannot deliver (the Resend key itself was accepted on 2026-11-28) and, until #88's fix lands, `/api/agent` answers with a server error.
2. Vercel hit the Hobby plan's daily deployment limit on 2026-11-28; previews resume about a day later. From `batch/m1` onward only `main` and `batch/*` branches deploy. Previews sit behind Vercel sign-in unless the owner switches off Vercel Authentication for previews.
3. Switch on "Item closed → Done" and "Pull request merged → Done" in the project's Workflows page. They cannot be set through the API.
4. The Copilot plan: no automatic review appeared on a pull request. The Claude review secret is not set (the owner: "dont have secret for now"), so batches are reviewed by a separate session.
5. Real content in place of the samples (P-7), including the stack matrix, which is a guess; whether the samples may draw on the `M2 Next.js` decisions; and whether "forkable as a template" is a launch requirement.
6. A look at the design system artifact and the boards. The design system artifact on claude.ai is behind the repository's pinned copy (`design/source/design-system/`); republish it from there. The first canvas of boards predates version 2.
7. **P-9** Launch. **L-4** Live prompts on.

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
