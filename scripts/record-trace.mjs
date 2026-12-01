// pnpm trace:record — spec 04, D-005. Records one featured query into traces/ against the local
// live endpoint, so a chip plays a run that really happened, with real durations and token counts.
//
// Not implemented yet: it needs the live endpoint and the adapter (milestone S). S-6 records the
// featured traces and implements this script.
import process from "node:process";

console.log(
  "trace:record: no live endpoint yet. Milestone S builds it; S-6 records traces/ and implements this script.",
);
process.exit(0);
