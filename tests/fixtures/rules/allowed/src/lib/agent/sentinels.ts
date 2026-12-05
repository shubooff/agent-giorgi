// Allowed (rule 18): shared empty sentinels typed read-only, a constant table built full, and a
// `let` that belongs to one call.
export const NO_IDS: readonly string[] = [];
export const NO_NAMES: ReadonlySet<string> = new Set();
export const TERMINAL = new Set(["run-finish", "run-error"]);

export function count(ids: readonly string[]): number {
  let total = 0;
  for (const id of ids) if (!NO_NAMES.has(id)) total += 1;
  return total;
}
