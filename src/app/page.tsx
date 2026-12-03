import type { ReactNode } from "react";
import { Board } from "@/components/board/Board";
import { FixtureRunner } from "@/components/replay/FixtureRunner";
import { RunPlayer } from "@/components/replay/RunPlayer";
import { TopBar } from "@/components/shell/TopBar";
import { TraceMetaProvider } from "@/components/shell/trace-meta";
import { e2e } from "@/env";
import { registry } from "@/lib/content/registry";
import { QUERY_FIXTURES, STATE_PRESETS } from "@/lib/replay/state-presets";
import { RunStoreProvider } from "@/lib/run/store";
import { UiStoreProvider } from "@/lib/ui/store";

// Spec 02 section 1: `/` is a static Server Component, complete in its first HTML (rule 9). The
// stores are created once per page (spec 02 section 9) around the server-rendered regions, and the
// islands of spec 02 section 4.2 read them from inside. The run store gets the config slice its
// selectors read.
export const dynamic = "error";

export default function Page(): ReactNode {
  const { model, tools, contextCards } = registry.config;
  return (
    <RunStoreProvider config={{ model, tools, contextCards }}>
      <UiStoreProvider>
        <TraceMetaProvider>
          {/* Until S-6 records traces, a query plays its fixture, and only in a build made with the
              flag (rule 19, `query-source.ts`). */}
          <RunPlayer queryFixtures={e2e ? QUERY_FIXTURES : null}>
            <TopBar />
            <Board />
            <div className="boot" data-region="boot" aria-hidden="true" hidden />
            {/* The state route (spec 03 section 9). The preset table names the fixtures, so it
                is handed over only in a build made with the flag (rule 19). */}
            <FixtureRunner presets={e2e ? STATE_PRESETS : null} />
          </RunPlayer>
        </TraceMetaProvider>
      </UiStoreProvider>
    </RunStoreProvider>
  );
}
