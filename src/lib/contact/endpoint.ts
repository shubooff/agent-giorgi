import { type ContactDraft, ContactSendResponseSchema, type ContactSendResult } from "@/lib/schema";

// The one function that talks to the send endpoint (rule 5: every send goes through
// `POST /api/contact`, and nothing else in the browser may send). A-5 (#31) builds that route; it
// does not exist yet, so this function answers with a **clearly labelled mock** instead, and the
// card says "Mock: nothing was sent" wherever it would otherwise say the server's words.
//
// A-5 replaces the body of `postContact` and nothing else: the approval module, the card and the
// graph's contact node all call this one function and read the same result shape. The mock is not
// a fallback for a failing endpoint — it is only what happens while there is no endpoint at all,
// and the moment the route answers, a non-2xx is a real failure and is shown as one.

export const CONTACT_ENDPOINT = "/api/contact";

const MOCK_MESSAGE = "Mock: nothing was sent. /api/contact arrives with A-5 (#31).";

/** Whether the endpoint exists yet. A-5 flips this to `true` with the route. */
export const CONTACT_ENDPOINT_EXISTS = false;

export async function postContact(draft: ContactDraft): Promise<ContactSendResult> {
  if (!CONTACT_ENDPOINT_EXISTS) {
    return { ok: true, mock: true, message: MOCK_MESSAGE };
  }

  const response = await fetch(CONTACT_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(draft),
  });

  const body: unknown = await response.json().catch(() => null);
  const parsed = ContactSendResponseSchema.safeParse(body);
  if (!response.ok) {
    return {
      ok: false,
      mock: false,
      message: parsed.success ? parsed.data.message : `The send failed (${response.status}).`,
    };
  }
  return parsed.success
    ? { ...parsed.data, mock: false }
    : { ok: true, mock: false, message: "Sent." };
}
