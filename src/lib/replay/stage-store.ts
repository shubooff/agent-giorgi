"use client";

import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { tokens } from "@/lib/motion/tokens";
import type { Release } from "./pacer";
import {
  advance,
  retarget,
  settledAt,
  type StageClock,
  shownText,
  stageMsAt,
  towardClock,
  type Typing,
} from "./stage";

// The stage of D-053, as D-056 places it: presentation, never run state. It is not the run store
// and never reaches the reducer (rule 2), and it is not the UI store, which holds no timing of a run
// (spec 02 §9.2). The page's run player tells it when a paced run begins and each wait the pacer
// decides; the timeline reads the clock and the think and answer lines type from it.
//
// The frame loops live here and not in a component: they move no element and animate no property
// (rule 8's choreography is CSS and the Web Animations API, and the script forbids
// requestAnimationFrame under src/components/). One loop advances the clock's display time while it
// runs; each typed line runs its own while it has characters left. Neither runs under reduced
// motion, in a fixture state or after the run, because nothing schedules one there.

export type StageSnapshot = {
  // The clock between the last released event and the next, or none.
  readonly clock: StageClock | null;
  // The clock's run time at the last frame, in whole trace milliseconds; null with no clock.
  readonly ms: number | null;
  // Whether the model's text is typed: a paced run started by the page's player, motion allowed.
  readonly typing: boolean;
  // How many runs the page's player has begun. The state route's own player tells the stage
  // nothing, so the wires hold their tickets only while this is 0 (spec 03 section 9.2; review of
  // batch b-11, finding 3).
  readonly runs: number;
};

export type Stage = {
  // A paced run begins: the clock stops, and the text types when `animate` (D-053 item 4).
  readonly begin: (animate: boolean) => void;
  // The pacer decided a wait (D-056): the clock runs toward the next event over it.
  readonly schedule: (release: Release) => void;
  // A clock scheduled by an event source other than the pacer's replay path (the live adapter's
  // `follow`, S-1).
  readonly run: (clock: StageClock | null) => void;
  // Stop the clock, the text as it is.
  readonly clear: () => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: () => StageSnapshot;
};

const QUIET: StageSnapshot = { clock: null, ms: null, typing: false, runs: 0 };

function now(): number {
  return performance.now();
}

export function createStage(): Stage {
  let state: StageSnapshot = QUIET;
  let animate = false;
  let frame = 0;
  const listeners = new Set<() => void>();

  const set = (next: StageSnapshot): void => {
    if (
      next.clock === state.clock &&
      next.ms === state.ms &&
      next.typing === state.typing &&
      next.runs === state.runs
    ) {
      return;
    }
    state = next;
    for (const listener of listeners) listener();
  };
  const stop = (): void => {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
  };
  const tick = (time: number): void => {
    const clock = state.clock;
    frame = 0;
    if (clock === null) return;
    set({ ...state, ms: Math.floor(stageMsAt(clock, time)) });
    if (!settledAt(clock, time)) frame = requestAnimationFrame(tick);
  };
  const start = (clock: StageClock | null): void => {
    stop();
    if (clock === null || !animate) {
      set({ ...state, clock: null, ms: null });
      return;
    }
    set({ ...state, clock, ms: clock.fromMs });
    frame = requestAnimationFrame(tick);
  };

  return {
    begin: (motion) => {
      animate = motion;
      stop();
      set({ clock: null, ms: null, typing: motion, runs: state.runs + 1 });
    },
    schedule: (release) => {
      start(towardClock(release, now()));
    },
    run: start,
    clear: () => {
      stop();
      set({ ...state, clock: null, ms: null });
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => state,
  };
}

const StageContext = createContext<Stage | null>(null);

// One stage per page, next to the run store, so nothing is shared across navigations.
export function StageProvider(props: { readonly children: ReactNode }): ReactNode {
  const [stage] = useState(createStage);
  return createElement(StageContext.Provider, { value: stage }, props.children);
}

export function useStage(): Stage {
  const stage = useContext(StageContext);
  if (stage === null) throw new Error("the stage's hooks must be used within StageProvider");
  return stage;
}

function quiet(): StageSnapshot {
  return QUIET;
}

// The clock and the typing switch. The server's snapshot is quiet, so a hydrated page matches the
// prerendered one. The snapshot changes on every frame of a running clock: only the timeline, which
// draws the clock, reads it whole.
export function useStageSnapshot(): StageSnapshot {
  const stage = useStage();
  return useSyncExternalStore(stage.subscribe, stage.snapshot, quiet);
}

function notTyping(): boolean {
  return false;
}

// The typing switch alone, for the think line and the Answer tab's line: a boolean, so the clock's
// frames do not re-render them (review of batch b-11, finding 4).
export function useStageTyping(): boolean {
  const stage = useStage();
  return useSyncExternalStore(stage.subscribe, () => stage.snapshot().typing, notTyping);
}

type Typer = {
  readonly set: (text: string, animate: boolean) => void;
  readonly stop: () => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly shown: () => string;
};

// One typed line: it reveals its text one character every `msPerChar`, continuing when the text
// extends what is shown (D-053 item 4).
function createTyper(msPerChar: number): Typer {
  let typing: Typing = { text: "", shown: 0 };
  let frame = 0;
  // Where the running reveal started: how much was shown, and when.
  let from = 0;
  let startedAt = 0;
  const listeners = new Set<() => void>();

  const emit = (next: Typing): void => {
    const changed = next.text !== typing.text || next.shown !== typing.shown;
    typing = next;
    if (changed) for (const listener of listeners) listener();
  };
  const stop = (): void => {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
  };
  const step = (time: number): void => {
    emit(advance(typing, from, time - startedAt, msPerChar));
    frame = typing.shown < typing.text.length ? requestAnimationFrame(step) : 0;
  };

  return {
    set: (text, animate) => {
      if (!animate) {
        stop();
        emit({ text, shown: text.length });
        return;
      }
      const next = retarget(typing, text);
      // A cut (the text no longer extends what was shown) restarts the reveal from what is kept.
      if (next.shown !== typing.shown || frame === 0) {
        stop();
        from = next.shown;
        startedAt = now();
      }
      emit(next);
      if (next.shown < text.length && frame === 0) frame = requestAnimationFrame(step);
    },
    stop,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    shown: () => shownText(typing),
  };
}

// The part of `text` shown so far: the whole text unless `animate`. Only the recorded text is ever
// shown, a prefix of it; the accessible text is the whole (`TypedText`).
export function useTyped(text: string, animate: boolean): string {
  const [typer] = useState(() => createTyper(tokens.duration["type-char"]));
  useEffect(() => {
    typer.set(text, animate);
  }, [typer, text, animate]);
  useEffect(() => () => typer.stop(), [typer]);
  const shown = useSyncExternalStore(typer.subscribe, typer.shown, () => text);
  if (!animate) return text;
  // Before the effect above has seen a new text, what was shown is kept only where it is the new
  // text's own beginning.
  return shownText(retarget({ text: shown, shown: shown.length }, text));
}
