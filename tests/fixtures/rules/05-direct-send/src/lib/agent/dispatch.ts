// Deliberately wrong (rule 5): the one sender taking its recipient from the parsed request. There
// is no recipient field in the schema, and this is the line that would put one back.
export async function dispatchContact(draft: unknown): Promise<{ state: string }> {
  const parsed = draft as { email: string };
  const payload = { to: parsed.email, subject: "anywhere the visitor likes" };
  void payload;
  return { state: "sent" };
}
