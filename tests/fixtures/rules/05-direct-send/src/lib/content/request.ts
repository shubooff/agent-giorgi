// Deliberately wrong (rule 5, review of batch b-19, L1): the provider's URL inside a Request.
// Never imported.
export const send = (body: string): Promise<Response> =>
  fetch(new Request("https://api.resend.com/emails", { method: "POST", body }));
