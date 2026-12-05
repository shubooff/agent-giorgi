// Deliberately wrong (rule 1): `as unknown as` gets past the types without a schema, which is the
// cast oxlint's no-explicit-any does not see. Never imported.
export const laundered = JSON.parse("{}") as unknown as { readonly id: string };
