import type { ReactNode } from "react";

// The control for rule 17's other side: a comment that names dangerouslySetInnerHTML and its
// `__html` value is no use of them, and a script's string child is not the attribute. JSX text
// that names the attribute is words on the page: dangerouslySetInnerHTML below is not reported.
export function BootScript({ code }: { code: string }): ReactNode {
  return (
    <>
      <script>{code}</script>
      <code>dangerouslySetInnerHTML</code>
    </>
  );
}
