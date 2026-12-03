import type { ReactNode } from "react";
import { e2e } from "@/env";
import { bootScript } from "@/lib/boot";
import { STATE_NAMES } from "@/lib/replay/fixture-states";
import { STATE_PRESETS } from "@/lib/replay/state-presets";

// The inline head script of spec 02 section 12, rendered by the root layout before the first paint.
// It only sets `data-boot` on <html> (src/lib/boot.ts says when); <html> carries
// `suppressHydrationWarning` because the attribute is the script's and not React's. The state
// route's branch, and the names of the states that boot, are in it only in a build made with the
// flag (rule 19).
export function BootScript(): ReactNode {
  const states = e2e ? STATE_NAMES.filter((name) => STATE_PRESETS[name].boot) : null;
  return <script dangerouslySetInnerHTML={{ __html: bootScript(states) }} />;
}
