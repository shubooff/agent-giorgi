import { initBotId } from "botid/client/core";

// The client half of BotID (spec 06 section 4, spec 04 section 8). The script this installs attaches
// the challenge headers to the requests listed here, and the list is **load-bearing, not cosmetic**:
// a route missing from it makes `checkBotId()` in that route's handler fail.
//
// It lives in a different file from the handler, so a change to either without the other breaks the
// check. tests/unit/botid-registration.test.ts asserts that every route calling `checkBotId()`
// appears below, which is what makes the pair testable rather than a convention.
//
// `/api/agent` is not here on purpose: it takes a 300-character string, it can send nothing, and it
// is switched off in production (D-013). Protecting it would bill a `checkBotId()` call for a route
// that costs one comparison.

initBotId({
  protect: [{ path: "/api/contact", method: "POST" }],
});
