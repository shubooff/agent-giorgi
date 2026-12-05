import type { ReactNode } from "react";
import { jsonLdText, type ProfilePage } from "@/lib/content/json-ld";

// Spec 05 section 4, rendered on `/` and `/resume`. The one file allowed `dangerouslySetInnerHTML`
// (rule 17): the JSON is serialised with `<` escaped (`jsonLdText`), so content cannot close the
// script element.
export function JsonLd({ data }: { data: ProfilePage }): ReactNode {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />
  );
}
