import type { ReactNode } from "react";
import { Board } from "@/components/board/Board";
import { FixtureRunner } from "@/components/replay/FixtureRunner";
import { RunPlayer } from "@/components/replay/RunPlayer";
import { BootOverlay } from "@/components/shell/BootOverlay";
import { JsonLd } from "@/components/shell/JsonLd";
import { TopBar } from "@/components/shell/TopBar";
import { TraceMetaProvider } from "@/components/shell/trace-meta";
import { e2e, siteOrigin } from "@/env";
import { bootLines } from "@/lib/boot";
import { profilePage } from "@/lib/content/json-ld";
import { registry } from "@/lib/content/registry";
import { currentRelease } from "@/lib/release";
import { contactSequence } from "@/lib/replay/contact-sequence";
import { QUERY_FIXTURES, STATE_PRESETS } from "@/lib/replay/state-presets";
import { StageProvider } from "@/lib/replay/stage-store";
import { RunStoreProvider } from "@/lib/run/store";
import { UiStoreProvider } from "@/lib/ui/store";

// Spec 02 section 1: `/` is a static Server Component, complete in its first HTML (rule 9). The
// stores are created once per page (spec 02 section 9) around the server-rendered regions, and the
// islands of spec 02 section 4.2 read them from inside. The run store gets the config slice its
// selectors read.
export const dynamic = "error";

export default async function Page(): Promise<ReactNode> {
  const { model, tools, contextCards, identity, repository, ui } = registry.config;
  // The scripted contact run (spec 03 section 8.1, #174): the real gate and evaluator, run here as
  // `/` prerenders, in every build. It runs on the server because the gate reads the content.
  const contactRun = await contactSequence(registry.config);
  return (
    <>
      <JsonLd data={profilePage(registry, siteOrigin())} />
      <RunStoreProvider config={{ model, tools, contextCards }}>
        <UiStoreProvider>
          <TraceMetaProvider>
            <StageProvider>
              {/* A query plays its recording from `/traces/<queryId>` (S-6, D-073); in a build made with
              the flag, a query a fixture covers plays the fixture (rule 19, `query-source.ts`). The
              contact query plays the scripted run (#174, #248). */}
              <RunPlayer queryFixtures={e2e ? QUERY_FIXTURES : null} contactRun={contactRun}>
                <TopBar />
                <Board stateRoute={e2e} />
                {/* Spec 02 section 12: rendered hidden and empty; the head script and the island show it. */}
                <BootOverlay
                  uri={identity.uri}
                  lines={bootLines(registry, currentRelease(repository))}
                  skipKey={ui.boot.skipKey}
                  skipTap={ui.boot.skipTap}
                />
                {/* The state route (spec 03 section 9). The preset table names the fixtures, so it
                is handed over only in a build made with the flag (rule 19). */}
                <FixtureRunner presets={e2e ? STATE_PRESETS : null} />
              </RunPlayer>
            </StageProvider>
          </TraceMetaProvider>
        </UiStoreProvider>
      </RunStoreProvider>
    </>
  );
}
