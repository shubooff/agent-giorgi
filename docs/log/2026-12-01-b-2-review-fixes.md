# 2026-12-01 — Batch b-2: fixes for the fallback review

The automatic Claude review of #135 did not run: the workflow read `CLAUDE_CODE_OAUTH_TOKEN` as empty and skipped its steps while reporting success. So a separate session ran `/code-review high` on the batch, as spec 10 §5.3 allows, and posted seven findings. This session fixed all seven on `batch/b-2`.

## What was done

- **Blank environment rows** (`src/env.ts`): an empty string now reads as unset, like an absent variable. A copied `.env.example` with one value filled in no longer makes the first read throw. A required variable left blank still fails, and names itself.
- **Rule 7 and issue references** (`scripts/check-rules.mjs`): comments are blanked before the colour checks, with their newlines kept so line numbers stay right. `// TODO #142` is no longer reported as a hex colour.
- **A second `run-start`** (`src/lib/schema/event.ts`): `TraceSchema` rejects a `run-start` anywhere but first (spec 01 §1.5).
- **Card provenance** (`src/lib/schema/event.ts`): a content card is vouched for only by a `tool-result` of the call its id names, read as `<callId>-<digits>`. A draft card is vouched for only by an `approval-request`. A draft call no longer vouches for a content card, and a call `a` no longer vouches for a card `a-b-0`.
- **The route check's server** (`scripts/check-no-test-routes.mjs`): it refuses to start when port 3150 already answers, and reports at once when `next start` exits early.
- **The secret scan's header** (`scripts/check-secrets.mjs`) now says that the hook and CI scan the full history and nothing passes `--range` today.
- **Rule 10** (`scripts/check-rules.mjs`): it now catches bracketed and `globalThis`/`global` reads of the environment, and aliasing, destructuring or importing `process` (`node:process`) anywhere under `src/`. Four new fixture files sit in `10-process-env/`. `allowed/` gains a control file with issue references and words such as `processing`.

## How it was verified

- **Unit tests:** `corepack pnpm check` ran lint, format, typecheck and 99 unit tests. Three tests are new: blank environment rows, a second `run-start`, and card provenance (both the draft call and the hyphenated prefix). The rule-fixture test runs every folder, including the new rule 10 files and the control.
- **Rules and the build:** `corepack pnpm check:rules` passed over the repository. `corepack pnpm check:routes --build` built the app, served it and passed. `ruby .github/check-workflows.rb` passed.
- **The refusal:** with a dummy server holding port 3150, `corepack pnpm check:routes` stopped with "already answers" and exited 1. Afterwards the port was free.

## Not verified

- CI on the pushed head: not yet run when this was written.
- Why the review token reads as empty: the secret exists in the repository settings, but the workflow's check sees no value. Only the owner can look at or re-save it.
