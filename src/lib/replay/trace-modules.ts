// Turbopack resolves this glob at build time and, without `eager`, each trace is its own lazy
// chunk: nothing is in the first load and a chip fetches the one run it plays. Keys are
// project-root absolute (Next.js 16.4, `import.meta.glob`), the same shape
// `src/lib/content/modules.ts` uses for the content files.
//
// A glob rather than a list of literal imports, so adding a recording to `traces/` needs no edit
// here and the featured queries are named in `agent.config.ts` alone. `tests/unit/traces.test.ts`
// asserts the folder holds one file per featured query of kind `trace` or `contact`.
//
// This is **not** the fixture hook's path. `tests/fixtures/` may not be imported at all (rule 19)
// and is served by a route that exists only under the end-to-end flag; `traces/` is the
// application's own content and ships with it.
export const traceModules: Readonly<Record<string, () => Promise<unknown>>> = import.meta.glob(
  "/traces/*.json",
);
