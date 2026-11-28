// The control for rule 7's fragment skip: a `#` value in an href is a fragment, not a colour. The
// skip removes the attribute's value and not the line, so each form it has to recognise is here.
export const main = { href: "#abc123" };
export const anchor = '<a href="#abc123">x</a>';
export const svgUse = "<use xlinkHref='#abc123' />";
export const current = (hash: string): boolean => hash === "#abc123";

// The control for rule 7's member-call skip: `.blur()` drops focus, it is not a CSS filter.
// `Esc` in the command dock calls it (spec 02 section 9), and this file must produce no report.
export function dismiss(element: HTMLElement): void {
  element.blur();
}
