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
import { type LivePlay, playLive as playLiveBody, startLiveRun } from "@/lib/agent/live-source";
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
// into the same `apply` as a replay (rule 4). Whatever is on the board keeps playing until the
// server accepts the run (correctness 5 of the review of batch b-19): only then is the replay or
// the earlier live run stopped and the stage begun, so a refusal leaves the board as it was.
//
// One live question at a time (Y-2, spec 03 section 3.2): while one waits for the server's answer
// or plays, another is refused as `busy` and makes no request. It is refused rather than started
// in its place because every request the server accepts reserves a run's worst case on the day's
// budget and counts against the visitor's per-IP allowance (spec 06 section 5), so a second Enter
// would spend a second run to abandon the first. The chips, the tool cards and the commands still
// start their recorded runs, and doing so aborts the live run, as any start does.
//
// It resolves with a `LivePlay` (`src/lib/agent/live-source.ts`) once the run has ended, been
// cancelled or been refused. `onAccept` is told when the server has accepted the run, before its
// first event is applied.
type PlayLive = (prompt: string, options?: { readonly onAccept?: () => void }) => Promise<LivePlay>;

type RunPlayerValue = {
  readonly play: Play;
  readonly playQuery: PlayQuery;
  readonly playLive: PlayLive;
  // Stops the live question in flight, the request or its run, as every start does: the boot's
  // replay calls it (D-077 item 3, finding 2 of the review of batch b-25).
  readonly stopLive: () => void;
};

const RunPlayerContext = createContext<RunPlayerValue | null>(null);

export function RunPlayer(props: {
  readonly children: ReactNode;
  // The fixture a query plays in place of its recording, in a build made with the flag alone; null
  // otherwise, and every query plays `traces/<queryId>.json` (`query-source.ts`, rule 19, D-074).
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

  const playLive: PlayLive = async (prompt, options) => {
    if (live.busy()) return { kind: "busy" };
    const controller = live.request();
    const started = await startLiveRun(prompt, controller.signal);
    if (!started.ok) {
      live.finish(controller);
      if (started.cancelled) return { kind: "cancelled" };
      const { refusal, status, retryAfterSec } = started;
      return { kind: "refused", refusal, status, retryAfterSec };
    }
    if (controller.signal.aborted) {
      live.finish(controller);
      await started.body.cancel().catch(() => {});
      return { kind: "cancelled" };
    }
    // Accepted: from here this run owns the board, as any other start would.
    live.accept(controller);
    tickets.take();
    carry(null);
    player.cancel();
    // The badge reads LIVE from the run's mode; a live run has no envelope (spec 03 section 2).
    setMeta(null);
    options?.onAccept?.();
    const pacing = viewportPacing();
    stage.begin(!pacing.reducedMotion);
    const played = await playLiveBody(started.body, {
      apply,
      pacer: createPacer({ costs: costTable(pacing) }),
      onClock: stage.run,
      signal: controller.signal,
    });
    live.finish(controller);
    // A recorded start or the unmount stopped it: that is a cancel, whatever the run had dropped,
    // so nothing is said of it under the run that replaced it (finding 1 of the review of batch
    // b-25). The contact query and a trace in hand apply their `run-start` before this settles.
    if (played.outcome === "cancelled") return { kind: "cancelled" };
    return { kind: "played", outcome: played.outcome, dropped: played.dropped };
  };

  return createElement(
    RunPlayerContext.Provider,
    { value: { play, playQuery, playLive, stopLive } },
    props.children,
  );
}

// The abort controllers of the live path, behind methods so the component never writes to a value
// `useState` returned: the request waiting for the server's answer, and the run that is playing.
// They are two because a request that is refused must not stop the run on the board (correctness
// 5); every other start, and the unmount, stops both. `busy` is true while either is held, which
// is while a live question is in flight (Y-2).
function createLiveSlot(): {
  busy: () => boolean;
  request: () => AbortController;
  accept: (controller: AbortController) => void;
  stop: () => void;
  finish: (controller: AbortController) => void;
} {
  let waiting: AbortController | null = null;
  let current: AbortController | null = null;
  return {
    busy: () => waiting !== null || current !== null,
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

// Post a question to the live endpoint and play its run: the ask box with live mode on (Y-2).
export function usePlayLive(): PlayLive {
  return useRunPlayer().playLive;
}

// Stop the live question in flight, a request still waiting for the server included: the boot's
// replay, by the brand or `/replay`, before it starts (D-077 item 3).
export function useStopLive(): () => void {
  return useRunPlayer().stopLive;
}
