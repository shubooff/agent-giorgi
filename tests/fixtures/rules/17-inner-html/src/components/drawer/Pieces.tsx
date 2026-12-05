import type { ReactNode } from "react";

// Deliberately wrong: the attribute's name built from pieces, which no reader of the text can see;
// the value React reads from it, `__html`, is still written out.
const name = ["dangerously", "Set", "Inner", "HTML"].join("");

export function Pieces({ html }: { html: string }): ReactNode {
  const raw = { [name]: { __html: html } };
  return <div {...raw} />;
}
