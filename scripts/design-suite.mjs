// pnpm test:design — spec 08 sections 5 and 8. Compares each active board's regions with the
// running app: box geometry and computed styles (5.1), motion against the tokens (5.3) and the
// reduced-motion pass (5.4). `--board <id>` runs one board, `--region <name>` one region.
//
// Not implemented yet: there are no boards. F-7 produces and pins them; G-4 is the first task to
// run a board for real and records how long one board takes (spec 08 section 5.6).
import process from "node:process";

console.log(
  "test:design: no boards yet. F-7 produces and pins them; G-4 runs the first board for real and implements this suite.",
);
process.exit(0);
