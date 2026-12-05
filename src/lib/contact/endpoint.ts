import { type ContactRequest, ContactResponseSchema } from "@/lib/schema";

// `postContact`, the one seam in the browser that sends (spec 03 sections 8.3 and 8.4, rule 5):
// it posts the form as the human left it to `POST /api/contact`, which reaches `dispatchContact()`
// and nothing else. Ported from `archive/r-4-contact-card-and-approval` `lib/contact/endpoint.ts`
// (D-033), with the old send result replaced by the outcome the approval module turns into a
// `tool-result` or a `tool-error`.
//
// S-5 made the switch D-059 item 2 prepared: `Board` passes `CONTACT_PATH` in every build, and the
// card posts to it on every approval. The browser tests' target, which posted only under
// `?contact=endpoint`, went with it (D-066); the tests now intercept the real path. A null target
// is still the mock, which makes no request and says nothing was sent.

export const CONTACT_PATH = "/api/contact";

// What the page gives the draft card (spec 03 section 8.4): a path, posted to whenever the visitor
// approves, or null, the mock.
export type ContactTarget = string | null;

// What the send came to. `sent` is true only for a 2xx whose body says the message was sent: a
// `mocked` or `refused` answer, a body that cannot be read, a non-2xx and a network failure are not
// sent, and the message says why in the server's words, the network error's, or the page's own
// words followed by the HTTP status the server did answer. Nothing is guessed (rule 3).
export type ContactOutcome = { readonly sent: boolean; readonly message: string };

export type EndpointWords = {
  // The mock's answer (spec 03 section 8.4).
  readonly mock: string;
  // The line when the server answered without a message the page can read.
  readonly noReason: string;
};

export type PostOptions = {
  // The path to post to, or null for the mock.
  readonly endpoint: string | null;
  readonly words: EndpointWords;
  // The browser's fetch; a test passes its own.
  readonly fetch?: typeof fetch;
  // The deadline, `CONTACT_POST_TIMEOUT_MS` unless a test passes its own.
  readonly timeoutMs?: number;
};

// How long the card waits for `/api/contact` before it says not sent (correctness 8 of the review
// of batch b-20). Longer than the server's own waits together (BotID 5 s, the provider 10 s), so a
// working server always answers first; past it the post is aborted, and the card says not sent in
// the abort's own words. A server that answered after the deadline may still have sent the message.
export const CONTACT_POST_TIMEOUT_MS = 20_000;

// `tool-error.message` takes at most 300 characters (spec 01).
const MESSAGE_MAX = 300;

function clip(text: string, fallback: string): string {
  const trimmed = text.trim();
  return trimmed.length === 0 ? fallback : trimmed.slice(0, MESSAGE_MAX);
}

// A send that threw rather than answered: not sent, in the error's own words, or the config's line
// when the error has none (#191). Nothing is guessed about why (rule 3).
export function failureOf(error: unknown, noReason: string): ContactOutcome {
  const reason = error instanceof Error ? error.message : "";
  return { sent: false, message: clip(reason, noReason) };
}

export async function postContact(
  request: ContactRequest,
  options: PostOptions,
): Promise<ContactOutcome> {
  const { endpoint, words } = options;
  if (endpoint === null) return { sent: false, message: words.mock };
  const send = options.fetch ?? fetch;
  let response: Response;
  try {
    response = await send(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      // The same signal also bounds reading the answer below.
      signal: AbortSignal.timeout(options.timeoutMs ?? CONTACT_POST_TIMEOUT_MS),
    });
  } catch (error) {
    return failureOf(error, words.noReason);
  }
  const body: unknown = await response.json().catch(() => null);
  const parsed = ContactResponseSchema.safeParse(body);
  if (!parsed.success) {
    return { sent: false, message: `${words.noReason} (HTTP ${response.status}).` };
  }
  return {
    sent: response.ok && parsed.data.state === "sent",
    message: clip(parsed.data.message, words.noReason),
  };
}

// The draft card's send.
export function sendTo(
  target: ContactTarget,
  options: { readonly words: EndpointWords; readonly fetch?: typeof fetch },
): (request: ContactRequest) => Promise<ContactOutcome> {
  return (request) =>
    postContact(request, {
      endpoint: target,
      words: options.words,
      ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    });
}
