// Deliberately wrong: a colour literal in TypeScript under src/lib/ (rule 7).
export const accent = "#a78bfa";
export const overlay = "oklch(0.5 0.1 250)";

// Also deliberately wrong, and the case a line-wide fragment skip used to pass: the `#` in the
// href is a fragment, but the one in the style attribute on the same line is a colour.
export function anchor(href: string): string {
  return `<a href="${href}#top" style="color:#ff0000">x</a>`;
}
