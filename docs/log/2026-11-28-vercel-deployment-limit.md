### 2026-11-28 — Chore: limit Vercel deployments to `main` and batch branches

**What was done.**

- `vercel.json` gains a `git.deploymentEnabled` map. Every push to every branch was deploying, and
  the project hit Vercel's daily deployment limit on the Hobby plan, which is why the `Vercel`
  check has been failing with "Deployment rate limited" rather than for any reason in the code.
- The map turns automatic deployments off for everything and back on for `main` and `batch/*`
  only. Task branches (`p-1-mcp`, `g-4-graph-view`, …) no longer deploy; the batch branch still
  does, so the one preview a batch needs — P-1's MCP client test and P-3's link preview both need
  a reachable deployment (spec 05, section 5) — is still there, and production on `main` is
  unchanged.
- Nothing else changed: the install and build commands are the ones `2026-11-28-vercel-build.md`
  set, and no Vercel project setting was touched (a session does not change those).

**Why the map has five keys.** Vercel's documented default is that *any unspecified branch is
`true`*, so allowing only two names means disabling the rest explicitly and re-enabling those two —
the documentation's own rule for an overlap is that "if a branch matches multiple rules and at
least one rule is `true`, a deployment will occur", which is what makes that order work. The keys
use minimatch syntax, where `*` does not cross a `/`. Both `**` and `*` are therefore present so
that branch names with and without a slash are covered whichever way Vercel's matcher treats a
globstar, and `batch/*` and `batch/**` for the same reason on the allow side. Setting
`"deploymentEnabled": false` outright was the alternative and was rejected: it would stop the batch
preview too.

**How it was verified.**

- **Read only**, against Vercel's current documentation
  (<https://vercel.com/docs/project-configuration/git-configuration>, page dated 2026-08-25),
  fetched in this session. Confirmed there: the key is `git.deploymentEnabled`; its type is an
  "`Object` of key branch identifier `String` and value `Boolean`, or `Boolean`"; the default is
  `true` and "any unspecified branch is set to `true`"; multiple branches are matched with
  "minimatch syntax" (the page's example is `"internal-*": false`); and on an overlap at least one
  `true` wins (the page's example is `"experiment-*": false` with `"*-dev": true`).
- **Not verified:** that Vercel's matcher implements minimatch's globstar (`**`) as minimatch does,
  so that a `**` key matches a branch name containing a slash. The documentation says "minimatch
  syntax" and gives only single-`*` examples. The configuration is written so that this does not
  decide the outcome for the branches this project actually uses: `main` and the task branches have
  no slash and are covered by `*`, and `batch/*` is a plain one-segment match. If the globstar is
  not supported, the one gap left is a branch with a slash that is not under `batch/`, and the
  project has none.
- **The deny side is verified on GitHub**, by comparing two pull requests of the same repository on
  the same day. Pull request #89 (`g-5-node-components`, which does not carry this change) got a
  `Vercel` check, and it **failed** with "Deployment rate limited — retry in 24 hours". Pull
  request #91 (this branch, named `chore-vercel-deployment-limit`, so it matches the map's `"*":
  false`) got **no `Vercel` check at all**. Vercel still posts a check while it is rate-limited, as
  #89 shows, so the rate limit does not explain the absence on #91: the `git.deploymentEnabled` map
  does, and it is read from the pushed commit's own `vercel.json`, which is why it already applies
  to the branch that introduces it. This covers a branch name without a slash — the shape every
  task branch in this project has.
- **Not verified:** the allow side. That `main` and `batch/*` still deploy cannot be shown while
  the project is rate-limited, because a deployment that is allowed to start still cannot finish
  today. The next push to `batch/m1` after the limit resets is the test. Nothing about the allow
  side is inferred from the deny result above.
- `corepack pnpm check` (lint, format:check, typecheck, unit tests) and `corepack pnpm build` were
  run locally and are green. Neither reads `vercel.json`; they are here because the pull-request
  level asks for them, not because they test this change.
