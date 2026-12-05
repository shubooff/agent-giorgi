import type { ReactNode } from "react";

// Deliberately wrong: rule 17 allows dangerouslySetInnerHTML in src/components/shell/JsonLd.tsx
// alone. This is the head script as #233 found it, the attribute written on the element.
export function BootScript({ code }: { code: string }): ReactNode {
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
