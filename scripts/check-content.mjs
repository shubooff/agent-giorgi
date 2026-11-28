// pnpm check:content — spec 00 section 2, rule 20. Validates content/, agent.config.ts and
// traces/ against the schemas and fails on any `sample: true` item (D-016). Release only.
//
// Not implemented yet, and it has nothing to validate: the schemas arrive with C-1, the registry
// and agent.config.ts with C-2, the sample content with C-3, and the `sample: true` gate itself is
// C-5, which also wires this into the launch checklist. traces/ arrives with A-6.
import process from "node:process";

console.log(
  "check:content: nothing to validate yet. C-1 brings the schemas, C-2 the registry and agent.config.ts, C-5 the sample gate, A-6 traces/.",
);
process.exit(0);
