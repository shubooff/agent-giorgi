import type { Metadata } from "next";
import type { Registry } from "@/lib/content/build";
import { publicDescription } from "@/lib/content/json-ld";

// Spec 05 section 5: the root layout's metadata, from the registry alone — the title, the
// description, Open Graph and the Twitter card from the identity, and `/llms.txt` as the
// plain-text alternate. The image itself comes from `opengraph-image.tsx` by the file convention.
// The three descriptions are what search results and link previews show, so while any content is
// a sample they say so first, as the JSON-LD does (D-016; the review of batch b-21, security 1).
// `origin` is the site's origin, or null when the build has none: `metadataBase` is then left out
// and Next.js uses its own fallback rather than a host written here (spec 06 section 1, D-070).
export function siteMetadata(
  registry: Pick<Registry, "config" | "hasSamples">,
  origin: string | null,
): Metadata {
  const { identity } = registry.config;
  const description = publicDescription(registry);
  return {
    ...(origin === null ? {} : { metadataBase: new URL(origin) }),
    title: identity.name,
    description,
    alternates: { types: { "text/plain": "/llms.txt" } },
    openGraph: {
      type: "profile",
      title: identity.name,
      description,
      siteName: identity.uri,
    },
    twitter: {
      card: "summary_large_image",
      title: identity.name,
      description,
    },
  };
}
