import type { ReactNode } from "react";
import { GraphView } from "./GraphView";

/**
 * The named slot the graph fills (G-4, #16). The frame around it — the canvas, its dot grid and
 * crosshairs, and the stage's space — is the page's, not the graph's.
 *
 * Below 768px the world is not shown: the stylesheet hides this slot and the mobile timeline of
 * G-9 (#21) is the view instead, from the empty named slot in `src/app/page.tsx`. One markup,
 * switched by a media query, so there is no viewport check in JavaScript (rule 9).
 */
export function GraphSlot(): ReactNode {
  return <GraphView />;
}
