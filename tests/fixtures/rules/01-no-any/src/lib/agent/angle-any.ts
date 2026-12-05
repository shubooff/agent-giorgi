// Deliberately wrong (rule 1): the angle-bracket form of `as any`. Never imported.
// oxlint-disable-next-line typescript/no-explicit-any
export const angled = <any>JSON.parse("2");
