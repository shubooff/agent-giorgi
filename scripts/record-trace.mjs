// pnpm trace:record — spec 04, D-005. Records one featured query into traces/ against the local
// live endpoint, so a chip plays a run that really happened, with real durations and token counts.
//
// Not implemented yet: it needs the live endpoint (A-1) and the live adapter (A-2). A-6 records
// the three featured traces and implements this script.
import process from "node:process";

console.log(
  "trace:record: no live endpoint yet. A-1 and A-2 build it; A-6 records traces/ and implements this script.",
);
process.exit(0);
