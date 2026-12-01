// Deliberately wrong (rule 9): a canvas element on the board, which is HTML and SVG (D-027).
// Never imported by the application.
import type { ReactNode } from "react";

export function Sparkline(): ReactNode {
  return <canvas width={120} height={24} />;
}
