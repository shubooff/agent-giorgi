// Deliberately wrong (rule 4): a component other than the mode badge reading `run.source`. Only
// the badge may know which source is running; everything else reads the same events either way.

export function RunLabel({ run }: { run: { source: "replay" | "live" | null } }): string {
  return run.source === "live" ? "LIVE" : "REPLAY";
}
