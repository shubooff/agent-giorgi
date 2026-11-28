import { ContactResultSchema, type ContactDraft } from "@/lib/schema";

// The browser's one write path (D-018, rule 5). `src/lib/contact/approval.ts` — the approval
// handler R-4 owns — calls this when a human presses `APPROVE` or `Approve and send`, and this is
// the real request that the stage's placeholder stood in for.
//
// It must be `fetch`, never a plain `<form action>`: BotID attaches its challenge headers to
// `fetch` and XHR requests only (spec 04, section 8).
//
// The duration comes back with the result, because the `tool-result` the client then emits carries
// the duration it measured — the only number on screen for this call that the server did not
// measure, and it is measured here rather than guessed (rule 3).

export type ContactSendOutcome = {
  readonly ok: boolean;
  readonly state: "sent" | "mocked" | "refused";
  readonly message: string;
  readonly durationMs: number;
};

const UNREACHABLE = "The request did not reach the server. Nothing was sent.";

// A literal, with no option to override it. The one write path should not take a URL from its
// caller (rule 5), and a test has `fetch` itself to stub.
const ENDPOINT = "/api/contact";

export async function sendContact(
  draft: ContactDraft,
  options: { readonly signal?: AbortSignal } = {},
): Promise<ContactSendOutcome> {
  const started = performance.now();
  const since = (): number => Math.round(performance.now() - started);

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    });
  } catch {
    // A network failure is the card's `failed` state, not a retry loop (spec 03, section 5).
    return { ok: false, state: "refused", message: UNREACHABLE, durationMs: since() };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  const parsed = ContactResultSchema.safeParse(body);
  if (parsed.success) {
    // `sent` and `mocked` are 200; a provider refusal is 502 and a validation refusal 400, and the
    // server's own words are what the card shows either way.
    return {
      ok: response.ok && parsed.data.state !== "refused",
      state: parsed.data.state,
      message: parsed.data.message,
      durationMs: since(),
    };
  }

  return {
    ok: false,
    state: "refused",
    message: messageOf(body) ?? `The server answered ${String(response.status)}.`,
    durationMs: since(),
  };
}

function messageOf(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("message" in body)) return null;
  const message = (body as { message?: unknown }).message;
  return typeof message === "string" && message !== "" ? message : null;
}
