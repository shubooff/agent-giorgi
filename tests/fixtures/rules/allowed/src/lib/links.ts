// The control for rule 7's fragment skip: a `#` value in an href is a fragment, not a colour.
export const main = { href: "#abc123" };

// The control for rule 7's member-call skip: `.blur()` drops focus, it is not a CSS filter.
// `Esc` in the command dock calls it (spec 02 section 9), and this file must produce no report.
export function dismiss(element: HTMLElement): void {
  element.blur();
}
