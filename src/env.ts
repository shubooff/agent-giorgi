import * as z from "zod";

const onOff = z.enum(["on", "off"]);

const ServerEnvSchema = z.strictObject({
  LIVE_AGENT: onOff.default("off"),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  CONTACT_TO: z.string().min(3).includes("@"),
  RESEND_API_KEY: z.string().min(1).optional(),
  GITHUB_TOKEN: z.string().min(1).optional(),
  KV_REST_API_URL: z.url().optional(),
  KV_REST_API_TOKEN: z.string().min(1).optional(),
  LIVE_DAILY_TOKEN_BUDGET: z.coerce.number().int().positive().optional(),
  VERCEL_ENV: z.enum(["development", "preview", "production"]).optional(),
  VERCEL_URL: z.string().min(1).optional(),
});

const PublicEnvSchema = z.strictObject({
  NEXT_PUBLIC_SITE_ORIGIN: z.url(),
  NEXT_PUBLIC_RUNTIME_LABEL: z.string().min(1).default("LOCAL"),
  NEXT_PUBLIC_E2E: z.literal("1").optional(),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;
export type PublicEnv = z.infer<typeof PublicEnvSchema>;

type Source = Readonly<Record<string, string | undefined>>;

function drop(source: Source): Source {
  return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined));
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
  GITHUB_TOKEN: process.env.GITHUB_TOKEN,
  KV_REST_API_URL: process.env.KV_REST_API_URL,
  KV_REST_API_TOKEN: process.env.KV_REST_API_TOKEN,
  LIVE_DAILY_TOKEN_BUDGET: process.env.LIVE_DAILY_TOKEN_BUDGET,
  VERCEL_ENV: process.env.VERCEL_ENV,
  VERCEL_URL: process.env.VERCEL_URL,
};

// Inlined at build time, so each one is written out in full rather than read from a loop.
const publicSource: Source = {
  NEXT_PUBLIC_SITE_ORIGIN: process.env.NEXT_PUBLIC_SITE_ORIGIN,
  NEXT_PUBLIC_RUNTIME_LABEL: process.env.NEXT_PUBLIC_RUNTIME_LABEL,
  NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E,
};

// Both objects parse on the first read of any key rather than at import. Importing this module
// therefore costs nothing and cannot throw, which is what `pnpm build` needs: the build step takes
// no environment, here or in CI, and the test-only route of spec 03 section 7.2 has to ask in
// exactly such a build whether NEXT_PUBLIC_E2E is set. Parsing at import made that build fail on
// the production contact recipient, a variable the question does not involve. The first read still
// parses the whole environment and still throws one error naming the variable, so a misconfigured
// deployment fails on its first request rather than serving something half-configured.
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

// The test-only routes' build-time switch (spec 03 section 7.2, rule 19), read on its own. Whether
// `/e2e/states` and the fixture hook exist must not depend on the site origin or the contact
// recipient: a build takes no environment, so asking the question through `publicEnv` would make
// `pnpm build` demand variables the question does not involve. It stays a row of `PublicEnvSchema`
// as well, so the parsed table still lists every variable this file reads (rule 10).
export const e2e: boolean = process.env.NEXT_PUBLIC_E2E === "1";

// The top strip's runtime label (spec 06 section 1), read on its own for the reason `e2e` is: `/`
// prerenders during `pnpm build`, which takes no environment, and asking `publicEnv` for the label
// would make that build demand `NEXT_PUBLIC_SITE_ORIGIN`, a variable the strip does not involve.
// It stays a row of `PublicEnvSchema` as well, so the parsed table still lists every variable this
// file reads (rule 10). Blank or absent is the empty string, and the strip then prints no region
// rather than a placeholder one: a region nobody set is not a measurement (rule 3).
export const runtimeLabel: string = (process.env.NEXT_PUBLIC_RUNTIME_LABEL ?? "").trim();

export const env: ServerEnv = onFirstRead(
  Object.keys(ServerEnvSchema.shape) as readonly (keyof ServerEnv)[],
  () => parseServerEnv(serverSource),
);

export const publicEnv: PublicEnv = onFirstRead(
  Object.keys(PublicEnvSchema.shape) as readonly (keyof PublicEnv)[],
  () => parsePublicEnv(publicSource),
);
