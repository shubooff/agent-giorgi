"use client";

import type { ReactNode } from "react";
import type { AgentConfig } from "@/lib/schema";
import { useLoop, useMeter, useRunStatus, useStepCounter } from "@/lib/run/store";
import { AgentCardView } from "./card-views";

// Spec 02 sections 4.2, 7.1 and 7.2: the agent card's island — the four steps' `data-s`, the step
// counter and the meter, read from the run store. The think line shows the config's idle sentence
// before any run; during and after a run it shows only what the model wrote in the current step,
// which the answer accumulator (spec 02 section 9.3) will hold. Until it exists the line is empty
// during a run, never a canned phrase (D-028, rule 3).
export function LoopState(props: {
  readonly ui: AgentConfig["ui"]["agent"];
  readonly model: string;
}): ReactNode {
  const { plan, call, read, answer } = useLoop();
  const round = useStepCounter();
  const meter = useMeter();
  const status = useRunStatus();
  return (
    <AgentCardView
      ui={props.ui}
      model={props.model}
      view={{
        steps: { plan, call, read, answer },
        round,
        think: status === "idle" ? props.ui.idle : "",
        meter,
      }}
    />
  );
}
