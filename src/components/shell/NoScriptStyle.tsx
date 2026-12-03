import type { ReactNode } from "react";

// Spec 02 section 4.3: without JavaScript the drawer is open and shows its four panels one after
// another under their tab names, because a tablist cannot switch without script; the ask box shows
// its note. Rendered inside <noscript> in the document head, so a browser with script never applies
// it. The rules hold no quote, `&`, `<` or `>`: React escapes those in text, and a style element
// inside <noscript> is raw text that never unescapes them.
const NO_SCRIPT_CSS = [
  "body:has([data-region=board]) { overflow: auto }",
  "[data-region=board] { height: auto; overflow: visible }",
  "[data-region=drawer] { position: static; grid-column: 1 / -1; height: auto; transform: none; margin-top: 24px }",
  "[data-region=drawer] .drawer__b { visibility: visible }",
  // In the base layer: Tailwind's `[hidden] { display: none !important }` is there, and an important
  // declaration in a layer beats any unlayered one.
  "@layer base { [data-region=drawer] [role=tabpanel][hidden] { display: flex !important } }",
  "[data-region=drawer] [role=tablist], .dtog { display: none }",
  "[data-region=drawer] [role=tabpanel] + [role=tabpanel] { margin-top: 40px }",
  ".pane__h, .ask__nojs { display: block }",
].join("\n");

export function NoScriptStyle(): ReactNode {
  return (
    <noscript>
      <style>{NO_SCRIPT_CSS}</style>
    </noscript>
  );
}
