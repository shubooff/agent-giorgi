import type { ReactNode } from "react";
import { ArtifactStage } from "./ArtifactStage";

/**
 * The named slot the artifact stage fills, kept so the shell's layout is one server component that
 * names its parts. R-2 (#24) filled it: `ArtifactStage` owns `data-stage` from here on (spec 02
 * section 2 puts that attribute on the stage root; spec 03 section 3 owns the behaviour).
 */
export function StageSlot(): ReactNode {
  return <ArtifactStage />;
}
