"use client";

// Deliberately wrong (rule 9): a client component that is not one of spec 02 section 4.2's
// islands, so code that should render on the server ships to the browser. Never imported by the
// application.
import type { ReactNode } from "react";

export function Sparkle(): ReactNode {
  return <span>sparkle</span>;
}
