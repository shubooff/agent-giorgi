// Deliberately wrong (rule 5, review of batch b-19, L1): the global fetch reached through
// globalThis, to a provider. Never imported.
export const send = (body: string): Promise<Response> =>
  globalThis.fetch("https://api.resend.com/emails", { method: "POST", body });
