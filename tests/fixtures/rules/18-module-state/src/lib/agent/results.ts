// Deliberately wrong (rule 18): the old runtime review's plant (PR #88, finding 5), which the
// archived matcher missed because it looked for `let` and `var` only. Never imported.
export const PLANTED_CACHE = new Map<string, number>();
