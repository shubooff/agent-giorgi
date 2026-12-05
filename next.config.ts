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
  // `/`'s HTML names `Accept` as a key too, so a cache that stored it first cannot serve it to a
  // Markdown request; `/api/markdown` sets the header itself.
  async headers() {
    return [{ source: "/", headers: [{ key: "Vary", value: "Accept" }] }];
  },
};

export default nextConfig;
