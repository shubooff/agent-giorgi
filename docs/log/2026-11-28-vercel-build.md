### 2026-11-28 — Vercel build: use the pinned pnpm through Corepack

**What was done.**

- `vercel.json` sets the install and build commands to `corepack pnpm …`, so Vercel uses the pnpm version pinned in `package.json` (`packageManager`) instead of the one it picks itself. Every preview deployment had failed since the scaffold; the logs need a signed-in Vercel session, so the cause was inferred: the project pins pnpm 12 and uses a `pnpm-workspace.yaml` setting that older pnpm versions refuse.

**How it was verified.**

- **Not verified** locally: the change only affects Vercel's build. The deployment status on this pull request is the test: if the `Vercel` check passes, the inference was right; if it still fails, the owner needs to read the build log.
