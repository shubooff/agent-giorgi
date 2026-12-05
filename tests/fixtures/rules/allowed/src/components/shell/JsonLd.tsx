import type { ReactNode } from "react";

// The control for rule 17: the one file allowed dangerouslySetInnerHTML, spec 05 section 4's
// JSON-LD. This file must produce no report.
export function JsonLd({ json }: { json: string }): ReactNode {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
