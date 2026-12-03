"use client";

import type { ReactNode } from "react";
import { useRunStatus } from "@/lib/run/store";

// Spec 02 section 4.2: the island that writes `data-run` on the board. It renders the board's own
// <main>, so the attribute is on its own element and the server's HTML is the same as before: the
// store starts idle, so the first render, with or without JavaScript, says `data-run="idle"`.
// Everything inside is the server's, passed through as children.
export function RunAttributes(props: { children: ReactNode }): ReactNode {
  const status = useRunStatus();
  return (
    <main className="board" data-region="board" data-run={status}>
      {props.children}
    </main>
  );
}
