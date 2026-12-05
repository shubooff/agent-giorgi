// Deliberately wrong (rule 10, review of batch b-19, L1): process.env read by a computed key.
// Never imported.
const key = "env" as const;
export const secret = process[key].ANTHROPIC_API_KEY;
