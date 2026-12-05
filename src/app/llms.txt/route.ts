import { siteOrigin } from "@/env";
import { llmsTxt } from "@/lib/content/machine-text";
import { registry } from "@/lib/content/registry";
import { currentBuild } from "@/lib/release";

// W-2 · `/llms.txt` (spec 05 section 2.1, D-009): generated from the registry when the site is
// built, and not negotiated. The origin and whether the MCP route was built are read here, so the
// text names no host the build did not have and no endpoint it did not serve (D-052).
export const dynamic = "force-static";

export function GET(): Response {
  const body = llmsTxt(registry, { origin: siteOrigin(), mcpServed: currentBuild().mcpRoute });
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
