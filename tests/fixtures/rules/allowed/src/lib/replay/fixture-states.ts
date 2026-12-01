// The control for rule 19's rename: `src/lib/replay/fixture-states.ts` is the one module that may
// import `tests/fixtures/` (spec 00 section 4.3). This file must produce no report.
import sample from "../../../tests/fixtures/sample.json";

export const presets: unknown[] = sample.events;
