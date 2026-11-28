import type { ReactNode } from "react";
import { CommandDock } from "@/components/dock/CommandDock";
import { GraphSlot } from "@/components/graph/GraphSlot";
import { FixtureRunner } from "@/components/replay/FixtureRunner";
import { APP_ROOT_ID, SHELL_DEFAULTS } from "@/components/shell/app-root";
import { RunAttributes } from "@/components/shell/RunAttributes";
import { StageStoreProvider } from "@/components/stage/stage-store";
import { StageSlot } from "@/components/stage/StageSlot";
import { TopStrip } from "@/components/strip/TopStrip";
import { registry } from "@/lib/content/registry";
import { GraphStoreProvider } from "@/lib/graph/store";

/**
 * The shell of spec 02 section 1: a static Server Component. The strip, the canvas, the stage's
 * space and the dock are all in the first HTML, so the page is readable before any JavaScript
 * runs (D-012). The only client parts are the ones that write an attribute.
 *
 * `GraphStoreProvider` is the store of spec 02 section 4.3, created once per page so two runs
 * cannot share state across a navigation. It is a client component around server-rendered
 * children, so the markup above is still server HTML; only the parts that read a selector hydrate.
 *
 * `GraphSlot` is filled by G-4 (#16) and G-9 (#21). `StageStoreProvider` is the stage's own state —
 * the narrative, which `text-delta` feeds and the graph store never sees (rule 2, spec 03
 * section 3) — and it wraps the run source as well as the stage, because the source writes to both.
 */
export default function Page(): ReactNode {
  return (
    <GraphStoreProvider config={registry.config}>
      <StageStoreProvider>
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

        <FixtureRunner />
      </StageStoreProvider>
    </GraphStoreProvider>
  );
}
