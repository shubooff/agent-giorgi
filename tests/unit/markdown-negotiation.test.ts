import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

// Spec 05 section 2.2 and D-009: `/` is negotiated by one `beforeFiles` rewrite on the `Accept`
// header, never by a proxy file, and `/` names `Accept` in its `Vary` through `headers()`. The
// browser half is tests/e2e/markdown.spec.ts, against the built app.

async function markdownRewrite() {
  const rewrites = await nextConfig.rewrites?.();
  if (rewrites === undefined || Array.isArray(rewrites)) throw new Error("expected phases");
  return rewrites;
}

// Next.js anchors a `has` value as `^<value>$` and tests the header's raw text
// (`matchHas` in next/dist/shared/lib/router/utils/prepare-destination.js, 16.4.6).
function matches(value: string | undefined, accept: string): boolean {
  return new RegExp(`^${value ?? ""}$`).test(accept);
}

describe("next.config.ts", () => {
  it("rewrites / to /api/markdown before the files, on an Accept naming text/markdown", async () => {
    const { beforeFiles, afterFiles, fallback } = await markdownRewrite();
    expect(beforeFiles).toEqual([
      {
        source: "/",
        destination: "/api/markdown",
        has: [
          {
            type: "header",
            key: "accept",
            value: "(.*)[tT][eE][xX][tT]/[mM][aA][rR][kK][dD][oO][wW][nN](.*)",
          },
        ],
      },
    ]);
    expect(afterFiles).toEqual([]);
    expect(fallback).toEqual([]);
  });

  it("matches what D-009 says it matches, and nothing a browser sends", async () => {
    const value = (await markdownRewrite()).beforeFiles?.[0]?.has?.[0]?.value;
    expect(matches(value, "text/markdown")).toBe(true);
    expect(matches(value, "text/markdown;q=0.1")).toBe(true);
    expect(matches(value, "text/html, text/markdown;q=0.9")).toBe(true);
    // A media type is case-insensitive (RFC 9110 section 8.3.1), and Next.js compiles the value
    // with no flags, so the pattern spells each letter both ways (the review of batch b-21,
    // correctness 5).
    expect(matches(value, "Text/Markdown")).toBe(true);
    expect(matches(value, "TEXT/MARKDOWN;q=0.5")).toBe(true);
    expect(matches(value, "text/html, tExT/mArKdOwN")).toBe(true);
    expect(matches(value, "text/markdowx")).toBe(false);
    expect(matches(value, "*/*")).toBe(false);
    expect(matches(value, "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")).toBe(
      false,
    );
  });

  it("names Accept in the Vary of /", async () => {
    expect(await nextConfig.headers?.()).toEqual([
      { source: "/", headers: [{ key: "Vary", value: "Accept" }] },
    ]);
  });
});
