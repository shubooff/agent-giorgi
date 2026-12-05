import { isStepCount, streamText } from "ai";
import { env, isLocalDevelopment } from "@/env";
import { createEvaluate } from "@/lib/agent/evaluator";
import { gate } from "@/lib/agent/gate";
import { createRunLedger } from "@/lib/agent/ledger";
import { createEmitter, runAdapter, safeErrorMessage } from "@/lib/agent/live-adapter";
import { liveTools } from "@/lib/agent/live-tools";
import { logError, logInfo } from "@/lib/agent/log";
import { liveModel } from "@/lib/agent/provider";
import { checkLiveRequest, readCappedBody } from "@/lib/agent/request-guard";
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

export const runtime = "nodejs";
export const maxDuration = 60;

// On every response of the route, refusal or stream: never cached, and never sniffed as another
// type than the one it says (security L3 of the review of batch b-19).
const COMMON = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } as const;

function refuse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(AgentRefusalSchema.parse(body)), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...COMMON },
  });
}

const LIVE_OFF = { error: "live-off", message: "Live mode is off. The chips play recorded runs." };

export async function POST(request: Request): Promise<Response> {
  // Before the body is read: production runs with LIVE_AGENT=off and pays one comparison (D-013).
  if (env.LIVE_AGENT !== "on") return refuse(LIVE_OFF, 503);
  // The deployed guard (spec 04 section 2 step 2, finding R1, D-065): until Y-1's limits exist,
  // live runs happen under `next dev` on the owner's machine only. It is an allow-list and fails
  // closed: a Vercel deployment of any kind, `next start` and any host that is not known to be a
  // local development server answer live-off whatever the switch says (security M1).
  if (!isLocalDevelopment(env)) {
    logInfo("api/agent", "live run refused: this is not a local development server (D-065)");
    return refuse(LIVE_OFF, 503);
  }
  const apiKey = env.ANTHROPIC_API_KEY;
  if (apiKey === undefined) {
    return refuse({ error: "live-off", message: "Live mode is off: there is no model key." }, 503);
  }
  // Security M2 (D-065): a same-origin request from a loopback host, with a JSON body, or nothing.
  const refused = checkLiveRequest(request);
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

  const config = registry.config;
  const prompt = parsed.data.prompt;
  const trimmed = prompt.trim();
  const runId = crypto.randomUUID();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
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
          stream: result.stream,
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
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", ...COMMON },
  });
}
