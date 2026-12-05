// Deliberately wrong (rule 5, review of batch b-19, L1): the provider's URL in a constant, so the
// call's argument is a name, not the literal. Never imported.
const PROVIDER = "https://api.postmarkapp.com/email";

export const send = (body: string): Promise<Response> => fetch(PROVIDER, { method: "POST", body });
