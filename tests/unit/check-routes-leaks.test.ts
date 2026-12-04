import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  ENV_MODULE_MARKER,
  serverNameLeaks,
  serverNameLeaksIn,
} from "../../scripts/server-name-leaks.mjs";

// #194: `pnpm check:routes` fails on a server variable that leaks into `.next/static/`, not on a
// chunk that mentions its name. The leaking chunks below are excerpts of what Next.js 16.4.6
// (Turbopack) emitted for a client component that imported `src/env.ts` without `server-only`, or
// read `process.env` itself, measured once on 2026-12-05 and not committed
// (docs/log/2026-12-05-194-check-routes-mentions.md).

const NAMES = [
  "ANTHROPIC_API_KEY",
  "CONTACT_TO",
  "KV_REST_API_TOKEN",
  "KV_REST_API_URL",
  "LIVE_AGENT",
  "LIVE_DAILY_TOKEN_BUDGET",
  "RESEND_API_KEY",
  "VERCEL_ENV",
  "VERCEL_URL",
] as const;

describe("check:routes: a server variable leak, not a mention (#194)", () => {
  it.each([
    ["a message", 'throw new Error("VERCEL_URL is not set; the preview origin is unknown")'],
    ["a quoted name", 'const n="VERCEL_URL";'],
    ["a list of names", 'var k=["VERCEL_ENV","VERCEL_URL","CONTACT_TO"];'],
    ["a sentence after a full stop", '"Missing origin. VERCEL_URL is read on the server only."'],
    ["a longer name", "e.NEXT_PUBLIC_VERCEL_URL_HINT;var VERCEL_URLS=1"],
  ])("passes a chunk that only mentions a name in %s", (_, chunk) => {
    // The substring grep before #194 failed every one of these.
    expect(NAMES.some((name) => chunk.includes(name))).toBe(true);
    expect(serverNameLeaks(chunk, NAMES)).toEqual([]);
  });

  it.each([
    ["a process.env read", "console.log(process.env.CONTACT_TO)", "CONTACT_TO as a member read"],
    [
      "Turbopack's rewrite of a process.env read",
      "console.log(v.VERCEL_ENV,t.default.env.CONTACT_TO,t.default.env.RESEND_API_KEY)",
      "CONTACT_TO as a member read",
    ],
    ["an optional read", "e?.CONTACT_TO", "CONTACT_TO as a member read"],
    ["a bracket read", 'process.env["CONTACT_TO"]', "CONTACT_TO as a bracket read"],
    [
      "the env module's schema",
      "IC_API_KEY:o.x().min(1).optional(),CONTACT_TO:o.F().optional(),RESEND_API_KEY:o.x().min(1).optional()",
      "CONTACT_TO as an object key",
    ],
    [
      "an inlined server value",
      'const s={CONTACT_TO:"owner@example.com"}',
      "CONTACT_TO as an object key",
    ],
    [
      "an inlined value under a quoted key",
      '{"CONTACT_TO":"owner@example.com"}',
      "CONTACT_TO as an object key",
    ],
    [
      "a destructuring read",
      "let{CONTACT_TO:n,KV_REST_API_TOKEN:r}=t.default.env",
      "KV_REST_API_TOKEN as an object key",
    ],
    [
      "a shorthand destructuring read",
      "const{CONTACT_TO}=process.env",
      "CONTACT_TO as a key destructured from env",
    ],
  ])("fails a chunk with %s", (_, chunk, leak) => {
    expect(serverNameLeaks(chunk, NAMES).some((found) => found.startsWith(leak))).toBe(true);
  });

  it("fails a chunk that holds the env module's own error text", () => {
    const chunk = "throw Error(`Invalid server environment:\n${o.prettifyError(r.error)}`)";
    expect(serverNameLeaks(chunk, NAMES)).toEqual([`the env module (${ENV_MODULE_MARKER})`]);
  });

  it("keeps the marker in src/env.ts, so the marker half of the check can fail", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(path.join(import.meta.dirname, "../../src/env.ts"), "utf8");
    expect(source).toContain(ENV_MODULE_MARKER);
  });

  const dir = mkdtempSync(path.join(tmpdir(), "check-routes-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("walks the static directory, skips source maps and names the file", () => {
    mkdirSync(path.join(dir, "chunks"));
    writeFileSync(path.join(dir, "chunks", "mention.js"), 'n("VERCEL_URL is not set")');
    writeFileSync(path.join(dir, "chunks", "leak.js"), "a(t.default.env.CONTACT_TO)");
    writeFileSync(
      path.join(dir, "chunks", "leak.js.map"),
      '{"sourcesContent":["process.env.VERCEL_URL"]}',
    );
    expect(serverNameLeaksIn(dir, NAMES)).toEqual([
      `${path.join("chunks", "leak.js")} holds CONTACT_TO as a member read (.CONTACT_TO)`,
    ]);
  });

  it("refuses a name that is not an environment variable name, rather than build a bad pattern", () => {
    expect(() => serverNameLeaks("", ["a.b"])).toThrowError(/not an environment variable name/);
  });
});
