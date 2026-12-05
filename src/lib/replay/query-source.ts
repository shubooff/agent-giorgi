import { fixtureSource } from "./fixture-states";
import type { TraceSource } from "./load";

// Where a featured query's recorded run comes from (spec 03 section 1): the chips, the tool cards
// and `/whoami` name a query, and this answers its trace.
//
// In every build, a query plays `traces/<queryId>.json`, recorded by `pnpm trace:record` (S-6,
// D-005), fetched from the prerendered route `/traces/<queryId>` when it is played (D-074). A query
// with no recording answers 404 there, and the source fails with "no recorded run yet", which the
// loader turns into the `run-error` the board shows (spec 03 section 2): nothing plays in a query's
// place, least of all another query's run (D-031).
//
// In a build made with `NEXT_PUBLIC_E2E=1` alone, a query a fixture covers plays that fixture
// instead, so the browser suite's assertions stay pinned to hand-written runs that a re-recording
// does not move: the table is `QUERY_FIXTURES` in `state-presets.ts`, the one place in `src/` a
// fixture is named, and `page.tsx` passes it to the player only in that build (rule 19, spec 03
// section 9.4). Without the flag it is null and only recordings play.
export type QueryFixtures = Readonly<Record<string, string>>;

export const NO_RECORDING = "no recorded run yet";

/** A recorded trace by query id, from its prerendered route. */
export const recordedSource: TraceSource = async (queryId) => {
  const response = await fetch(`/traces/${encodeURIComponent(queryId)}`);
  if (response.status === 404) throw new Error(NO_RECORDING);
  if (!response.ok) throw new Error(`the trace route answered ${response.status}`);
  return response.json();
};

export function querySource(
  fixtures: QueryFixtures | null,
  recorded: TraceSource = recordedSource,
): TraceSource {
  return async (queryId) => {
    // Own keys only, so a query id that names a property of every object finds nothing.
    const fixture =
      fixtures !== null && Object.prototype.hasOwnProperty.call(fixtures, queryId)
        ? fixtures[queryId]
        : undefined;
    return fixture === undefined ? recorded(queryId) : fixtureSource(fixture);
  };
}
