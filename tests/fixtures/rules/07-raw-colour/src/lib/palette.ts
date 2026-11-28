// Deliberately wrong: a colour literal in TypeScript under src/lib/ (rule 7).
export const accent = "#a78bfa";
export const overlay = "oklch(0.5 0.1 250)";

// Also deliberately wrong, and the cases a line-wide fragment skip used to pass: the `#` in the
// href is a fragment, but the one beside it on the same line is a colour. The second form is why
// the skip takes one value and never runs to the end of the line.
export function anchor(href: string): string {
  return `<a href="${href}#top" style="color:#ff0000">x</a>`;
}
export const swatch = { href: anchor, color: "#00ff00" };
