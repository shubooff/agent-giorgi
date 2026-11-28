// pnpm design:tokens — spec 08 section 3, spec 07 section 2. Reads
// design/source/design-system/tokens.json through a Zod schema and writes src/app/tokens.css and
// src/lib/motion/tokens.ts; `--check` fails when either generated file has drifted.
//
// Not implemented yet: it needs the pinned design source (F-7). G-1 generates the token files from
// it and implements this script. The scaffold's placeholder colours live in src/app/globals.css
// until then.
import process from "node:process";

console.log(
  "design:tokens: no pinned design source yet. F-7 pins it; G-1 generates src/app/tokens.css and src/lib/motion/tokens.ts and implements this script.",
);
process.exit(0);
