"use client";

import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { createPlayer, ownRunId, type Player } from "@/lib/replay/player";
import { loadTrace, runErrorEvent } from "@/lib/replay/load";
import { viewportPacing } from "@/lib/replay/pacer";
import { useStage } from "@/lib/replay/stage-store";
import { type QueryFixtures, querySource } from "@/lib/replay/query-source";
import { useApply } from "@/lib/run/store";
import { type TraceMeta, traceMetaOf, useSetTraceMeta } from "@/components/shell/trace-meta";
import type { Trace } from "@/lib/schema";

// Spec 03 sections 1 and 2: the page's one replay player, which runs a trace through the pacer
// into `apply`. It draws nothing; it holds one player for the page, so a second run started while
// one plays is the player's restart path (a chip clicked mid-run starts again at index 0), and it
// writes the badge's envelope before the run starts. The controls that start runs reach it through
// `usePlayQuery()` (the chips, the tool cards and `/whoami`, U-9) or `usePlayTrace()` (a trace in
// hand, such as the MCP tab's recorded call).
type Play = (trace: Trace, meta: TraceMeta) => ReturnType<Player["play"]>;
type PlayQuery = (queryId: string) => void;

type RunPlayerValue = { readonly play: Play; readonly playQuery: PlayQuery };

const RunPlayerContext = createContext<RunPlayerValue | null>(null);

export function RunPlayer(props: {
  readonly children: ReactNode;
  // The fixture each query plays until S-6 records `traces/`; null in a build without the flag
  // (`query-source.ts`, rule 19).
  readonly queryFixtures: QueryFixtures | null;
}): ReactNode {
  const apply = useApply();
  const setMeta = useSetTraceMeta();
  // The stage clock and the typing follow this player's runs only (D-053, D-056): the state route's
  // own player is instant and tells the stage nothing, so a fixture state shows no clock.
  const stage = useStage();
  // The pacer is chosen per run, from the width and motion setting when the run starts, and tells
  // the stage of each wait it decides.
  const [player] = useState(() => createPlayer({ apply, onSchedule: stage.schedule }));
  // Each start takes a ticket. A query's trace loads before it plays, so a later start, made while
  // it loads, must win: a load that finishes after a newer start plays nothing.
  const [tickets] = useState(createTickets);
  // A run in flight when the page unmounts the player (a soft navigation) stops there, rather than
  // writing to a store nothing shows (spec 03 section 2).
  useEffect(() => () => player.cancel(), [player]);

  // A run begins on the stage with the motion setting its pacer's table is chosen from.
  const begin = (trace: Trace): ReturnType<Player["play"]> => {
    stage.begin(!viewportPacing().reducedMotion);
    return player.play(trace);
  };

  const play: Play = (trace, meta) => {
    tickets.take();
    setMeta(meta);
    return begin(trace);
  };

  const playQuery: PlayQuery = (queryId) => {
    const ticket = tickets.take();
    void loadTrace(queryId, querySource(props.queryFixtures)).then((loaded) => {
      if (!tickets.isLatest(ticket)) return;
      if (!loaded.ok) {
        // Nothing plays in the query's place (D-031): the run in progress stops, and the board
        // shows the loader's message as a run of its own, with a runId from the play count, so the
        // reducer takes it after a finished run too (spec 03 section 2, D-049).
        player.cancel();
        stage.clear();
        apply(runErrorEvent(loaded.message, ownRunId(queryId)));
        return;
      }
      setMeta(traceMetaOf(loaded.trace));
      void begin(loaded.trace);
    });
  };

  return createElement(RunPlayerContext.Provider, { value: { play, playQuery } }, props.children);
}

function createTickets(): { take: () => number; isLatest: (ticket: number) => boolean } {
  let latest = 0;
  return {
    take: () => {
      latest += 1;
      return latest;
    },
    isLatest: (ticket) => ticket === latest,
  };
}

function useRunPlayer(): RunPlayerValue {
  const value = useContext(RunPlayerContext);
  if (value === null) throw new Error("the run player's hooks must be used within RunPlayer");
  return value;
}

export function usePlayTrace(): Play {
  return useRunPlayer().play;
}

// Play a featured query's recorded run by its id: what a chip, a tool card and `/whoami` do.
export function usePlayQuery(): PlayQuery {
  return useRunPlayer().playQuery;
}
