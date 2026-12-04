"use client";

import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import {
  ASSEMBLY_ELEMENTS,
  BOOT_FRAME,
  BOOT_KEY,
  type BootLine,
  assemblyMs,
  barScale,
  holdEndsAt,
  lineAt,
} from "@/lib/boot";
import { tokens } from "@/lib/motion/tokens";
import type { RunState } from "@/lib/run/state";
import { useRunSnapshot } from "@/lib/run/store";
import { type UiFields, useBootRequests, useSetUi, useUiSnapshot } from "@/lib/ui/store";
import { Mark } from "./Mark";

// The boot overlay of spec 02 section 12. The server renders it `hidden` and empty; the inline head
// script (`bootScript`, src/lib/boot.ts) sets `data-boot` on <html> before the first paint, and CSS
// then shows the overlay's canvas and holds the board at its start state until this island takes
// over. It is `aria-hidden` and holds nothing focusable.
//
// Phases:
// - `off`: nothing shows. Where it starts on a page whose script set nothing (the key is set,
//   reduced motion, another fixture state).
// - `play`: the lines arrive one every `boot-line`; any key, click or tap skips to the fade.
// - `fade`: the overlay fades over `boot-fade` while the board assembles behind it.
// - `hold`: the state route's `boot` frame (spec 03 section 9.2): six lines, the bar at 75%, no
//   timer and no animation.
// - `still`: a replay under reduced motion: every line at once, no animation, gone on any key or
//   click, and the board is not touched.
//
// A replay comes from the UI store's `bootRequest` (the top bar's mark and `/replay`, U-9), and is
// refused while a run is in progress: `running`, or a draft waiting for its approval.

type Phase = "off" | "play" | "fade" | "hold" | "still";

type View = { readonly phase: Phase; readonly shown: number };

const OFF: View = { phase: "off", shown: 0 };

// Whether a key is set never decides a replay, and a refused storage only means the boot plays
// again next time: cosmetic, never an error (spec 02 section 12).
function markSeen(): void {
  try {
    sessionStorage.setItem(BOOT_KEY, "1");
  } catch {
    // Storage refused.
  }
}

function reducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function setBoot(value: string | null): void {
  const root = document.documentElement;
  if (value === null) root.removeAttribute("data-boot");
  else root.setAttribute("data-boot", value);
}

type Deps = {
  readonly lines: number;
  readonly setUi: (fields: Partial<UiFields>) => void;
  readonly getUi: () => UiFields;
  readonly getRun: () => RunState;
};

// The sequence, outside React: its phase, its timers and the <html> attribute. The island renders
// its view through `useSyncExternalStore`, whose server snapshot is `off`, so the hydrated page
// matches the server's HTML and the effects below only start, replay or skip it.
function createSequence(deps: Deps): {
  readonly subscribe: (listener: () => void) => () => void;
  readonly view: () => View;
  readonly mount: () => () => void;
  readonly replay: () => void;
  readonly skip: (event: Event) => void;
} {
  let view: View = OFF;
  let timers: number[] = [];
  // When the sequence started, so the click or key that asked for a replay never also skips it.
  let startedAt = 0;
  const listeners = new Set<() => void>();

  const show = (next: View): void => {
    view = next;
    for (const listener of listeners) listener();
  };
  const clear = (): void => {
    for (const id of timers) window.clearTimeout(id);
    timers = [];
  };
  const after = (ms: number, fn: () => void): void => {
    timers.push(window.setTimeout(fn, ms));
  };

  // After the assembly, on desktop and tablet, the drawer opens on the Answer tab's welcome pane
  // (spec 02 section 12), unless it is already open or a run has started meanwhile.
  const welcome = (): void => {
    if (!matchMedia("(min-width: 768px)").matches) return;
    if (deps.getUi().drawerOpen || deps.getRun().status !== "idle") return;
    deps.setUi({ drawerOpen: true, tab: "answer" });
  };

  const finish = (): void => {
    if (view.phase !== "play") return;
    clear();
    markSeen();
    deps.setUi({ bootSeen: true });
    show({ phase: "fade", shown: deps.lines });
    setBoot("assemble");
    after(tokens.duration["boot-fade"], () => {
      show(OFF);
    });
    after(assemblyMs(ASSEMBLY_ELEMENTS), () => {
      setBoot(null);
      welcome();
    });
  };

  const play = (): void => {
    clear();
    startedAt = performance.now();
    deps.setUi({ bootSeen: false });
    setBoot("play");
    show({ phase: "play", shown: 0 });
    for (let index = 0; index < deps.lines; index += 1) {
      after(lineAt(index), () => {
        show({ phase: "play", shown: index + 1 });
      });
    }
    after(holdEndsAt(deps.lines), finish);
  };

  const still = (): void => {
    clear();
    startedAt = performance.now();
    deps.setUi({ bootSeen: false });
    show({ phase: "still", shown: deps.lines });
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    view: () => view,
    // The page as the head script left it. `play` too: a development build's Strict Mode mounts
    // twice, and the first mount has already moved "" to "play".
    mount: () => {
      const state = document.documentElement.getAttribute("data-boot");
      if (state === "hold") show({ phase: "hold", shown: BOOT_FRAME.lines });
      else if (state === "" || state === "play") play();
      else deps.setUi({ bootSeen: true });
      return clear;
    },
    // The mark or `/replay`. Ignored while a sequence shows, and while a run is in progress (spec
    // 02 section 12). A played replay closes the drawer, as the board assembles from nothing; the
    // still list under reduced motion leaves the board, the drawer included, as it was (review of
    // batch b-9, finding 3).
    replay: () => {
      if (view.phase !== "off") return;
      const status = deps.getRun().status;
      if (status === "running" || status === "awaiting-approval") return;
      if (reducedMotion()) {
        still();
        return;
      }
      deps.setUi({ drawerOpen: false });
      play();
    },
    skip: (event) => {
      if (event.timeStamp < startedAt) return;
      if (view.phase === "play") finish();
      else if (view.phase === "still") {
        deps.setUi({ bootSeen: true });
        show(OFF);
      }
    },
  };
}

export function BootOverlay(props: {
  readonly uri: string;
  readonly lines: readonly BootLine[];
  readonly skipKey: string;
  readonly skipTap: string;
}): ReactNode {
  const { uri, lines, skipKey, skipTap } = props;
  const setUi = useSetUi();
  const getUi = useUiSnapshot();
  const getRun = useRunSnapshot();
  const onRequest = useBootRequests();
  const [sequence] = useState(() => createSequence({ lines: lines.length, setUi, getUi, getRun }));
  const view = useSyncExternalStore(sequence.subscribe, sequence.view, () => OFF);

  useEffect(() => sequence.mount(), [sequence]);
  useEffect(() => onRequest(sequence.replay), [onRequest, sequence]);

  // Any key skips; the key is not consumed, so it also does its own work (spec 02 section 12).
  const listening = view.phase === "play" || view.phase === "still";
  useEffect(() => {
    if (!listening) return;
    document.addEventListener("keydown", sequence.skip);
    return () => {
      document.removeEventListener("keydown", sequence.skip);
    };
  }, [listening, sequence]);

  const rows =
    view.phase === "hold" ? lines.slice(0, BOOT_FRAME.lines) : lines.slice(0, view.shown);
  const bar =
    view.phase === "hold"
      ? BOOT_FRAME.bar
      : view.phase === "off"
        ? 0
        : barScale(view.shown, lines.length);
  const leader = ` ${".".repeat(60)}`;

  return (
    <div
      className="boot"
      data-region="boot"
      data-phase={view.phase}
      data-done={view.phase === "fade" ? "" : undefined}
      aria-hidden="true"
      hidden={view.phase === "off"}
      onClick={(event) => {
        sequence.skip(event.nativeEvent);
      }}
    >
      <div className="boot__in">
        <div className="boot__id">
          <Mark className="boot__mark" />
          {uri}
        </div>
        <ol>
          {rows.map((line) =>
            line.indent ? (
              <li key={line.label} data-more="">
                <span>{line.label}</span>
                <span className="dots" />
                <span className="r" />
              </li>
            ) : (
              <li key={line.label}>
                <span>› {line.label}</span>
                <span className="dots">{leader}</span>
                <span className="r" data-k={line.signal ?? undefined}>
                  {line.value}
                </span>
              </li>
            ),
          )}
        </ol>
        <div className="boot__bar">
          <i style={{ transform: `scaleX(${bar})` }} />
        </div>
        <div className="boot__skip type-mono-badge">
          <span className="k-hint">{skipKey}</span>
          <span className="t-hint">{skipTap}</span>
        </div>
      </div>
    </div>
  );
}
