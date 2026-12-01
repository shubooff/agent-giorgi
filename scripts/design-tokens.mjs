// pnpm design:tokens — spec 08 section 3, spec 07 section 2. Generates src/app/tokens.css and
// src/lib/motion/tokens.ts from the pinned design/source/design-system/tokens.json; `--check`
// regenerates into memory and fails when either committed file differs.
//
// Not implemented yet: U-1 ports the generator from archive/batch-m1 once B-6 has pinned the v18
// tokens. Until then there is nothing generated to compare, so `--check` passes only while neither
// generated file exists: a token file that appears before its generator was written by hand, which
// is exactly what this check exists to catch (spec 08 section 3).
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const generated = ["src/app/tokens.css", "src/lib/motion/tokens.ts"].filter((file) =>
  existsSync(path.join(repoRoot, file)),
);

if (generated.length > 0) {
  console.error(
    `design:tokens: ${generated.join(" and ")} exist, but the generator does not yet (U-1 ports it). A generated file is never written by hand.`,
  );
  process.exit(1);
}

if (!process.argv.includes("--check")) {
  console.error("design:tokens: no generator yet; U-1 ports it from archive/batch-m1.");
  process.exit(1);
}

console.log("design:tokens --check: no generated token files yet, so nothing has drifted (U-1).");
process.exit(0);
