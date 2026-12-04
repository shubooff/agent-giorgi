import type { ReactNode } from "react";

// A line the model wrote, as far as it is typed (D-053 item 4). While it types, the visible part is
// hidden from assistive technology and the whole text is there for it at once, so nothing is read
// out a keystroke at a time; the page's one live region announces phases, never this line (spec 03
// section 7.2). Once the whole text shows, it is the plain text, as the server renders it.
export function TypedText(props: { readonly text: string; readonly shown: string }): ReactNode {
  const { text, shown } = props;
  if (shown === text) return text;
  return (
    <>
      <span aria-hidden="true" data-part="typed">
        {shown}
      </span>
      <span className="sr-only">{text}</span>
    </>
  );
}
