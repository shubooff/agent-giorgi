import type { ReactNode } from "react";

// Spec 07 section 3.13: the triangle beside the words of a refusal or an error, 12 px, in the
// colour of the words it sits with. Decorative: the words carry the meaning.
export function ErrorIcon(): ReactNode {
  return (
    <svg className="ico" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 1.5 10.75 10H1.25Z M6 5v2.25 M6 8.25v.5" />
    </svg>
  );
}
