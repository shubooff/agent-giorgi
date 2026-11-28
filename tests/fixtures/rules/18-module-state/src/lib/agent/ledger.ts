// Deliberately wrong (rule 18): a run's ledger at module scope. Vercel serves concurrent requests
// from one process, so two visitors would share these entries and each would be evaluated against
// the other's tool results.
let entries: readonly string[] = [];
export let lastRunId: string | null = null;

export function record(runId: string, entry: string): number {
  lastRunId = runId;
  entries = [...entries, entry];
  return entries.length;
}
