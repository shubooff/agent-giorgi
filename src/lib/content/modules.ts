// Turbopack resolves this glob at build time, so every content file is in the bundle and a new
// one needs no registration (Next.js 16.4, `import.meta.glob`; keys are project-root absolute).
// Plain Node has no `import.meta.glob`, so scripts/check-content.mjs walks content/ itself and
// calls the same parseContentEntries and buildRegistry.
// `{ import: "default" }` is documented but returns undefined for every key under Turbopack
// 16.4.6, so the namespace is globbed and parseContentEntries reads `default` itself.
export const contentModules: Readonly<Record<string, unknown>> = import.meta.glob(
  "/content/**/*.ts",
  { eager: true },
);
