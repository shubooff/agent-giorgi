import { markdownView } from "@/lib/content/machine-text";
import { registry } from "@/lib/content/registry";

// W-2 · the Markdown view of `/` (spec 05 section 2.2, D-009). `next.config.ts` rewrites `/` here
// when the request's `Accept` names `text/markdown`; `/` itself stays the prerendered page. Built
// once, like `/`, from the registry alone.
//
// `Vary: Accept` is for every cache but Vercel's, which keys on `Accept` already: one that stored
// this body for `/` must not hand it to a browser, and this half carries the guarantee. `/`'s HTML
// does not: `next.config.ts` names `Accept` for it, but under `next start` the page handler
// replaces `Vary` with its own, so off Vercel a shared cache that stored the HTML first can hand
// it to a Markdown request, which is harmless (D-068).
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
