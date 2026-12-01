// pnpm check:content — spec 00 section 2, spec 01 section 5, rule 20. Validates agent.config.ts,
// content/ and traces/ against the schemas, and is the release gate: it fails while any item
// carries `sample: true` (D-016). Release only (W-8), never per push.
//
// Not implemented yet: the schemas (B-3), the config, the content and the registry (B-4) are not
// on main. B-4 ports the validator from archive/batch-m1 and adapts it to the v18 contract. Until
// then it exits non-zero, because a release gate with nothing to validate has not passed.
import process from "node:process";

console.error(
  "check:content: no schemas, config or content yet. B-3 and B-4 bring them, and B-4 implements this script.",
);
process.exit(1);
