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
import { costTable, createPacer, viewportPacing } from "@/lib/replay/pacer";
import { playLive as playLiveBody, startLiveRun, type LiveStart } from "@/lib/agent/live-source";
import { useStage } from "@/lib/replay/stage-store";
import { type QueryFixtures, querySource } from "@/lib/replay/query-source";
import { useApply } from "@/lib/run/store";
import { type ContactCarry, useSetUi, useUiSnapshot } from "@/lib/ui/store";
import { type TraceMeta, traceMetaOf, useSetTraceMeta } from "@/components/shell/trace-meta";
import type { Trace } from "@/lib/schema";

// Spec 03 sections 1 and 2: the page's one replay player, which runs a trace through the pacer
// into `apply`. It draws nothing; it holds one player for the page, so a second run started while
// one plays is the player's restart path (a chip clicked mid-run starts again at index 0), and it
// writes the badge's envelope before the run starts. The contact query plays the scripted
// sequence the page hands over (#174); every other query loads its trace. The controls that start
// runs reach it through `usePlayQuery()` (the chips, the tool cards and `/whoami`, U-9) or
// `usePlayTrace()` (a trace in hand, such as the MCP tab's recorded call).
//
// Every start also settles `Start again`'s carry (spec 03 section 8.3, #190): the carry belongs to
// the replay it was made for. `playQuery(queryId, { carry })` writes it as that replay starts;
// every other start writes null, and so does that replay's own load when it fails, so the only
// draft card that can take it is the one its replay reaches. It is the visitor's text, kept in the
// UI store and never in the run (rule 2).
type Play = (trace: Trace, meta: TraceMeta) => ReturnType<Player["play"]>;
type PlayQuery = (queryId: string, options?: { readonly carry?: ContactCarry }) => void;

// A live run (spec 04 section 3.6): the prompt is posted to `/api/agent` and its events are paced
// into the same `apply` as a replay (rule 4). Resolves with the refusal when the server did not
// start a run, for the ask box to show, and with `cancelled` when a newer start or the unmount
// aborted the request. Whatever is on the board keeps playing until the server accepts the run
// (correctness 5 of the review of batch b-19): only then is the replay or the earlier live run
// stopped and the stage begun, so a refusal (live-off at launch) leaves the board as it was.
// Nothing calls it until Y-2 wires the ask box (spec 03 section 3.2); S-1 leaves it as the seam.
type PlayLive = (prompt: string) => Promise<LiveStart>;

type RunPlayerValue = {
  readonly play: Play;
  readonly playQuery: PlayQuery;
  readonly playLive: PlayLive;
};

const RunPlayerContext = createContext<RunPlayerValue | null>(null);

export function RunPlayer(props: {
  readonly children: ReactNode;
  // The fixture a query plays in place of its recording, in a build made with the flag alone; null
  // otherwise, and every query plays `traces/<queryId>.json` (`query-source.ts`, rule 19, D-073).
  readonly queryFixtures: QueryFixtures | null;
  // The scripted contact run (spec 03 section 8.1, #174), built on the server when the page
  // prerenders, in every build: its query plays it, never a fixture or a recording.
  readonly contactRun: Trace;
}): ReactNode {
  const apply = useApply();
  const setMeta = useSetTraceMeta();
  const setUi = useSetUi();
  const getUi = useUiSnapshot();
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
  // The live run in flight, if any: every start aborts it, as every start cancels the player.
  const [live] = useState(createLiveSlot);
  const stopLive = (): void => live.stop();
  useEffect(
    () => () => {
      player.cancel();
      live.stop();
    },
    [player, live],
  );

  // A run begins on the stage with the motion setting its pacer's table is chosen from.
  const begin = (trace: Trace): ReturnType<Player["play"]> => {
    stage.begin(!viewportPacing().reducedMotion);
    return player.play(trace);
  };

  // Written only when it changes, so a start with no carry to drop writes nothing.
  const carry = (value: ContactCarry | null): void => {
    if (getUi().contactCarry !== value) setUi({ contactCarry: value });
  };

  const play: Play = (trace, meta) => {
    stopLive();
    tickets.take();
    carry(null);
    setMeta(meta);
    return begin(trace);
  };

  const playQuery: PlayQuery = (queryId, options) => {
    stopLive();
    const ticket = tickets.take();
    carry(options?.carry ?? null);
    if (queryId === props.contactRun.queryId) {
      // Nothing to load: the trace is in hand, so this start plays at once and the badge says
      // `REPLAY · scripted` (spec 03 section 2).
      setMeta({ kind: "scripted" });
      void begin(props.contactRun);
      return;
    }
    void loadTrace(queryId, querySource(props.queryFixtures)).then((loaded) => {
      if (!tickets.isLatest(ticket)) return;
      if (!loaded.ok) {
        // The replay a carry was made for never reaches a draft.
        carry(null);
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

  const playLive: PlayLive = async (prompt) => {
    // A newer question supersedes a request still waiting for its answer, and nothing else yet.
    const controller = live.request();
    const started = await startLiveRun(prompt, controller.signal);
    if (!started.ok) {
      live.finish(controller);
      return started;
    }
    if (controller.signal.aborted) {
      await started.body.cancel().catch(() => {});
      return { ok: false, cancelled: true };
    }
    // Accepted: from here this run owns the board, as any other start would.
    live.accept(controller);
    tickets.take();
    carry(null);
    player.cancel();
    // The badge reads LIVE from the run's mode; a live run has no envelope (spec 03 section 2).
    setMeta(null);
    const pacing = viewportPacing();
    stage.begin(!pacing.reducedMotion);
    await playLiveBody(started.body, {
      apply,
      pacer: createPacer({ costs: costTable(pacing) }),
      onClock: stage.run,
      signal: controller.signal,
    });
    live.finish(controller);
    return started;
  };

  return createElement(
    RunPlayerContext.Provider,
    { value: { play, playQuery, playLive } },
    props.children,
  );
}

// The abort controllers of the live path, behind methods so the component never writes to a value
// `useState` returned: the request waiting for the server's answer, and the run that is playing.
// They are two because a request that is refused must not stop the run on the board (correctness
// 5); every other start, and the unmount, stops both.
function createLiveSlot(): {
  request: () => AbortController;
  accept: (controller: AbortController) => void;
  stop: () => void;
  finish: (controller: AbortController) => void;
} {
  let waiting: AbortController | null = null;
  let current: AbortController | null = null;
  return {
    request: () => {
      waiting?.abort();
      waiting = new AbortController();
      return waiting;
    },
    accept: (controller) => {
      if (waiting === controller) waiting = null;
      if (current !== controller) current?.abort();
      current = controller;
    },
    stop: () => {
      waiting?.abort();
      waiting = null;
      current?.abort();
      current = null;
    },
    finish: (controller) => {
      if (waiting === controller) waiting = null;
      if (current === controller) current = null;
    },
  };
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

// Post a question to the live endpoint and play its run (S-1's seam for Y-2's ask box).
export function usePlayLive(): PlayLive {
  return useRunPlayer().playLive;
}
