import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig's "@/*" paths are a bundler feature; Vitest needs its own alias for the modules under
  // src/ that use them.
  resolve: {
    alias: [{ find: /^@\//, replacement: `${path.resolve(import.meta.dirname, "src")}/` }],
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    // src/env.ts parses the environment at module load (spec 00 section 6), so importing it needs
    // the two variables that are always required. These are test values, not configuration: the
    // real ones live in .env.local and in the Vercel project (spec 06 section 1).
    env: {
      CONTACT_TO: "tests@example.com",
      NEXT_PUBLIC_SITE_ORIGIN: "https://tests.example.com",
    },
  },
});
