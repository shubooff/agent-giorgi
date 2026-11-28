import type { ReactNode } from "react";

/**
 * The named slot the artifact stage fills. R-2 (#24) puts the stage's header, narrative, blocks
 * and footer inside it, and owns `data-stage` from there on (spec 02 section 2 puts that attribute
 * on the stage root, not on the app root; spec 03 section 3 owns the behaviour).
 *
 * The frame renders it closed. `data-stage="closed"` hides it in CSS, which also keeps the empty
 * landmark out of the accessibility tree until there is something in it.
 */
export function StageSlot(): ReactNode {
  return (
    <aside
      className="stage ag-stage"
      data-region="stage"
      data-stage="closed"
      aria-label="Artifact stage"
    />
  );
}
