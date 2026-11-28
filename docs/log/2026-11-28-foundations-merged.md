### 2026-11-28 — Foundations merged, repository public, `main` protected

**What was done.**

- Two separate sessions reviewed pull requests #49 to #52 (one for consistency between the four drafts, one for technical accuracy). The orchestrating session ruled on the findings; the authors applied them; a third separate session aligned what was left. The rulings that changed the design are D-018 to D-022.
- Commit author addresses on every branch were rewritten to the owner's GitHub noreply address, the branches were force-pushed, and the repository was made public (D-023, the owner's decision).
- Pull requests #53, #52, #51, #49 and #50 were merged into `main`, in that order, by the orchestrating session at the owner's request ("Merge them for me"). They were merged with merge commits made locally, not squash merges through GitHub, so that the merge commits carry the noreply address; spec 10's squash rule applies from here on.
- `python3 tools/sync_roadmap_issues.py` updated 12 issue bodies from the amended roadmap.
- A ruleset protects `main` (D-024): pull request required with zero approvals, `static` and `test` required, no force push or deletion, Copilot review requested when a pull request opens.
- Reviews are batched (D-025, the owner's decision): spec 10 section 1 has the procedure, the review workflow now runs only for pull requests into `main`, and `.github/check-workflows.rb` asserts it.
- `docs/STATUS.md` says where things stand; the DRAFT markers are removed from `AGENTS.md`, `docs/HARNESS.md` and `docs/ARCHITECTURE.md`.

**How it was verified.**

- Files on every branch, and the text of the pull requests and issues, were searched for email addresses, local paths, private hostnames and token patterns before publishing: none found. **Read only** (pattern search, not a secret scanner; `pnpm check:secrets` does not exist until F-5).
- After the rewrite, `git log` on every remote branch shows only the noreply address, and each branch's tree hash is unchanged.
- CI: the `static`, `test` and `browser` jobs passed on `main` (run 46157436641). Application steps skipped themselves; the workflow validator ran.
- Pull requests #49 to #53 show as merged and issues #1 to #4 as closed.
- The ruleset was read back from the API after creation, and a direct push to `main` was rejected by GitHub ("Changes must be made through a pull request").
- The Claude review workflow skips cleanly without a token: on pull request #54 the token step passed and the checkout and review steps were skipped.
- `ruby .github/check-workflows.rb` passes with the new assertion.

**Not verified.**

- Copilot: no review appeared on pull request #54, automatically or when requested by hand. The account's plan is the likely cause and is unconfirmed.
- The Claude review itself: the `CLAUDE_CODE_OAUTH_TOKEN` secret holds an empty value, so the workflow has never run a review.
- The batch flow: no batch has been run yet.
- Nothing in any spec has been run. There is no application.
