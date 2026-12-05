// Deliberately wrong (rule 5, review of batch b-19, L1): a URL assembled at run time, which no
// literal shows. Never imported.
export const send = (host: string, body: string): Promise<Response> =>
  fetch(`${host}/emails`, { method: "POST", body });
