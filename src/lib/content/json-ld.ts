import type { Registry } from "@/lib/content/build";

// Spec 05 section 4: the page's JSON-LD, a `ProfilePage` whose `mainEntity` is the person, from the
// config alone. While any content is a sample, the description says so first, so a crawler that
// indexes the site before W-6 does not publish invented claims as fact (D-016).

export const JSON_LD_CONTEXT = "https://schema.org";
export const SAMPLE_PREFIX = "SAMPLE CONTENT — ";

export type ProfilePage = {
  readonly "@context": typeof JSON_LD_CONTEXT;
  readonly "@type": "ProfilePage";
  readonly mainEntity: {
    readonly "@type": "Person";
    readonly name: string;
    readonly jobTitle: string;
    readonly description: string;
    readonly url?: string;
    readonly sameAs: readonly string[];
  };
};

// `origin` is the site's origin, or null when the build has none: the person's `url` is then left
// out rather than guessed (rule 3, spec 06 section 1). An e-mail link is a way to write, not a
// profile, so it is not in `sameAs`.
export function profilePage(
  registry: Pick<Registry, "config" | "hasSamples">,
  origin: string | null,
): ProfilePage {
  const { identity, links } = registry.config;
  return {
    "@context": JSON_LD_CONTEXT,
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: identity.name,
      jobTitle: identity.role,
      description: `${registry.hasSamples ? SAMPLE_PREFIX : ""}${identity.summary}`,
      ...(origin === null ? {} : { url: `${origin}/` }),
      sameAs: links.filter((link) => link.kind !== "email").map((link) => link.href),
    },
  };
}

// The text of the script element. `<` is written as its JSON escape, so no content string can close
// the element or open a comment inside it, and the value parses back unchanged.
export function jsonLdText(value: ProfilePage): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
