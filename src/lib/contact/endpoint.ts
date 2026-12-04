import { type ContactRequest, ContactResponseSchema } from "@/lib/schema";

// `postContact`, the one seam in the browser that sends (spec 03 sections 8.3 and 8.4, rule 5):
// it posts the form as the human left it to `POST /api/contact`, which reaches `dispatchContact()`
// and nothing else. Ported from `archive/r-4-contact-card-and-approval` `lib/contact/endpoint.ts`
// (D-033), with the old send result replaced by the outcome the approval module turns into a
// `tool-result` or a `tool-error`, and the mock made a failure that says nothing was sent.
//
// Until S-5 builds the route, the page passes no target and this is the mock: it makes no request
// and answers that contact is not connected yet and nothing was sent. Only a build made with
// `NEXT_PUBLIC_E2E=1` passes `TEST_CONTACT_TARGET`, which posts only under `?contact=endpoint`: how
// the browser tests drive a 2xx and a 502 through Playwright's `page.route` (D-057). The card posts
// to any path it is given, whatever the URL, so S-5 passes `CONTACT_PATH` in every build and
// nothing else changes (D-059 item 2).

export const CONTACT_PATH = "/api/contact";

// What the page gives the draft card (spec 03 section 8.4): a path, posted to whenever the visitor
// approves; the browser tests' switch, which posts to its path only when the page's URL has
// `?contact=endpoint`; or null, the mock.
export type ContactTarget = string | { readonly testPath: string } | null;

// The flagged build's target (`Board`): `/api/contact`, only under `?contact=endpoint`.
export const TEST_CONTACT_TARGET: ContactTarget = { testPath: CONTACT_PATH };

// The path a target posts to at a page whose query is `search`, or null for the mock.
export function endpointOf(target: ContactTarget, search: string): string | null {
  if (target === null || typeof target === "string") return target;
  return new URLSearchParams(search).get("contact") === "endpoint" ? target.testPath : null;
}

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
};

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

// The draft card's send: the page's URL is read at the press, never in render (rule 9).
export function sendTo(
  target: ContactTarget,
  options: {
    readonly words: EndpointWords;
    readonly search: () => string;
    readonly fetch?: typeof fetch;
  },
): (request: ContactRequest) => Promise<ContactOutcome> {
  return (request) =>
    postContact(request, {
      endpoint: endpointOf(target, options.search()),
      words: options.words,
      ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    });
}
