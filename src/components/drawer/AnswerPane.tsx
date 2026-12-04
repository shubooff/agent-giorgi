"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";
import { tokens } from "@/lib/motion/tokens";
import type { ContactTarget } from "@/lib/contact/endpoint";
import { useStageTyping, useTyped } from "@/lib/replay/stage-store";
import { useAnswerPane } from "@/lib/run/store";
import { CARD_LAND, CARD_LAND_TIMING, landTimes } from "@/lib/ui/land";
import { AnswerPaneBody, type AnswerWords, type ChipView } from "./answer-views";
import { DraftCard } from "./DraftCard";
import type { ContactWords } from "./draft-views";

// Spec 03 section 6: the Answer tab's island. Before any run it shows the server's welcome pane,
// passed through as `welcome`; from a run's start it shows that run's answer, built from the run
// store and the answer accumulator (spec 02 section 9.3). Its only state is which cards it has
// already landed, and when (D-046): never the run's. In a paced run its answer line is typed out as
// the model's text arrives (D-053 item 4); reduced motion and the fixture states show it whole.
export function AnswerPane(props: {
  readonly welcome: ReactNode;
  readonly words: AnswerWords;
  readonly suggestions: readonly ChipView[];
  // Each featured query's follow-up chips, by query id.
  readonly followUps: Readonly<Record<string, readonly ChipView[]>>;
  // The draft card's words, and where it sends (`ContactTarget`): the browser tests' switch in a
  // flagged build, else the mock until S-5 passes the path.
  readonly contact: ContactWords;
  readonly contactTarget: ContactTarget;
}): ReactNode {
  const view = useAnswerPane();
  const typing = useStageTyping();
  const lineShown = useTyped(view.kind === "answer" ? view.line : "", typing);
  const cardsRef = useRef<HTMLDivElement>(null);
  const landed = useRef(new WeakSet<Element>());
  // Each card list's mount times, in mount order: a new run renders a new list.
  const mounts = useRef(new WeakMap<Element, number[]>());

  // A card lands once, as it mounts, before the browser paints it. The Web Animations API keeps a
  // landed card still when its pane is hidden and shown again; reduced motion lands nothing, which
  // the global CSS rule cannot enforce on a script animation (spec 07 section 7.2).
  useLayoutEffect(() => {
    const list = cardsRef.current;
    if (list === null) return;
    const fresh = [...list.children].filter(
      (card) => card.matches("article.card") && !landed.current.has(card),
    );
    if (fresh.length === 0) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const time = document.timeline.currentTime;
    const now = typeof time === "number" ? time : performance.now();
    const times = mounts.current.get(list) ?? [];
    mounts.current.set(list, times);
    for (const card of fresh) {
      landed.current.add(card);
      times.push(now);
      if (still) continue;
      const landsAt = landTimes(times, tokens.duration.stagger).at(-1) ?? now;
      // Whole milliseconds, so a stagger is the token times its place and not a float's remainder.
      const delay = Math.max(0, Math.round(landsAt - now));
      card.animate([...CARD_LAND], { ...CARD_LAND_TIMING, delay });
    }
  });

  if (view.kind === "welcome") return props.welcome;
  return (
    <AnswerPaneBody
      view={view}
      words={props.words}
      suggestions={props.suggestions}
      followUps={(queryId) => props.followUps[queryId] ?? []}
      cardsRef={cardsRef}
      lineShown={lineShown}
      draft={{
        kicker: props.contact.kicker,
        render: (draft) => (
          <DraftCard view={draft} words={props.contact} target={props.contactTarget} />
        ),
      }}
    />
  );
}
