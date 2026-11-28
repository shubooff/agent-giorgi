import type { ReactNode } from "react";

/**
 * The named slot the graph fills. G-4 (#16) replaces the body of this component with `GraphView` —
 * the scaled layer of spec 02 section 5, holding the edges, the nodes and the packets — and G-9
 * (#21) adds the mobile timeline beside it. The frame around it (the canvas, its dot grid and
 * crosshairs, and the stage's space) is the page's, not the graph's.
 *
 * It renders nothing on purpose: an empty box with a border would be a claim that something is
 * there. The region name lives on the wrapper in `src/app/page.tsx`, so the board comparison of
 * spec 08 finds `data-region="graph"` whether or not the graph itself is in yet.
 */
export function GraphSlot(): ReactNode {
  return null;
}
