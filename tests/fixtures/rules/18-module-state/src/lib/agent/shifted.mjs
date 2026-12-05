// Deliberately wrong (rule 18): `function () {} / 2` divides, and a scanner that read the `/` after
// the function's `}` as a regular expression lost the `}` closing `a`, so every brace after it was
// one deeper and the module-level `let` below looked nested (review of batch b-19, correctness
// finding 7). A .mjs file, because the type check refuses the division. Never imported.
export const table = { a: { b: function () {} / 2 }, c: 1 / 1 };

export let hits = 0;
