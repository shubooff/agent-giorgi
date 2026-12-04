"use client";

import type { ReactNode } from "react";
import type { AnnounceWords } from "@/lib/run/announce";
import { useAnnouncements, useRunTransition } from "@/lib/run/store";
import { useSetUi, useUi } from "@/lib/ui/store";

// Spec 03 section 7.2: the page's one `aria-live="polite"` region, visually hidden. It holds one
// paragraph per announcement of the current run, built from the run's events by
// `runAnnouncements()` (src/lib/run/announce.ts), and after them the UI store's latest sentence:
// the ask box's live-off hint when the box asked for it, or `Copied` after the MCP tab's Copy. A
// paragraph is keyed by its run and its place, so it is added to the region once, when its event
// arrives: a screen reader hears each announcement once, and a re-render, a tab switch or the
// drawer opening adds nothing (D-051).
//
// The server renders it empty; a new run replaces the previous run's paragraphs and clears the UI
// store's sentence.
export function LiveRegion(props: { readonly words: AnnounceWords }): ReactNode {
  const { runId, texts } = useAnnouncements(props.words);
  const notice = useUi((state) => state.announcement);
  const setUi = useSetUi();
  useRunTransition((next, previous) => {
    if (next.runId !== null && next.runId !== previous.runId) setUi({ announcement: null });
  });

  return (
    <div className="sr-only" data-part="live-region" aria-live="polite">
      {texts.map((text, index) => (
        // An announcement's place in its run never changes: the list only grows.
        // oxlint-disable-next-line react/no-array-index-key
        <p key={`${runId ?? "none"}-${index}`}>{text}</p>
      ))}
      {notice === null ? null : <p key={`notice-${notice.n}`}>{notice.text}</p>}
    </div>
  );
}
