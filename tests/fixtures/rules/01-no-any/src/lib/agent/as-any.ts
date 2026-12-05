// Deliberately wrong (rule 1): `as any`. The lint half reports it too; the line below silences
// only the lint, so this fixture proves the script's half on its own. Never imported.
// oxlint-disable-next-line typescript/no-explicit-any
export const loose = JSON.parse("1") as any;
