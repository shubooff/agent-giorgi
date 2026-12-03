"use client";

import type { ReactNode } from "react";
import { useRunMode } from "@/lib/run/store";
import { badgeText, useTraceMeta } from "./trace-meta";

// Spec 03 section 2: the REPLAY badge, the only component that reads the run's mode (rule 4). It is
// visible at every width; on a phone the top bar wraps to two rows to keep it (D-037). Before any
// run it reads the config's word, which is what the server renders.
export function ReplayBadge(props: { word: string; title: string }): ReactNode {
  const mode = useRunMode();
  const meta = useTraceMeta();
  return (
    <span className="badge type-mono-badge" data-part="replay-badge" title={props.title}>
      {badgeText(props.word, mode, meta)}
    </span>
  );
}
