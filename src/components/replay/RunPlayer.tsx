"use client";

import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { createPlayer, type Player } from "@/lib/replay/player";
import { useApply } from "@/lib/run/store";
import { type TraceMeta, useSetTraceMeta } from "@/components/shell/trace-meta";
import type { Trace } from "@/lib/schema";

// Spec 03 sections 1 and 2: the page's one replay player, which runs a trace through the pacer
// into `apply`. It draws nothing; it holds one player for the page, so a second run started while
// one plays is the player's restart path (a chip clicked mid-run starts again at index 0), and it
// writes the badge's envelope before the run starts. The controls that start runs (chips, tool
// cards, `/whoami`, U-9) reach it through `usePlayTrace()`.
type Play = (trace: Trace, meta: TraceMeta) => ReturnType<Player["play"]>;

const RunPlayerContext = createContext<Play | null>(null);

export function RunPlayer(props: { children: ReactNode }): ReactNode {
  const apply = useApply();
  const setMeta = useSetTraceMeta();
  // The pacer is chosen per run, from the width and motion setting when the run starts.
  const [player] = useState(() => createPlayer({ apply }));
  // A run in flight when the page unmounts the player (a soft navigation) stops there, rather than
  // writing to a store nothing shows (spec 03 section 2).
  useEffect(() => () => player.cancel(), [player]);
  const play: Play = (trace, meta) => {
    setMeta(meta);
    return player.play(trace);
  };
  return createElement(RunPlayerContext.Provider, { value: play }, props.children);
}

export function usePlayTrace(): Play {
  const play = useContext(RunPlayerContext);
  if (play === null) throw new Error("usePlayTrace must be used within RunPlayer");
  return play;
}
