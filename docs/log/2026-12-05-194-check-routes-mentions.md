### 2026-12-05 — #194 check:routes fails on a server variable leak, not on a mention

**What was done**

- `check:routes`'s assertion 4a no longer fails on any file under `.next/static/` that holds a server variable's name as a substring. `scripts/server-name-leaks.mjs` (new) says what a leak is: a name `src/env.ts` reads that appears as code — a member read (`.NAME`, `?.NAME`), a quoted bracket read, an object or destructuring key followed by `:` (quoted or not, which is also where an inlined value sits), a shorthand key destructured from an `env` object — or the env module's own error text, `Invalid server environment`. A name inside a string as words passes. Source maps are skipped. `scripts/check-no-test-routes.mjs` uses it, and also fails if `src/env.ts` stops holding the marker, so that half cannot pass vacuously.
- The rule comes from a measurement, not a guess. A client component that imported `src/env.ts` without `server-only` and read `process.env.CONTACT_TO` and `process.env["RESEND_API_KEY"]` was built once in the worktree (not committed, reverted): Turbopack wrote both reads as `t.default.env.<NAME>`, never `process.env`, so the narrower `process.env.<NAME>` match first considered would have missed this real leak. The chunk also held the module's tables as keys (`,CONTACT_TO:o.F().optional()`, `{LIVE_AGENT:t.default.env.LIVE_AGENT`), a read of the parsed object (`v.VERCEL_ENV`) and the error text. A second build with `const { CONTACT_TO, KV_REST_API_TOKEN: tok } = process.env` showed `let{CONTACT_TO:n,KV_REST_API_TOKEN:r}=t.default.env`. A clean unflagged build holds none of the nine names and no source maps.
- `--port <n>` (default 3150) moves the server the script starts.
- Spec 00 (the script's row in §2, the scripts tree, rule 19's row, the `process.env` paragraph) and `AGENTS.md`'s Commands say so.

**How it was verified**

- **unit test** (`tests/unit/check-routes-leaks.test.ts`, 18 cases): five chunks that only mention a name (each one would have failed the substring grep, which the test asserts) pass; nine leak shapes fail, among them `process.env.CONTACT_TO`, Turbopack's `t.default.env.CONTACT_TO`, the module's schema keys, an inlined `{CONTACT_TO:"owner@example.com"}` and a destructuring read, each excerpted from the measured chunk where there was one; the marker fails; the directory walk skips a `.map` and names the leaking file. `corepack pnpm check` passes (37 files, 743 tests); `corepack pnpm check:rules` passes.
- **local production build, leaking** (the temporary edits above): `node scripts/check-no-test-routes.mjs --port 3341` failed assertion 4a, naming the env module and every server name as a member read and an object key in `.next/static/chunks/2ustfe5sajv62.js`; every other assertion passed.
- **local production build, clean**: `corepack pnpm check:routes --build --port 3341` passed every assertion. With a chunk added to that build's `.next/static/` that only says `"VERCEL_URL is not set; CONTACT_TO is read on the server only"`, the script without `--build` still passed (the substring grep would have failed it); the chunk was removed. `--port abc` exits 2.

**Not verified**

- CI does not run `check:routes` yet (#73). A Next.js or dependency upgrade that adds a real mention to a framework chunk has not happened, so the false alarm of #194 was never seen, only constructed.
