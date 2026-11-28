import type { TraceSource } from "./load";
import { traceModules } from "./trace-modules";

/** `traces/<queryId>.json`, the recording a featured query plays (spec 02 section 9). */
export function tracePath(queryId: string): string {
  return `/traces/${queryId}.json`;
}

export function traceIds(): readonly string[] {
  return Object.keys(traceModules)
    .map((path) => path.slice("/traces/".length, -".json".length))
    .toSorted();
}

// A trace is loaded by name and the caller decides where the bytes come from (`load.ts`). This is
// the application's source: the one chunk for that query, fetched when a chip is clicked.
export const traceSource: TraceSource = async (queryId: string) => {
  const load = traceModules[tracePath(queryId)];
  if (load === undefined) {
    throw new Error(
      `no recording for '${queryId}'; the committed ones are ${traceIds().join(", ")}`,
    );
  }
  const loaded: unknown = await load();
  return loaded !== null && typeof loaded === "object" && "default" in loaded
    ? loaded.default
    : loaded;
};
