// Deliberately wrong (rule 18): an empty array at module scope exists to be pushed to, by every
// request at once. Never imported.
export const pending: string[] = [];
