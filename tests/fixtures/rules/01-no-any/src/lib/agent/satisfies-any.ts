// Deliberately wrong (rule 1): `satisfies any` checks nothing. Never imported.
// oxlint-disable-next-line typescript/no-explicit-any
export const unchecked = { id: 3 } satisfies any;
