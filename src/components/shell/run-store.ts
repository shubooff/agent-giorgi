// The shell's view of the run, over the graph store of spec 02 section 4.3.
//
// The store landed with G-3 (#15), so `useShellRun` is now what that task's note said it would
// become: `runAttrForPhase(useAgentPhase())` and `useRunSource()`. The signature did not change, so
// nothing above it changed either. A run with no source yet reports the server's own default rather
// than a guess: `data-source` says what will play, and only the badge says what did (rule 4).
import { useAgentPhase, useRunSource } from "@/lib/graph/store";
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

export function useShellRun(): ShellRun {
  const phase = useAgentPhase();
  const source = useRunSource();
  return { run: runAttrForPhase(phase), source: source ?? SHELL_DEFAULTS.source };
}
