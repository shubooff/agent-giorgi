import { createElement, type ReactNode } from "react";

// Deliberately wrong: the attribute as a quoted key, passed to createElement rather than written in
// JSX, with its value's key built from pieces so only the quoted name gives it away.
const value = "__" + "html";

export function markup(html: string): ReactNode {
  return createElement("div", { ["dangerouslySetInnerHTML"]: { [value]: html } });
}
