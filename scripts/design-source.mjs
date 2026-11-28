// pnpm design:source — spec 08 section 2. `--record` pins the approved design system and boards
// into design/ with their sha256 and versions; `--check` fails when design/ has drifted from the
// manifest, when the board set disagrees with it, on an expected-fail region with no issue, or on
// an incomplete waiver.
//
// Not implemented yet: there is no design source to pin. F-7 runs the brief in Claude Design,
// pins design/ and fills the board manifest; this script is written there.
import process from "node:process";

console.log(
  "design:source: no design source yet. F-7 pins design/ and the board manifest, and implements this script (spec 08 section 2).",
);
process.exit(0);
