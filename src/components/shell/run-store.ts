// The shell's view of the run, over the graph store of spec 02 section 4.3.
//
// TODO(#15): the store (`src/lib/graph/store.ts`, G-3) is not in this batch yet. When it lands,
// `useShellRun` becomes `runAttrForPhase(useAgentPhase())` plus `useRunSource()` and this module
// keeps its signature, so nothing above it changes. Until then it reports the idle state the
// server already rendered, which is the only state a page with no run can honestly claim (rule 3).
import type { AgentPhase } from "@/lib/schema";
import { SHELL_DEFAULTS } from "./app-root";

export type RunAttr = "idle" | "running" | "awaiting-approval" | "finished";
export type RunSource = "replay" | "live";

export type ShellRun = {
  readonly run: RunAttr;
  readonly source: RunSource;
};

/** Spec 02 section 2: `data-run` is derived from the phase, so the CSS selects on one attribute. */
export function runAttrForPhase(phase: AgentPhase): RunAttr {
  switch (phase) {
    case "IDLE":
      return "idle";
    case "PLANNING":
    case "ROUTING":
    case "SYNTHESIZING":
      return "running";
    case "AWAITING_APPROVAL":
      return "awaiting-approval";
    case "VERIFIED":
    case "FAILED":
    case "ERROR":
      return "finished";
  }
}

const IDLE: ShellRun = Object.freeze({
  run: SHELL_DEFAULTS.run,
  source: SHELL_DEFAULTS.source,
});

export function useShellRun(): ShellRun {
  return IDLE;
}
