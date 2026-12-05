import type { NextConfig } from "next";

// W-2 · Markdown content negotiation on `/` (spec 05 section 2.2, D-009): no proxy file. The
// rewrite is `beforeFiles` because an `afterFiles` one is tried only after the prerendered `/` has
// already been served. The header pattern is anchored by Next.js and does not read `q` values, so
// `text/markdown;q=0.1` still gets Markdown and `*/*` gets the HTML (D-009's known limits). A media
// type is case-insensitive (RFC 9110 section 8.3.1), and Next.js compiles the value as `^<value>$`
// with no flags (prepare-destination.js; its docs name none), so each letter is a class of both
// cases.
const MARKDOWN_ACCEPT = {
  type: "header",
  key: "accept",
  value: "(.*)[tT][eE][xX][tT]/[mM][aA][rR][kK][dD][oO][wW][nN](.*)",
} as const;

const nextConfig: NextConfig = {
  reactCompiler: true,
  typedRoutes: true,
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/api/markdown", has: [MARKDOWN_ACCEPT] }],
      afterFiles: [],
      fallback: [],
    };
  },
  // Names `Accept` in the `Vary` of `/`'s HTML too. Under `next start` (16.4.6) it does not reach
  // the response: the page handler replaces `Vary` with its own, so only `/api/markdown`, which
  // sets the header itself, carries the guarantee. The entry stays for wherever the framework stops
  // overwriting it (D-068).
  async headers() {
    return [{ source: "/", headers: [{ key: "Vary", value: "Accept" }] }];
  },
};

export default nextConfig;
