"use client";

// The seam between a query chip and the thing that plays its run.
//
// TODO(#23): R-1's replay player is what finally runs. When it lands, its provider calls
// `setRunStarter(startRunFromPlayer)` once and every chip in the dock is wired, because the chips
// import `startRun` and nothing else. `kind: 'trace'` loads `traces/<id>.json` and plays it;
// `kind: 'contact'` plays the contact sequence (spec 02 section 9). Until then `startRun` is a
// no-op: a chip is a real button that reaches the seam, and the run itself is not claimed to work.
//
// A chip clicked while its own run is playing restarts it (ruling P4, 2026-11-28), so this
// function takes no "already running" guard — the player's own `run-start` with a new `runId` is
// what resets the state (spec 02 section 4.2).

/** Starts the featured query with this id. The id is `AgentConfig['featuredQueries'][n].id`. */
export type RunStarter = (queryId: string) => void;

let runner: RunStarter | null = null;

/** Called once by R-1's player provider. Passing `null` unregisters it on unmount. */
export function setRunStarter(next: RunStarter | null): void {
  runner = next;
}

export const startRun: RunStarter = (queryId) => {
  runner?.(queryId);
};
