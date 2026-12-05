import { markdownView } from "@/lib/content/machine-text";
import { registry } from "@/lib/content/registry";

// W-2 · the Markdown view of `/` (spec 05 section 2.2, D-009). `next.config.ts` rewrites `/` here
// when the request's `Accept` names `text/markdown`; `/` itself stays the prerendered page. Built
// once, like `/`, from the registry alone.
//
// `Vary: Accept` is for every cache but Vercel's, which keys on `Accept` already: one that stored
// this body for `/` must not hand it to a browser. `/`'s HTML carries the same header from
// `next.config.ts`, so neither half can be served for the other.
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(markdownView(registry), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
