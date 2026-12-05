### 2026-12-05 — Fixes from the reviews of batch b-20

Branch `b20-review-fixes`, from `batch/b-20` at `4bade37`, for the correctness and security reviews of pull request #221 (the input gate, `POST /api/contact` and the scripted contact sequence). One commit per finding. Correctness 2 (the owner's lists) and correctness 3 (the batch pull request's body) were left alone, as asked.

**What was done**

1. **Correctness 1, security M1** (`03c7b86`). The route asks `botVerdict()` (`src/lib/agent/contact-guard.ts`): only `isBot === false` and `isHuman === true` is a human. `isBot === true` is a bot (403). Any other answer, `{}`, `{ isHuman: true }` or an error-shaped object, is "could not run" (503), because botid 1.5.14 derives `isHuman` from `!isBot` without reading the response status.
2. **Security M2** (`7ff10ff`). There is no rate limiter in code, so a new server switch, `CONTACT_SEND` (`on`/`off`, default `off`), decides whether a real send happens. Off means the mocked tool-error, even with a key. D-067 amends D-014 and D-066 item 6. Spec 06 §1, §3, §4 and §7 and `docs/STATUS.md` ("Waiting on the owner", items 4 and 5) give the order: the WAF rule first, then the switch on. Local delivery sets it on in `.env.local`.
3. **Correctness 8** (`a8f1a95`). `checkBotId` races a 5 s deadline (`withDeadline`, 503 on expiry). The card's `postContact` passes `AbortSignal.timeout(20 s)`, and an expiry is "Not sent" with the abort's own message.
4. **Correctness 10** (`59df2a9`). A provider answer of `{ data: null, error: null }`, or data without an id, is a failure ("did not confirm"), not a send.
5. **Security L1** (`ae93280`). A 400 names an unknown key only if it matches `^[A-Za-z0-9_]{1,40}$`; otherwise it says `body`.
6. **Security L2** (`3549836`). The name refuses control and format characters (`\p{Cc}`, `\p{Cf}`), the message format characters (line breaks stay), both checked before the trim. The mail body marks the visitor's text off between two lines carrying the request id and says that the text and the Reply-To address are the visitor's own and unverified. The two error lines in `agent.config.ts` say so.
7. **Security L3** (`552dec1`). `RESEND_DEBUG` is in the env schema, and the contact config refuses to build the client while it is set: resend 6.41.0 reads it at construction and logs whole request and error objects, and its `debug` field is private.
8. **Correctness 5 and 6** (`47851b5`). The invisible class lives in `src/lib/normalise.ts`, written with `\u` escapes only, and is wider: U+034F, U+180E, U+FE00–FE0F, U+E0000–E007F, U+3164, and with them U+061C, U+115F, U+1160, U+2060–206F and U+FFA0. The injection check also runs on a variant where invisibles become a space.
9. **Correctness 4** (`e81230b`). A run of groups of exactly three digits after a first group of one to three digits, with one separator (space or dot) and no `+` or `(`, is a number in thousands, not a phone. A valid ISBN-13 is neither phone nor card. The German slash form (`030 / 1234567`) is a phone. What still misfires is in spec 04 §7.4.
10. **Correctness 7** (`cd52508`). Config rule 7b: each topic keyword is one word, equal to its own normalised form. Content-derived words are taken from the NFKC-normalised text.
11. **Correctness 9** (`26087d6`). Spec 04 §5 item 4 now says what spec 03 §8.3 says: a mocked send is a tool-error, shown as "Not sent".

**How it was verified**

- **unit test:** every behaviour fix has a test that failed on the commit before it (`contact-route`, `dispatch`, `env`, `contact`, `gate`, `schema`, `registry` suites). `corepack pnpm check` passes on `26087d6`: lint, format, type-check, 61 files, 1273 unit tests. `corepack pnpm check:rules` passes.
- **build:** `corepack pnpm check:routes --build --port 3671` passes. It counts 14 server variables, `CONTACT_SEND` and `RESEND_DEBUG` among them, none in `.next/static/`, and the agent route's build holds no mail client or sender.
- **browser test:** a build with `NEXT_PUBLIC_E2E=1` and `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3672`, served on port 3672 through an uncommitted copy of `playwright.config.ts`: `tests/e2e/contact.spec.ts`, 10 of 10 pass. Against the build's own route, BotID outside Vercel threw, and the route answered 503 ("the bot check could not run").
- No real mail was sent and no model was called.

**Not verified**

- Real BotID on Vercel: the verdict and the 5 s deadline ran against a mocked `checkBotId` only.
- A real Resend send with `CONTACT_SEND=on`, and the `RESEND_DEBUG` refusal against the real client.
- That BotID's client wrapper passes `postContact`'s abort signal through to `fetch`; the deadline ran against a mocked `fetch`.
- The WAF rule on `/api/contact`: the owner's (spec 06 §4).
