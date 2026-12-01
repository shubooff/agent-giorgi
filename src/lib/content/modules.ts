// Turbopack resolves this glob at build time, so every content file is in the bundle and a new
// one needs no registration (Next.js 16.4, `import.meta.glob`; keys are project-root absolute and
// sorted). Plain Node has no `import.meta.glob`, so scripts/check-content.mjs walks content/ itself
// and calls the same parseContentEntries and buildRegistry.
//
// The namespace is globbed and parseContentEntries reads `default` itself. The documented
// `{ import: "default" }` option returns undefined for every key under Turbopack 16.4.6: found by
// the archived loader, and re-checked by B-4 on 2026-12-01 with `pnpm build`, which then failed on
// `/content/about.ts` with "expected object, received undefined".
export const contentModules: Readonly<Record<string, unknown>> = import.meta.glob(
  "/content/**/*.ts",
  { eager: true },
);
