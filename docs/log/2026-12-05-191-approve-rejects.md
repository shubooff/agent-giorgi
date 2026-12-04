# 2026-12-05 — #191: approve() handles a post or a wait that rejects

Batch `batch/b-16`, branch `191-approve-handles-rejection`. Found by the U deep QA pass (`docs/log/2026-12-04-qa-u.md`), read only.

## What was done

- `approve()` (`src/lib/contact/approval.ts`) no longer rejects. A `post` that rejects instead of answering becomes `{ sent: false, message }` through `failureOf()` (new in `src/lib/contact/endpoint.ts`, and now also what `postContact`'s own network-error branch uses): the error's message, clipped to 300, or the config's `ui.contact.noReason` when the error has none. It is measured like any answer (`atMs` and `durationMs` at the rejection) and held for the ticket like any answer, so the run ends with its `tool-error`, the card leaves `sending` for `Not sent`, and `Start again` is offered.
- A `wait` (the hold) that rejects ends the hold at once and applies the outcome **unchanged**. This differs from the issue's wording ("a rejected post or wait becomes a failure outcome"): when the post has already answered `sent`, turning a failed timer into `Not sent` would tell the visitor a sent message was not sent (rule 3). D-057 item 1 says the hold decides only when the outcome is shown.
- `ApprovalDeps` gains `noReason`; `DraftCard` passes `words.noReason`.
- Spec 03 §8.3 says both, and §10's contact row names the new unit tests. No decision: no contract changed.

## How it was verified

- Three new unit tests in `tests/unit/contact.test.ts` (a rejecting `post` with a message, three rejections without one, a rejecting `wait` after a sent and after a refused answer) failed before the fix (each `approve` promise rejected) and pass after it.
- `corepack pnpm check` (lint, format, typecheck, 728 unit tests) and `corepack pnpm check:rules`: pass.
- A flagged local production build (`NEXT_PUBLIC_E2E=1`, `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3321`), `next start` on port 3321, Playwright through a temporary config (deleted afterwards): `tests/e2e/contact.spec.ts` 8 passed; the full e2e suite 256 passed.

## Not verified

- No browser test drives a rejecting `post`: today's `postContact` catches its own errors, so the page cannot produce one without a test seam. The behaviour is covered by the unit tests only.
- `test:design` was not run: no markup or style changed.
