import type { ReactNode } from "react";

// A line the model wrote, as far as it is typed (D-053 item 4). While it types, the visible part is
// hidden from assistive technology and the whole text is there for it at once, so nothing is read
// out a keystroke at a time; the page's one live region announces phases, never this line (spec 03
// section 7.2). Once the whole text shows, it is the plain text, as the server renders it.
//
// `reserve` lays the rest of the text out unseen behind the typed part, so the line takes its whole
// text's room from the first character and nothing around it moves while it types: the drawer's
// answer line, whose drawer is open while it types (#260, D-079). The agent card's one-line think
// does not reserve: it is cut to one line, and its caret follows the last typed character.
export function TypedText(props: {
  readonly text: string;
  readonly shown: string;
  readonly reserve?: boolean;
}): ReactNode {
  const { text, shown } = props;
  if (shown === text) return text;
  const rest = props.reserve === true && text.startsWith(shown) ? text.slice(shown.length) : "";
  return (
    <>
      <span aria-hidden="true" data-part="typed">
        {shown}
      </span>
      {rest.length === 0 ? null : (
        <span aria-hidden="true" data-part="untyped">
          {rest}
        </span>
      )}
      <span className="sr-only">{text}</span>
    </>
  );
}
