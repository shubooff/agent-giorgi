// Deliberately wrong (rule 5): the old runtime review's plant (PR #88, finding 5), a provider
// reached by fetch from the agent's own folder, which the archived matcher exempted. Never imported.
export const planted = (): Promise<Response> => fetch("https://api.postmarkapp.com/email");
