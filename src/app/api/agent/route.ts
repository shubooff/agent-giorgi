import { isStepCount, streamText } from "ai";
import { checkBotId } from "botid/server";
import { env, isLocalDevelopment, liveHost } from "@/env";
import { BOT_CHECK_TIMEOUT_MS, botVerdict, withDeadline } from "@/lib/agent/bot-check";
import { createEvaluate } from "@/lib/agent/evaluator";
import { gate } from "@/lib/agent/gate";
import { createRunLedger } from "@/lib/agent/ledger";
import { createEmitter, runAdapter, safeErrorMessage } from "@/lib/agent/live-adapter";
import { checkLimits, type LimitVerdict, recordUsage } from "@/lib/agent/limits";
import type { AdapterStreamPart } from "@/lib/agent/live-adapter";
import { liveTools } from "@/lib/agent/live-tools";
import { logError, logInfo } from "@/lib/agent/log";
import { liveModel } from "@/lib/agent/provider";
import { checkLiveRequest, clientKey, readCappedBody } from "@/lib/agent/request-guard";
import { SYSTEM_PROMPT } from "@/lib/agent/prompt";
import { registry } from "@/lib/content/registry";
import { AgentRefusalSchema, AgentRequestSchema, type AgentEvent } from "@/lib/schema";

// S-1 · POST /api/agent (spec 04 sections 1 and 2), ported from `archive/a-agent-runtime`. One
// request, one run, one reader of the stream, and a body that is exactly `{ prompt }` (D-018).
// The response is newline-delimited JSON, one `AgentEvent` per line and nothing else.
//
// Nothing reachable from this file imports a mail sender: `draft_contact` returns a draft, the
// adapter raises `approval-request`, and only POST /api/contact sends (D-018, rule 5).
// tests/unit/agent-module-graph.test.ts walks this file's module graph and proves it (finding R2).
//
// The order (spec 04 sections 1 and 2, spec 06 section 5, D-076): the switch and the deployed
// guard, which read only the environment; BotID, before anything of the request is read; the
// request's headers and capped body; the shared limits; then the gate and the model. A refused
// request costs no tokens, and every refusal before the limits costs no store call.
//
// The route is listed in `initBotId({ protect: [...] })` in `src/instrumentation-client.ts`; that
// registration is load-bearing (tests/unit/botid-registration.test.ts asserts the pair).

export const runtime = "nodejs";
export const maxDuration = 60;

// On every response of the route, refusal or stream: never cached, and never sniffed as another
// type than the one it says (security L3 of the review of batch b-19).
const COMMON = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } as const;

function refuse(
  body: unknown,
  status: number,
  extra: Readonly<Record<string, string>> = {},
): Response {
  return new Response(JSON.stringify(AgentRefusalSchema.parse(body)), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...COMMON, ...extra },
  });
}

// The model's stream, passed through unchanged, with the `finish` part's total output tokens kept
// for the budget (spec 06 section 5: "recordUsage runs from the finish part with the real output
// tokens"). The adapter reads the same parts it always did.
async function* metered(
  stream: AsyncIterable<AdapterStreamPart>,
  seen: { outputTokens: number | null },
): AsyncGenerator<AdapterStreamPart> {
  for await (const part of stream) {
    if (part.type === "finish") {
      const tokens = part.totalUsage.outputTokens;
      seen.outputTokens = typeof tokens === "number" ? tokens : null;
    }
    yield part;
  }
}

const LIVE_OFF = { error: "live-off", message: "Live mode is off. The chips play recorded runs." };
const BOT_CHECK_DOWN = {
  error: "live-off",
  message: "Live mode is off: the bot check could not run.",
};
const LIMITS_DOWN = {
  error: "live-off",
  message: "Live mode is off: the limits could not be checked.",
};
const RESTING = {
  error: "resting",
  message: "Live mode is resting until tomorrow (UTC). The chips still play recorded runs.",
};

export async function POST(request: Request): Promise<Response> {
  // Before the body is read: production runs with LIVE_AGENT=off and pays one comparison (D-013).
  if (env.LIVE_AGENT !== "on") return refuse(LIVE_OFF, 503);
  // The deployed guard (spec 04 section 2 step 2, finding R1, D-065 as amended by D-076). It is an
  // allow-list and fails closed: a live run happens on a known-local development server, or on a
  // production deployment on Vercel with the shared store and the daily budget both configured.
  // Anything else, a preview, `next start` and a deployment missing a piece included, answers
  // live-off whatever the switch says, before the request is read.
  const host = liveHost(env);
  if (host.kind === "off") {
    logInfo("api/agent", `live run refused by the deployed guard (${host.reason})`);
    return refuse(LIVE_OFF, 503);
  }
  const where = host.kind;
  const apiKey = env.ANTHROPIC_API_KEY;
  if (apiKey === undefined) {
    return refuse({ error: "live-off", message: "Live mode is off: there is no model key." }, 503);
  }
  // `botid/server` would send the deployment's OIDC token to the URL this names (D-066).
  if (env.OVERRIDE_BOTID_SERVER_URL !== undefined) {
    logInfo("api/agent", "bot check refused: OVERRIDE_BOTID_SERVER_URL is set");
    return refuse(BOT_CHECK_DOWN, 503);
  }

  // BotID Basic (spec 06 section 5, D-076), before the request's headers or body are read, as on
  // `/api/contact` (D-066): it answers human without checking only where `isLocalDevelopment()`
  // says so, a check that throws or does not answer in time could not run, and only `isBot: false`
  // with `isHuman: true` is a human. Every refusal here is before the limits and the model.
  let verdict: ReturnType<typeof botVerdict>;
  try {
    verdict = botVerdict(
      await withDeadline(
        checkBotId({ developmentOptions: { isDevelopment: isLocalDevelopment(env) } }),
        BOT_CHECK_TIMEOUT_MS,
      ),
    );
  } catch (cause) {
    logError("api/agent", "the bot check could not run", cause);
    return refuse(BOT_CHECK_DOWN, 503);
  }
  if (verdict === "bot") {
    logInfo("api/agent", "live run refused: a bot");
    await request.body?.cancel().catch(() => {});
    return refuse({ error: "bad-request", field: "bot", message: "Access denied." }, 403);
  }
  if (verdict !== "human") {
    logInfo("api/agent", "the bot check could not run (no usable verdict)");
    return refuse(BOT_CHECK_DOWN, 503);
  }

  // Security M2 (D-065): locally, a same-origin request from a loopback host with a JSON body; on a
  // deployment, a request from this site's own page with a JSON body (D-076).
  const refused = checkLiveRequest(request, where);
  if (refused !== null) {
    logInfo("api/agent", `live run refused: the request's ${refused.field} is not allowed`);
    return refuse(
      { error: "bad-request", field: refused.field, message: refused.message },
      refused.status,
    );
  }

  // Security M3: never more than the largest valid body is read, chunked or not, then parsed.
  const body = await readCappedBody(request);
  if (!body.ok) {
    const { status, field, message } = body.refusal;
    return refuse({ error: "bad-request", field, message }, status);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(body.text);
  } catch {
    return refuse({ error: "bad-json", message: "The body is not JSON." }, 400);
  }
  const parsed = AgentRequestSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join(".") ?? "";
    // An unknown key names itself (strict schema); a bad value names its field.
    const keys = issue !== undefined && "keys" in issue ? issue.keys : [];
    const field = (path.length > 0 ? path : (keys[0] ?? "body")).slice(0, 40);
    return refuse({ error: "bad-request", field, message: "The body must be { prompt }." }, 400);
  }

  // The shared limits (Y-1, spec 06 section 5), last before any run: a refusal here costs no tokens.
  // The key is the client's address as Vercel's edge set it, or the one local key; a request
  // without a usable address, or a store that does not answer, is refused, never let through.
  const ip = clientKey(request, where);
  if (ip === null) {
    logInfo("api/agent", "live run refused: the client address is unknown");
    return refuse(LIMITS_DOWN, 503);
  }
  let limit: LimitVerdict;
  try {
    limit = await checkLimits({ ip });
  } catch (cause) {
    logError("api/agent", "the limits could not be checked", cause);
    return refuse(LIMITS_DOWN, 503);
  }
  if (!limit.ok) {
    if (limit.reason === "daily-budget") {
      // Not the visitor's fault, so not an error status: the ask box says live mode is resting and
      // the chips still play recorded runs (spec 01 section 1.8, Y-2).
      logInfo("api/agent", "live run refused: the daily budget is spent");
      return refuse(RESTING, 200);
    }
    logInfo("api/agent", "live run refused: the per-IP limit");
    return refuse(
      {
        error: "rate-limited",
        message: "Too many live questions from here. Try again in a few minutes.",
      },
      429,
      { "Retry-After": String(limit.retryAfterSec) },
    );
  }

  const config = registry.config;
  const prompt = parsed.data.prompt;
  const trimmed = prompt.trim();
  const runId = crypto.randomUUID();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // Set when the model is called: null until its `finish` part says otherwise, and a run that
      // ends without one is counted as the most it could have spent (src/lib/agent/limits.ts).
      let meter: { outputTokens: number | null } | null = null;
      const write = (event: AgentEvent): void => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      const emitter = createEmitter({ write });
      try {
        emitter.emit({
          type: "run-start",
          runId,
          mode: "live",
          source: "web",
          prompt,
          queryId: null,
        });

        // The input gate (S-4, spec 04 section 7, D-030): four deterministic checks before any
        // model call. A filter and a display of what was checked, not a security control.
        const screened = gate(prompt, { maxPromptChars: config.model.maxPromptChars });
        emitter.emit({ type: "gate-result", verdict: screened.verdict, checks: screened.checks });
        if (screened.verdict === "refuse") {
          // Spec 04 section 7.5: a refused run ends here and the model is never called. The log
          // carries the run id and the failed checks, never the prompt.
          const failed = screened.checks.filter((check) => !check.pass).map((check) => check.name);
          logInfo("api/agent", `run ${runId} refused by the gate: ${failed.join(", ")}`);
          emitter.emit({
            type: "run-finish",
            usage: { inputTokens: null, outputTokens: null, steps: 0, finishReason: null },
            totalMs: emitter.atMs(),
          });
          return;
        }

        const ledger = createRunLedger();
        const tools = liveTools(ledger);
        emitter.emit({
          type: "context-ready",
          promptChars: trimmed.length,
          toolCount: Object.keys(tools).length,
        });

        const usage: { outputTokens: number | null } = { outputTokens: null };
        meter = usage;
        const result = streamText({
          // Anthropic's own URL, whatever `ANTHROPIC_BASE_URL` says (security M4).
          model: liveModel(apiKey, config.model.id),
          // `instructions`: AI SDK 7.1 deprecates `system` in its favour (read from the installed
          // package's types, 2026-12-05).
          instructions: SYSTEM_PROMPT,
          prompt: trimmed,
          tools,
          stopWhen: isStepCount(config.model.maxSteps),
          maxOutputTokens: config.model.maxOutputTokens,
          abortSignal: request.signal,
          // Errors reach the adapter as `error` parts; this keeps the SDK from printing the
          // provider's text a second time.
          onError: () => {},
        });

        // Awaited, and that is load-bearing: the adapter writes `eval-result` and `run-finish`
        // after the model's `finish` part, and a producer that closed without waiting would drop
        // them (old ruling R11). The evaluator gets the limits this call was made with (S-3).
        await runAdapter({
          stream: metered(result.stream, usage),
          emitter,
          ledger,
          evaluate: createEvaluate({
            maxSteps: config.model.maxSteps,
            maxOutputTokens: config.model.maxOutputTokens,
          }),
          offered: new Set(Object.keys(tools)),
        });
      } catch (cause) {
        logError("api/agent", `run ${runId} failed`, cause);
        if (!emitter.ended()) {
          try {
            emitter.emit({ type: "run-error", message: safeErrorMessage(cause) });
          } catch (writeCause) {
            logError("api/agent", "the response stream could not be written", writeCause);
          }
        }
      } finally {
        // The response ends first: the visitor, and the recorder, never wait on the store (review
        // of batch b-24, finding 7). Then, however the run ended: once the model was called, its
        // output counts against the day's budget. A store that fails here is logged; the run
        // already happened. A reader that cancelled has closed the stream already, and `close()`
        // throws then; that must not skip the record.
        try {
          controller.close();
        } catch {
          // Already closed by a cancelled reader.
        }
        if (meter !== null) {
          try {
            await recordUsage(meter.outputTokens);
          } catch (cause) {
            logError("api/agent", `run ${runId} usage could not be recorded`, cause);
          }
        }
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", ...COMMON },
  });
}
