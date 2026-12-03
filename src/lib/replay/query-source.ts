import { fixtureSource } from "./fixture-states";
import type { TraceSource } from "./load";

// Where a featured query's recorded run comes from (spec 03 section 1): the chips, the tool cards
// and `/whoami` name a query, and this answers its trace.
//
// `traces/` is S-6's, and empty until it records the featured queries. Until then a query plays the
// fixture the server hands over for it, and only in a build made with `NEXT_PUBLIC_E2E=1`: the
// table is `QUERY_FIXTURES` in `state-presets.ts`, the one place in `src/` a fixture is named, and
// `page.tsx` passes it to the player only in that build (rule 19, spec 03 section 9.4). Without it,
// or for a query no fixture covers, the source answers a failure, which the loader turns into the
// `run-error` the board shows (spec 03 section 2): nothing plays in a query's place, least of all
// another query's run (D-031). S-6 replaces the failure with `traces/<queryId>.json`.
export type QueryFixtures = Readonly<Record<string, string>>;

export const NO_RECORDING = "no recorded run yet";

export function querySource(fixtures: QueryFixtures | null): TraceSource {
  return async (queryId) => {
    // Own keys only, so a query id that names a property of every object finds nothing.
    const fixture =
      fixtures !== null && Object.prototype.hasOwnProperty.call(fixtures, queryId)
        ? fixtures[queryId]
        : undefined;
    if (fixture === undefined) throw new Error(NO_RECORDING);
    return fixtureSource(fixture);
  };
}
