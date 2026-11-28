"use client";

import { useEffect } from "react";
import { setRunStarter } from "@/components/dock/run-adapter";
import { useApply } from "@/lib/graph/store";
import { loadTrace, runErrorEvent } from "@/lib/replay/load";
import { createPlayer } from "@/lib/replay/player";
import { traceSource } from "@/lib/replay/traces";
import { traceMetaOf, useSetTraceMeta } from "./trace-meta";

/**
 * The thing a query chip reaches (spec 02 section 9). It registers one starter with the dock's
 * seam and renders nothing: the chips import `startRun` and know nothing about the player.
 *
 * A chip clicked while its own run is playing **restarts** it (ruling P4): the player's `play`
 * moves its own token, so the run holding the old one stops at its next check, and the trace's
 * `run-start` carries a new `runId`, which resets the state (spec 02 section 4.2). There is no
 * "already running" guard here, and there must not be one.
 *
 * A missing or malformed recording surfaces as a `run-error` through the normal path rather than
 * throwing, which is what the loader returns and what spec 02 section 9's edge case asks for.
 */
export function RunPlayer(): null {
  const apply = useApply();
  const setMeta = useSetTraceMeta();

  useEffect(() => {
    const controller = new AbortController();
    const player = createPlayer({ apply, signal: controller.signal });

    setRunStarter((queryId) => {
      void (async () => {
        const loaded = await loadTrace(queryId, traceSource);
        if (controller.signal.aborted) return;
        if (!loaded.ok) {
          apply(runErrorEvent(loaded.message));
          return;
        }
        // The envelope reaches the mode badge, never the graph store: a recording date is a
        // property of the file and not of anything that happened in the run (rule 2).
        setMeta(traceMetaOf(loaded.trace));
        await player.play(loaded.trace);
      })();
    });

    return () => {
      setRunStarter(null);
      controller.abort();
      player.cancel();
    };
  }, [apply, setMeta]);

  return null;
}
