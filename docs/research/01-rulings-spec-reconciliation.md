# Orchestrator's rulings for pull requests #49–#52 (2026-11-28)

These settle the open questions and the two reviews. Precedence when sources disagree: **these rulings > the technical review comment > the consistency review comment > your draft.** Known overrides are listed at the end.

## Names and ownership

R1. **Attributes tests may read** are defined once, in spec 02, section "Attributes tests may read". Specs 03, 07, 08, 09 and both skills cite it and use exactly: `data-node-id`, `data-kind` (agent, memory, tool, evaluator), `data-status`, `data-phase` (on the agent node), `data-telemetry`, `data-edge-id`, `data-mode` (app root: human, trace, mcp), `data-source` (app root: replay, live), `data-run` (app root: idle, running, awaiting-approval, finished), `data-stage` (stage root: closed, open), `data-chip-id`, `data-region` (design regions), `data-part` (a named element inside a region that has no accessible name, for example a telemetry line or a caption).
R2. **Scripts** are defined once, in spec 00: `dev`, `build`, `start`, `lint`, `format`, `format:check`, `typecheck`, `test`, `test:e2e`, `test:design`, `check` (lint + format:check + typecheck + test), `check:rules`, `check:content`, `check:secrets`, `design:source`, `design:tokens`, `trace:record`. No other script is assumed anywhere.
R3. **Levels**: "commit level", "pull request level", "milestone level". What CI runs per push is "the fast part of the pull request level".
R4. **Statuses per node kind** (spec 01 defines, spec 02's reducer uses, 07 and 09 follow): memory `idle | active | done | error`; tool `idle | active | done | error | awaiting-approval | denied`; evaluator `idle | verified | failed | ungrounded`. Agent phases: `IDLE, PLANNING, ROUTING, SYNTHESIZING, AWAITING_APPROVAL, VERIFIED, FAILED, ERROR`.
R5. **Fixtures** are owned by spec 03 §7: one table of fixture names, what each covers, and its event indexes. Names: `adr-run`, `stack-run`, `harness-run`, `contact-run`, `eval-fail-run`, `tool-error-run`. `pause` takes an event index or `last`. Specs 08 and 09 use these names only.
R6. **Test-only routes**, present only when `NEXT_PUBLIC_E2E=1`, owned by spec 03: `/?fixture=<name>&pause=<index|last>` and `/e2e/states` (every node, block, top strip and dock state, for sheets N1–N3). They never exist on a production or preview deployment, so nothing at any level may rely on them there: fixture states are checked against a local production build (`next build && next start` with the flag).
R7. **Tokens** are defined once, in spec 07 §2, and the brief lists the same names. Add a size group: `stage-w` 520 px, `contact-panel-h` (the approve/deny panel), node sizes. Spec 02 and 03 use only names spec 07 defines; spec 07 adds whichever of spec 02's names it lacks or spec 02 switches to spec 07's. Packet duration is one fixed token, not scaled by edge length.
R8. **Five UI blocks**: ADR card, topology card, stack matrix, contact card, `repo-card`.

## Behaviour

R9. **Contact on the live path is draft, then approve (D-018; replaces the SDK pause-and-resume design).**
  - `/api/agent` accepts only `{ prompt }`. No message history, no `useChat`, no `@ai-sdk/react`, no `toolApproval`. This supersedes the earlier ruling to merge the UI message stream.
  - The response is a stream of `AgentEvent`s and nothing else (one JSON event per line or per SSE data line; spec 04 picks and specifies one). The client parses each with Zod.
  - The `contact_dispatch` tool never sends. Its `execute` validates the model's draft and returns it. The adapter then emits `approval-request` with the draft.
  - Sending is always `POST /api/contact`, called by the browser when the human presses `APPROVE`, with the form as the human left it. So BotID and the one WAF rate-limit rule protect the only endpoint that can send, on both the replay and the live path.
  - Event order for a contact run, identical for replay and live: `run-start`, `tool-call`, `approval-request`, optional text, `eval-result`, `run-finish`. On `run-finish` with a pending approval the agent phase is `AWAITING_APPROVAL` and the stage opens on the contact card. The client then emits `approval-response`, and after the request to `/api/contact` either `tool-result` or `tool-error` for that call, with the duration it measured. Only then is the phase `VERIFIED` or `FAILED`. `DENY` emits `approval-response` (approved false) and the node becomes `denied`. The reducer table covers this, and every other event after `run-finish` is ignored.
  - A `run-start` always starts a new run; there is no resume, so nothing resets a run midway.
R10. **Evaluator checks must be able to fail** (spec 04 §6):
  1. `schema`: every tool output and every block is validated at run time.
  2. `grounding`: the system prompt tells the model to cite content ids in its text (for example `[adr-003]`). Every id cited must have been returned by a tool in this run, and if tools returned items the text must cite at least one. The `eval-fail-run` fixture cites an unknown id.
  3. `tool-use`: the answer followed at least one tool result; otherwise the verdict is `ungrounded`.
  4. `completion`: the run ended with a normal stop, not on the token limit or the step limit. The adapter counts steps from `finish-step` parts; token usage comes from the `finish` part's `totalUsage`, whose fields may be undefined.
R11. **The adapter is awaited.** The stream's producer awaits the adapter to the end, so `eval-result` and `run-finish` are always written before the stream closes. Spec 04 says so and names a unit test that fails if the last two events are missing.
R12. **Fit to container** is one `transform: scale(var(--graph-scale))` on the single layer that holds both the edge SVG and the nodes, so type, geometry and packet paths scale together. `--graph-scale` has CSS defaults from a few width steps, so the first paint is right without JavaScript; a small client observer refines it after hydration.
R13. **Approval never changes a size.** The contact node body keeps its size; the approve/deny panel fades in below it in space `layout.ts` always reserves (`contact-panel-h`). Boards D1–D3 show that space empty.
R14. **Focus and Esc.** The desktop stage is not a modal and never traps focus. While an approval is pending, focus moves to `APPROVE`, and `Esc` neither closes the stage nor denies; `DENY` is the way out. The mobile bottom sheet traps focus while open, because it covers the page. Spec 03 owns this; spec 07 follows.
R15. **Coral is one signal, "needs a human"**: approval pulses, error is static; each also has a text label and an icon. Revisited when the design is made (F-7).
R16. **Trace view** (R-5, board D6) shows raw events only. Any count or total on screen is a field of an event (`run-finish` carries totals); nothing is summed in the browser.
R17. **GitHub tool cache**: time-based fetch revalidation (`next: { revalidate: 3600 }`), marked "verify at implementation". No `cacheComponents`.
R18. **MCP `serverInfo.version`** is the package version string, not a URI.

## Checks and workflow

R19. **Design checks at the pull request level**: the author runs the boards whose regions the pull request touches (`pnpm test:design --board <id>`, the manifest's board id). Because the author's own report is not evidence, the reviewing session re-runs those boards whenever a pull request changes a region's status to `enforced`. Once the repository is public, CI runs them for the touched boards on each push. The whole suite runs at the milestone level.
R20. **Comparing board and page** (spec 08): elements are matched by region, then by role and accessible name, and by `data-part` where a role cannot be named. Boxes are compared for containers and controls (1 px). For text, compare computed font properties and colour, not glyph-dependent width or height. Do not claim text boxes are identical across operating systems.
R21. **Reading animations** (spec 09, and spec 08's interaction check): a collector is installed in the page before the action (it records every animation that starts, from `transitionrun` and `animationstart` and from `getAnimations()` on each frame) and the assertions run over everything collected, so a short animation cannot be missed. Under reduced motion the assertion is "nothing collected has a duration above zero", not that an element is absent. The stage spring is asserted by end state and by settling within a token cap, not by easing string.
R22. **Secret scan**: `pnpm check:secrets` (gitleaks, pinned by checksum). Spec 00 has the rule row and the script; lefthook runs it pre-push; `ci.yml`'s `static` job runs it with full history.
R23. **QA artefacts** go in a git-ignored `qa/` folder; the report is summarised in `docs/log/`. Reports and logs always include "How it was verified".
R24. **Milestone tags** `m<N>-done` are created by the owner after each deep pass; the deep review diffs the previous tag to `HEAD`.
R25. **Rate limiting**: on Hobby the SDK's `checkRateLimit` uses the same single rule as the dashboard rule, so launch uses one dashboard rule on `/api/contact` and no SDK call. The shared store arrives with public live prompts (M6). BotID returns "not a bot" only in development; do not claim more.
R26. **Review workflow**: `pull-requests: write` (it must post comments); `--permission-mode default` with an explicit disallow list so it can only read and comment; `!github.event.repository.private` instead of comparing `visibility`; the validator script updated to match. The browser job, once public: every pull request push, 20-minute timeout. Actions is currently blocked on the owner's account by billing, so a job that ends with zero steps is "did not run", and the fallback review path in spec 10 applies. Do not gate the workflows on visibility beyond the browser job; that choice is with the owner.
R27. **Kinds** include `Bug`. `.github/check-workflows.rb` stays where it is.
R28. Log files follow `docs/log/README.md` (F-1's format): what was done, how it was verified.

## Known overrides

- The consistency review asks spec 04 to `tee()` the stream for two readers. Not needed: under R9 there is one reader.
- The consistency review tells spec 07 to follow spec 03 on focus trapping. R14 replaces both.
- Anything in either review about `useChat`, `addToolApprovalResponse`, `sendAutomaticallyWhen`, the resume request shape, or forged approval through message history is resolved by R9: remove the mechanism rather than patch it.
- The orchestrator amends `docs/ARCHITECTURE.md`, `docs/ROADMAP.md` and `docs/HARNESS.md` in a separate pull request. Do not edit those files, except F-1's two `Spec:` corrections already made.
