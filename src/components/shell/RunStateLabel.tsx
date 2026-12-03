"use client";

import type { ReactNode } from "react";
import { useRunStateLabel } from "@/lib/run/store";

// Spec 02 sections 4.2 and 7.6: the top bar's run state, `data-s` and its text, from the run store.
// At rest it renders what the server rendered before the island existed: `idle`, `ready`.
export function RunStateLabel(): ReactNode {
  const label = useRunStateLabel();
  return (
    <span className="state type-mono-badge" data-part="run-state" data-s={label.s}>
      <i />
      <span className="state__t">{label.text}</span>
    </span>
  );
}
