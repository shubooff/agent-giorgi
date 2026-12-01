// pnpm test:design — spec 08 sections 5 and 8. Compares each active board's regions with the
// running app: box geometry and computed styles (5.1), motion against the tokens (5.3) and axe
// (5.4). `--board <id>` runs one board (`answer@1440`), `--region <name>` one region.
//
// Not implemented yet: B-6 pins the boards and the manifest, and the first task that builds a
// region implements this suite and records how long one board takes (spec 08 section 5.6).
import process from "node:process";

console.log(
  "test:design: no suite yet. B-6 pins the boards; the first task that builds a region implements it (spec 08 section 5.6).",
);
process.exit(0);
