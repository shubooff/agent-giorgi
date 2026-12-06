"use client";

import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { BOOT_FRAME, type BootLine, barScale } from "@/lib/boot";
import { useStopLive } from "@/components/replay/RunPlayer";
import { useRunSnapshot } from "@/lib/run/store";
import { useBootRequests, useSetUi, useUiSnapshot } from "@/lib/ui/store";
import { OFF, createSequence } from "./boot-sequence";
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
// refused while a run is in progress: `running`, or a draft waiting for its approval. A replay that
// starts aborts a live question still waiting for the server (D-077 item 3), so its run never plays
// over the boot.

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
  const stopLive = useStopLive();
  const [sequence] = useState(() =>
    createSequence({ lines: lines.length, setUi, getUi, getRun, stopLive }),
  );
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
