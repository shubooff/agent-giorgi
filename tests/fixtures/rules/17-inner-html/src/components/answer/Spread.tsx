import type { ReactNode } from "react";

// Deliberately wrong: the attribute carried by a props object and spread onto the element, so the
// JSX names no attribute at all.
export function Spread({ html }: { html: string }): ReactNode {
  const raw = { dangerouslySetInnerHTML: { __html: html } };
  return <div {...raw} />;
}
