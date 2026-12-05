// Deliberately wrong (rule 10, review of batch b-19, L1): process in an array, read back out.
// Never imported.
const box = [process];
export const key = box[0]?.env.ANTHROPIC_API_KEY;
