import { initBotId } from "botid/client/core";

// The client half of BotID (spec 04 section 8, spec 06 section 4, D-014). Next.js runs this file in
// the browser before the page is interactive (`node_modules/next/dist/docs/01-app/03-api-reference/
// 03-file-conventions/instrumentation-client.md`: the project root or `src/`, and `src/` is tried
// first). `initBotId` wraps `fetch` and `XMLHttpRequest` so a request listed below carries BotID's
// challenge headers; it is a no-op under `next dev`, where `checkBotId()` answers human.
//
// The list is **load-bearing, not cosmetic**: a route missing from it makes `checkBotId()` in that
// route's handler report a bot. It lives in a different file from the handler, so a change to one
// without the other breaks the check; tests/unit/botid-registration.test.ts asserts the pair, and
// tests/e2e/contact.spec.ts that the built page's contact request carries the challenge header.
//
// `/api/agent` is here since Y-1, which gave it its own `checkBotId()` (spec 06 section 5, D-076).
// It answers live-off on every deployment until the owner switches live prompts on (Y-4).

initBotId({
  protect: [
    { path: "/api/contact", method: "POST" },
    { path: "/api/agent", method: "POST" },
  ],
});
