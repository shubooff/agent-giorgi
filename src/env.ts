// Server only (review of batch b-7, finding 9). A client module that imported this file shipped it
// whole into `.next/static/`, with every server variable's name and its `process.env` read. Next.js
// handles `server-only` itself, without the package: a client import is a build error. A client
// component gets what it needs as a prop from a server component, as the state route's runner gets
// its presets (spec 00 section 6). `pnpm check:routes` greps the build for the server names.
import "server-only";
import * as z from "zod";

const onOff = z.enum(["on", "off"]);

// The table of spec 06 section 1. `CONTACT_TO` is optional here and required only where mail is
// sent (finding R4, spec 04 section 11): `/api/agent` never reads it, so a deployment without it
// still answers "live mode is off", and `dispatchContact()` refuses when it is absent. When it is
// set, it must be an e-mail address, because it is the one place a recipient comes from (D-006).
const ServerEnvSchema = z.strictObject({
  LIVE_AGENT: onOff.default("off"),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  CONTACT_TO: z.email().optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  // Whether `/api/contact` may use the key at all (security M2 of the review of batch b-20, D-067).
  // Off by default: until the owner's WAF rule on the route exists (W-8) nothing limits how often a
  // page can post, so a deployment with a key still answers the labelled mock. The owner adds the
  // rule first, then sets this on (spec 06 section 4).
  CONTACT_SEND: onOff.default("off"),
  KV_REST_API_URL: z.url().optional(),
  KV_REST_API_TOKEN: z.string().min(1).optional(),
  LIVE_DAILY_TOKEN_BUDGET: z.coerce.number().int().positive().optional(),
  VERCEL_ENV: z.enum(["development", "preview", "production"]).optional(),
  VERCEL_URL: z.string().min(1).optional(),
  // The two facts the live guard reads (security M1 of the review of batch b-19, D-065). Vercel sets
  // `VERCEL=1` on every build and function, with or without `VERCEL_ENV`. Next.js sets `NODE_ENV`
  // itself: `development` under `next dev` only, `production` under `next build` and `next start`.
  // Any other value is kept rather than refused, so it fails the guard instead of the whole table.
  VERCEL: z.string().min(1).optional(),
  NODE_ENV: z.string().min(1).optional(),
  // Read by `botid/server` itself, which sends the deployment's OIDC token to the URL it names
  // instead of Vercel's. This project never sets it; `POST /api/contact` reads it only to refuse to
  // run its bot check while it is set (S-5, D-066), as `liveModel()` pins the model's URL (D-065).
  OVERRIDE_BOTID_SERVER_URL: z.string().min(1).optional(),
  // Read by `resend` itself: `true` makes the client hand every provider error object to
  // `console.error`, past this project's logging policy, and those objects can quote addresses.
  // This project never sets it; `dispatchContact()` reads it only to refuse to build a client while
  // it is set, whatever its value (security L3 of the review of batch b-20).
  RESEND_DEBUG: z.string().min(1).optional(),
});

const PublicEnvSchema = z.strictObject({
  NEXT_PUBLIC_SITE_ORIGIN: z.url(),
  NEXT_PUBLIC_E2E: z.literal("1").optional(),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;
export type PublicEnv = z.infer<typeof PublicEnvSchema>;

type Source = Readonly<Record<string, string | undefined>>;

// A blank row (`RESEND_API_KEY=` in a copied .env.example) reaches us as "", not undefined. It
// means "not set", so it is dropped with the absent ones; otherwise it fails `.min(1)`, `z.email()`
// or the enum and the first read of any key throws (review of batch b-2).
function drop(source: Source): Source {
  return Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value !== ""),
  );
}

export function parseServerEnv(source: Source): ServerEnv {
  const parsed = ServerEnvSchema.safeParse(drop(source));
  if (!parsed.success) {
    throw new Error(`Invalid server environment:\n${z.prettifyError(parsed.error)}`);
  }
  return Object.freeze(parsed.data);
}

export function parsePublicEnv(source: Source): PublicEnv {
  const parsed = PublicEnvSchema.safeParse(drop(source));
  if (!parsed.success) {
    throw new Error(`Invalid public environment:\n${z.prettifyError(parsed.error)}`);
  }
  return Object.freeze(parsed.data);
}

const serverSource: Source = {
  LIVE_AGENT: process.env.LIVE_AGENT,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  CONTACT_TO: process.env.CONTACT_TO,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  CONTACT_SEND: process.env.CONTACT_SEND,
  KV_REST_API_URL: process.env.KV_REST_API_URL,
  KV_REST_API_TOKEN: process.env.KV_REST_API_TOKEN,
  LIVE_DAILY_TOKEN_BUDGET: process.env.LIVE_DAILY_TOKEN_BUDGET,
  VERCEL_ENV: process.env.VERCEL_ENV,
  VERCEL_URL: process.env.VERCEL_URL,
  VERCEL: process.env.VERCEL,
  NODE_ENV: process.env.NODE_ENV,
  OVERRIDE_BOTID_SERVER_URL: process.env.OVERRIDE_BOTID_SERVER_URL,
  RESEND_DEBUG: process.env.RESEND_DEBUG,
};

// Inlined at build time, so each one is written out in full rather than read from a loop.
const publicSource: Source = {
  NEXT_PUBLIC_SITE_ORIGIN: process.env.NEXT_PUBLIC_SITE_ORIGIN,
  NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E,
};

// Both objects parse on the first read of any key rather than at import. Importing this module
// therefore costs nothing and cannot throw, which is what `pnpm build` needs: the build step takes
// no environment, here or in CI, and a prerendered page must not fail the build on a variable it
// does not use (spec 06 section 1). The first read still parses the whole table and throws one
// error naming the variable, so a misconfigured deployment fails on its first request rather than
// serving something half-configured.
function onFirstRead<T extends object>(keys: readonly (keyof T)[], parse: () => T): T {
  let parsed: T | undefined;
  const target = {} as T;
  for (const key of keys) {
    Object.defineProperty(target, key, {
      enumerable: true,
      get: () => (parsed ??= parse())[key],
    });
  }
  return Object.freeze(target);
}

// The test-only routes' build-time switch (D-032, rule 19), read on its own. Whether `/?state=`
// and `/e2e/states` exist must not depend on the site origin: a build takes no environment, so
// asking through `publicEnv` would make `pnpm build` demand a variable the question does not
// involve. It stays a row of `PublicEnvSchema` as well, so the parsed table still lists every
// variable this file reads (rule 10). Server components read it; the state route's client runner
// learns it only from the presets `page.tsx` hands it, which are null without the flag.
export const e2e: boolean = process.env.NEXT_PUBLIC_E2E === "1";

// The site's origin for the MCP tab's install command (D-052), read without demanding it: a build
// takes no environment (above), and the prerendered page must not fail on it. The value is trimmed
// first. Absent, blank or whitespace only (a paste artefact in a hosting dashboard, #193), it
// answers null and the tab prints no command, rather than a made-up host (rule 3; spec 06 section
// 1: a wrong origin in a copyable snippet is worse than none). Set but not a URL once trimmed, it
// throws, as `publicEnv` does: a misconfigured deployment fails its build rather than printing it.
export function parseSiteOrigin(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (trimmed === undefined || trimmed === "") return null;
  const url = new URL(parsePublicEnv({ NEXT_PUBLIC_SITE_ORIGIN: trimmed }).NEXT_PUBLIC_SITE_ORIGIN);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Invalid public environment: NEXT_PUBLIC_SITE_ORIGIN must be an http(s) URL");
  }
  return url.origin;
}

export function siteOrigin(): string | null {
  return parseSiteOrigin(publicSource.NEXT_PUBLIC_SITE_ORIGIN);
}

/**
 * Whether this server may run a live model call at all (security M1 of the review of batch b-19,
 * D-065): only a known-local development server, `next dev` on the owner's machine, which is where
 * the S-6 recorder posts. It fails closed: a Vercel build or function (`VERCEL` or `VERCEL_ENV` set,
 * whatever their value), `next start`, a test runner and an unset `NODE_ENV` are all refused. Until
 * Y-1's limits exist there is no deployment on which a live run is allowed (spec 04 section 2).
 */
export function isLocalDevelopment(
  source: Pick<ServerEnv, "NODE_ENV" | "VERCEL" | "VERCEL_ENV">,
): boolean {
  return (
    source.NODE_ENV === "development" &&
    source.VERCEL === undefined &&
    source.VERCEL_ENV === undefined
  );
}

export const env: ServerEnv = onFirstRead(
  Object.keys(ServerEnvSchema.shape) as readonly (keyof ServerEnv)[],
  () => parseServerEnv(serverSource),
);

export const publicEnv: PublicEnv = onFirstRead(
  Object.keys(PublicEnvSchema.shape) as readonly (keyof PublicEnv)[],
  () => parsePublicEnv(publicSource),
);
