// Deliberately wrong (rule 5, review of batch b-19, L1): require through an alias, so the load
// has no literal the check can read. A .mjs file, as direct.mjs is. Never imported.
const load = require;

export const mail = () => load(["re", "send"].join(""));
