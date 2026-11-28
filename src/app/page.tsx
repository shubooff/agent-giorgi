import type { ReactNode } from "react";
import { CommandDock } from "@/components/dock/CommandDock";
import { GraphSlot } from "@/components/graph/GraphSlot";
import { APP_ROOT_ID, SHELL_DEFAULTS } from "@/components/shell/app-root";
import { RunAttributes } from "@/components/shell/RunAttributes";
import { StageSlot } from "@/components/stage/StageSlot";
import { TopStrip } from "@/components/strip/TopStrip";

/**
 * The shell of spec 02 section 1: a static Server Component. The strip, the canvas, the stage's
 * space and the dock are all in the first HTML, so the page is readable before any JavaScript
 * runs (D-012). The only client parts are the ones that write an attribute.
 *
 * The slots are filled by other tasks: `GraphSlot` by G-4 (#16) and G-9 (#21), and `StageSlot` by
 * R-2 (#24).
 */
export default function Page(): ReactNode {
  return (
    <>
      <TopStrip />

      <main
        id={APP_ROOT_ID}
        className="shell canvas"
        data-mode={SHELL_DEFAULTS.mode}
        data-source={SHELL_DEFAULTS.source}
        data-run={SHELL_DEFAULTS.run}
      >
        <RunAttributes />
        <div className="shell__graph" data-region="graph">
          <GraphSlot />
        </div>
        <StageSlot />
      </main>

      <footer className="dock-wrap">
        <CommandDock />
      </footer>
    </>
  );
}
