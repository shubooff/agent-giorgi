"use client";

import { type ReactNode, useEffect } from "react";
import { APP_ROOT_ID } from "@/components/shell/app-root";
import { GraphStoreProvider, useApply } from "@/lib/graph/store";
import type { AgentConfig, AgentEvent } from "@/lib/schema";
import { StageStoreProvider, useApplyToStage } from "./stage-store";
import { StageSlot } from "./StageSlot";

// The run-state half of `/e2e/states` (spec 03 §7.2). It renders the shell's own shape around the
// real `ArtifactStage` and plays one scripted event list into the real stores, so a browser test
// reaches a stage state — open, focused, awaiting an approval — without a trace file.
//
// It reads `?stage=<name>` from `window.location.search` in an effect rather than from
// `searchParams`, for the same reason `FixtureRunner` does: a page that reads the request is a
// dynamic page, and `pnpm check:routes` asserts that every route under `src/app/e2e/` is
// **prerendered** with status 404.
//
// The trigger button is what focus returns to when `Esc` closes the stage: in the application that
// is the chip or the prompt input, which is whatever had focus when the run reached its first
// block, and here it is this one button.

export const HARNESS_TRIGGER_ID = "harness-trigger";

export function StageHarness(props: {
  config: AgentConfig;
  scenarios: Readonly<Record<string, readonly AgentEvent[]>>;
}): ReactNode {
  return (
    <GraphStoreProvider config={props.config}>
      <StageStoreProvider>
        <HarnessShell scenarios={props.scenarios} />
      </StageStoreProvider>
    </GraphStoreProvider>
  );
}

function HarnessShell(props: {
  scenarios: Readonly<Record<string, readonly AgentEvent[]>>;
}): ReactNode {
  const apply = useApply();
  const applyToStage = useApplyToStage();
  const scenarios = props.scenarios;

  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get("stage");
    if (name === null) return;
    const events = scenarios[name];
    if (events === undefined) return;
    // Focus the trigger first, so the stage records it the way a chip click would.
    document.getElementById(HARNESS_TRIGGER_ID)?.focus();
    for (const event of events) {
      apply(event);
      applyToStage(event);
    }
  }, [scenarios, apply, applyToStage]);

  // The shell's own shape: `position: relative` is what `.stage`'s absolute box is measured
  // against, and `flex: 1 1 100%` makes it fill the sheet's row rather than shrinking to its
  // absolutely-positioned children, which have no intrinsic width to give it.
  return (
    <div
      id={APP_ROOT_ID}
      className="shell canvas"
      data-region="stage-harness"
      data-mode="human"
      data-source="replay"
      data-run="idle"
      style={{ position: "relative", height: "640px", flex: "1 1 100%", minWidth: 0 }}
    >
      <div className="shell__graph">
        <button type="button" className="ag-chip" id={HARNESS_TRIGGER_ID}>
          Run
        </button>
      </div>
      <StageSlot />
    </div>
  );
}
