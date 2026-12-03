import type { ReactNode } from "react";

// Giorgi's mark, a squared G drawn with the panel's own line: the brand, the agent core and the
// boot mark (spec 07 section 3.1). Decorative wherever it appears; the text beside it names it.
export function Mark({ className }: { className: string }): ReactNode {
  return (
    <svg className={`mark ${className}`} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M13.5 2.5H2.5v11h11V8H8" />
    </svg>
  );
}
