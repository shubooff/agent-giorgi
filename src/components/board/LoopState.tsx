"use client";

import type { ReactNode } from "react";
import type { AgentConfig } from "@/lib/schema";
import { useStageSnapshot, useTyped } from "@/lib/replay/stage-store";
import { useLoop, useMeter, useRunStatus, useStepCounter, useThinkLine } from "@/lib/run/store";
import { AgentCardView } from "./card-views";

// Spec 02 sections 4.2, 7.1 and 7.2: the agent card's island — the four steps' `data-s`, the step
// counter, the meter and the think line, read from the run store. The think line shows the config's
// idle sentence before any run and a `run-error`'s message after one (D-043); during a run it shows
// only what the model wrote in the current step, read from the answer accumulator (spec 02 section
// 9.3, D-045), and nothing once the run has finished — never a canned phrase (D-028, rule 3). In a
// paced run that text is typed out as it arrives (D-053 item 4); the idle sentence, an error's
// message, reduced motion and the fixture states show it whole.
export function LoopState(props: {
  readonly ui: AgentConfig["ui"]["agent"];
  readonly model: string;
}): ReactNode {
  const { plan, call, read, answer } = useLoop();
  const round = useStepCounter();
  const meter = useMeter();
  const think = useThinkLine(props.ui.idle);
  const stage = useStageSnapshot();
  const status = useRunStatus();
  const thinkShown = useTyped(think, stage.typing && status === "running");
  return (
    <AgentCardView
      ui={props.ui}
      model={props.model}
      view={{
        steps: { plan, call, read, answer },
        round,
        think,
        thinkShown,
        meter,
      }}
    />
  );
}
