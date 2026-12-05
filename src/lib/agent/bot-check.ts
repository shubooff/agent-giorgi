// BotID's verdict and deadline, shared by the two routes that run `checkBotId()`: `/api/contact`
// (S-5, D-066) and `/api/agent` (Y-1, D-076). Both read a verdict the same way and stop waiting at
// the same deadline, so a check that could not run fails closed on both.

// BotID's verdict as the route may trust it (correctness 1 and security M1 of the review of batch
// b-20). `botid` 1.5.14 reads Vercel's reply without checking its status and answers
// `isHuman: !reply.isBot`, so an error body without `isBot` came back as `{ isHuman: true }` with
// `isBot` undefined, which a plain `if (isBot)` let through. Only both booleans, set the right way,
// are a human; a bot is a bot; anything else is a check that could not run.
export type BotVerdict = "human" | "bot" | "unknown";

export function botVerdict(answer: unknown): BotVerdict {
  if (typeof answer !== "object" || answer === null) return "unknown";
  const isBot: unknown = Reflect.get(answer, "isBot");
  const isHuman: unknown = Reflect.get(answer, "isHuman");
  if (isBot === true) return "bot";
  return isBot === false && isHuman === true ? "human" : "unknown";
}

// How long the route waits for BotID (correctness 8 of the review of batch b-20). `botid` 1.5.14's
// fetch to Vercel has no deadline and takes no signal, so the route stops waiting instead: past
// this, the check could not run, and the answer is the 503 of spec 04 section 8. The client's own
// deadline (`CONTACT_POST_TIMEOUT_MS`) is longer than this and the provider's ten seconds together.
export const BOT_CHECK_TIMEOUT_MS = 5_000;

/** `promise`, or a rejection with an error named `TimeoutError` once `ms` have passed. */
export function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(`no answer within ${String(ms)} ms`);
      error.name = "TimeoutError";
      reject(error);
    }, ms);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}
