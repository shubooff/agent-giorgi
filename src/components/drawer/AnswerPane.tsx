"use client";

import type { ReactNode } from "react";
import { useAnswerPane } from "@/lib/run/store";
import { AnswerPaneBody, type AnswerWords, type ChipView } from "./answer-views";

// Spec 03 section 6: the Answer tab's island. Before any run it shows the server's welcome pane,
// passed through as `welcome`; from a run's start it shows that run's answer, built from the run
// store and the answer accumulator (spec 02 section 9.3). It holds no state of its own.
export function AnswerPane(props: {
  readonly welcome: ReactNode;
  readonly words: AnswerWords;
  readonly suggestions: readonly ChipView[];
  // Each featured query's follow-up chips, by query id.
  readonly followUps: Readonly<Record<string, readonly ChipView[]>>;
}): ReactNode {
  const view = useAnswerPane();
  if (view.kind === "welcome") return props.welcome;
  return (
    <AnswerPaneBody
      view={view}
      words={props.words}
      suggestions={props.suggestions}
      followUps={(queryId) => props.followUps[queryId] ?? []}
    />
  );
}
