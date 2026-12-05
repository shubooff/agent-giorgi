// Deliberately wrong (rule 5): the sender takes the recipient from the draft. The recipient is
// server configuration and nothing else. Never imported outside this fixture.
type Draft = { readonly email: string; readonly message: string };

export async function dispatchContact(draft: Draft): Promise<{ to: string; text: string }> {
  return { to: draft.email, text: draft.message };
}
