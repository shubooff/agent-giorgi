// Deliberately wrong (rule 10, review of batch b-19, L1): a read in a .mjs file, which the rule
// did not scan. Never imported.
export const key = process.env.ANTHROPIC_API_KEY;
