// Y-1 · the shared limits of `POST /api/agent` (spec 06 section 5, D-076): a per-IP counter with a
// short expiry, and a daily output-token counter keyed by the UTC date, both in one store. The
// route asks `checkLimits` after BotID and the request's checks and before the gate and the model,
// so a refused request costs no tokens.
//
// The budget is reserved, then settled (review of batch b-24, finding 1). `checkLimits` adds the
// run's worst case to the day's counter before the run and refuses, undoing it, when that passes
// the budget; so runs that start together can never spend more than the budget between them.
// `settleAfterResponse` gives back what the run did not spend, from `after()`, once the response
// has finished, so it runs whether the visitor stayed or left and the response never waits on it.
//
// The store is Upstash Redis through Vercel's Marketplace (`KV_REST_API_URL`, `KV_REST_API_TOKEN`,
// read in `src/env.ts` only). Without one, on a local development server only, the counters live
// in this process's memory, which is correct only where one process is the whole server; on a
// deployment `liveHost()` refuses a live run before this module is reached (spec 04 section 2).

import "server-only";
import { Redis } from "@upstash/redis";
import { after } from "next/server";
import * as z from "zod";
import { env, liveHost, type LiveHost, type StoreConfig } from "@/env";
import { logError } from "@/lib/agent/log";
import { registry } from "@/lib/content/registry";

/**
 * What one run holds of the day's budget until it is settled: the counter it was added to (its own
 * UTC day, so a run that crosses midnight gives back to the day it took from) and how much. A
 * limiter without a budget reserves nothing (`key: null`).
 */
export type Reservation = { readonly key: string | null; readonly tokens: number };

export type LimitVerdict =
  | { readonly ok: true; readonly remaining: number; readonly reservation: Reservation }
  | {
      readonly ok: false;
      readonly reason: "per-ip" | "daily-budget";
      readonly retryAfterSec: number;
    };

/** A counter store: what the limits need of Redis, and what a test fakes. */
export type LimitStore = {
  /**
   * Adds `by` to the counter at `key`, creating it at 0 with an expiry of `ttlSec` first when it
   * does not exist, in one atomic step. The counter's new value and its seconds to expiry.
   */
  readonly add: (
    key: string,
    by: number,
    ttlSec: number,
  ) => Promise<{ readonly value: number; readonly ttlSec: number }>;
};

// The per-IP window: ten runs in ten minutes. A visitor asking questions by hand does not reach it.
// The S-6 recorder can (review of batch b-24, finding 6): locally every request shares the one key
// `loopback`, so a `--all` pass followed within ten minutes by re-runs or retries is answered 429
// `rate-limited` until the window ends or `next dev` restarts (spec 04 section 9). The daily
// budget, not this, is what bounds the owner's spend.
export const PER_IP_MAX_RUNS = 10;
export const PER_IP_WINDOW_SEC = 600;

// The daily counter outlives its day by one, so a run that ends just after midnight UTC still
// finds the key it read; nothing reads a day that old.
const DAY_TTL_SEC = 2 * 86_400;
// How long a limit check waits for the store before the route answers live-off (fail closed).
export const STORE_TIMEOUT_MS = 2_000;
const PREFIX = "agent-giorgi:limits";

const AddReplySchema = z.tuple([z.unknown(), z.number().int(), z.number().int()]);

/** The Upstash store. The token goes only to `url`, which `liveHost()` has checked is `https:`. */
export function redisStore(config: StoreConfig): LimitStore {
  const redis = new Redis({
    url: config.url,
    token: config.token,
    // No retry (review of batch b-24, finding 4). The client re-sends a whole MULTI when `fetch`
    // throws, and when the first attempt ran and only its reply was lost, a retry would count one
    // request twice. Every command here writes a counter, so none is safe to repeat; a call that
    // fails, or misses the deadline, refuses the run instead.
    retry: false,
    signal: () => AbortSignal.timeout(STORE_TIMEOUT_MS),
    // Telemetry off, so no telemetry headers are sent. The constructor still reads `process.env`
    // on every construction (`@upstash/redis` 1.41.1, `nodejs.mjs:263` takes the object, `:276`
    // reads `UPSTASH_CONSOLE`, `VERCEL` and `AWS_REGION` in turn until one is set) for a telemetry
    // argument it then drops, and discards the values; no option of the config form avoids that
    // read (review of batch b-24, finding 2). Rule 10 is about this project's code: the URL and
    // token come from `src/env.ts` through here, never from `Redis.fromEnv()`.
    enableTelemetry: false,
    automaticDeserialization: true,
  });
  return {
    add: async (key, by, ttlSec) => {
      // `SET … NX EX` creates the key with its expiry only when it is absent, and `INCRBY` keeps an
      // existing expiry, so the window is fixed from the first request and never extended. In one
      // MULTI, so a crash between the two cannot leave a counter that never expires.
      const reply = await redis
        .multi()
        .set(key, 0, { nx: true, ex: ttlSec })
        .incrby(key, by)
        .ttl(key)
        .exec();
      const [, value, ttl] = AddReplySchema.parse(reply);
      return { value, ttlSec: ttl };
    },
  };
}

type Clock = () => number;

/** This process's counters: correct only where one process is the whole server (spec 06 §5). */
export function memoryStore(now: Clock = Date.now): LimitStore {
  const counters = new Map<string, { value: number; expiresAtMs: number }>();
  const live = (key: string): { value: number; expiresAtMs: number } | undefined => {
    const entry = counters.get(key);
    if (entry !== undefined && entry.expiresAtMs <= now()) {
      counters.delete(key);
      return undefined;
    }
    return entry;
  };
  return {
    add: (key, by, ttlSec) => {
      const entry = live(key) ?? { value: 0, expiresAtMs: now() + ttlSec * 1000 };
      entry.value += by;
      counters.set(key, entry);
      return Promise.resolve({
        value: entry.value,
        ttlSec: Math.ceil((entry.expiresAtMs - now()) / 1000),
      });
    },
  };
}

export type LimitsOptions = {
  readonly store: LimitStore;
  // Output tokens a day across all visitors; null (local development only) is no daily cap.
  readonly dailyTokenBudget: number | null;
  // What each run reserves before it starts: the most it could spend.
  readonly worstCaseRunTokens: number;
  readonly now?: Clock;
};

export type Limits = {
  readonly checkLimits: (req: { readonly ip: string }) => Promise<LimitVerdict>;
  /** Gives back what a run did not spend of its reservation. `spent` is clamped to it. */
  readonly settle: (reservation: Reservation, spent: number) => Promise<void>;
};

const NO_RESERVATION: Reservation = { key: null, tokens: 0 };

/** `2026-12-05`, the UTC date of `ms`. */
export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Whole seconds from `ms` to the next midnight UTC, at least 1. */
export function secondsToUtcMidnight(ms: number): number {
  const date = new Date(ms);
  const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - ms) / 1000));
}

// The store never holds an address in clear: the key is a SHA-256 of it. That is a pseudonym, not
// anonymity (the IPv4 space can be enumerated), and the key expires with its window.
// Web Crypto rather than `node:crypto`, so the route's module graph gains no built-in to allow.
async function ipKey(ip: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0"));
  return `${PREFIX}:ip:${hex.join("").slice(0, 32)}`;
}

function dayKey(ms: number): string {
  return `${PREFIX}:tokens:${utcDay(ms)}`;
}

export function createLimits(options: LimitsOptions): Limits {
  const { store, dailyTokenBudget, worstCaseRunTokens } = options;
  const now = options.now ?? Date.now;
  const giveBack = async (reservation: Reservation, tokens: number): Promise<void> => {
    if (reservation.key === null || tokens <= 0) return;
    await store.add(reservation.key, -tokens, DAY_TTL_SEC);
  };
  return {
    checkLimits: async ({ ip }) => {
      const at = now();
      // The budget first, so a resting endpoint does not spend a visitor's per-IP allowance. The
      // reservation is one atomic INCRBY (in the store's MULTI): each caller sees the counter with
      // every reservation made before its own, and keeps its own only when that is within the
      // budget, so the reservations kept, and the runs' settled spend, never pass the budget
      // however many runs start together. A refused reservation is undone with a second call;
      // until then it can make another request near the limit rest too, which fails closed.
      let reservation = NO_RESERVATION;
      let before = 0;
      if (dailyTokenBudget !== null) {
        const key = dayKey(at);
        const { value } = await store.add(key, worstCaseRunTokens, DAY_TTL_SEC);
        reservation = { key, tokens: worstCaseRunTokens };
        if (value > dailyTokenBudget) {
          await giveBack(reservation, worstCaseRunTokens);
          return { ok: false, reason: "daily-budget", retryAfterSec: secondsToUtcMidnight(at) };
        }
        before = value - worstCaseRunTokens;
      }
      let counted: { readonly value: number; readonly ttlSec: number };
      try {
        counted = await store.add(await ipKey(ip), 1, PER_IP_WINDOW_SEC);
      } catch (cause) {
        // The run is refused (the route answers live-off), so its reservation goes back. If that
        // fails too, the store is down and the budget is only the poorer for it.
        await giveBack(reservation, reservation.tokens).catch(() => {});
        throw cause;
      }
      if (counted.value > PER_IP_MAX_RUNS) {
        await giveBack(reservation, reservation.tokens);
        // A key without an expiry (-1) or already gone (-2) would be a store fault; the whole window
        // is the honest wait then.
        const wait = counted.ttlSec > 0 ? counted.ttlSec : PER_IP_WINDOW_SEC;
        return { ok: false, reason: "per-ip", retryAfterSec: wait };
      }
      return {
        ok: true,
        remaining: dailyTokenBudget === null ? Number.POSITIVE_INFINITY : dailyTokenBudget - before,
        reservation,
      };
    },
    settle: async (reservation, spent) => {
      // A count that is not a whole, finite, non-negative number is not believed: the run keeps
      // its whole reservation. What is charged never passes what was reserved.
      const charged =
        !Number.isFinite(spent) || spent < 0
          ? reservation.tokens
          : Math.min(reservation.tokens, Math.ceil(spent));
      await giveBack(reservation, reservation.tokens - charged);
    },
  };
}

// The most one run can write: every step at its output cap (spec 04 section 2).
const WORST_CASE_RUN_TOKENS =
  registry.config.model.maxSteps * registry.config.model.maxOutputTokens;

function limitsFor(host: LiveHost): Limits {
  if (host.kind === "off") {
    // The route never asks when the guard is off; if it ever did, it gets no limiter and refuses.
    throw new Error(`no limits: live mode is off (${host.reason})`);
  }
  const store =
    host.store !== null
      ? redisStore(host.store)
      : host.kind === "local"
        ? memoryStore()
        : undefined;
  if (store === undefined) throw new Error("no limits: a deployment needs the shared store");
  return createLimits({
    store,
    dailyTokenBudget: host.dailyTokenBudget,
    worstCaseRunTokens: WORST_CASE_RUN_TOKENS,
  });
}

// The one module-level `let` rule 18 allows outside the browser (spec 00 section 4, spec 06
// section 5): this server's limiter, built on first use from the environment, which does not change
// while a process lives. With a store it holds only the client; on a local development server
// without one it holds the in-memory counters, which are per process by design.
let current: Limits | undefined;

function limits(): Limits {
  current ??= limitsFor(liveHost(env));
  return current;
}

export function checkLimits(req: { readonly ip: string }): Promise<LimitVerdict> {
  return limits().checkLimits(req);
}

/**
 * Settles `reservation` once the response has finished, with what `spent` resolves to (0 for a
 * run that never called the model), through Next.js's `after()`: it runs after the response ends,
 * however it ended, a visitor who left included, and the response never waits on the store. Must
 * be called while the request is being handled. A settle the store refuses is logged with the
 * error's name only; the run keeps its whole reservation, which costs budget, never money.
 */
export function settleAfterResponse(reservation: Reservation, spent: Promise<number>): void {
  if (reservation.key === null) return;
  after(async () => {
    try {
      await limits().settle(reservation, await spent);
    } catch (cause) {
      logError("api/agent", "a run's usage could not be settled", cause);
    }
  });
}
