import { createAnthropic } from "@ai-sdk/anthropic";
import { isStepCount, streamText } from "ai";
import { env } from "@/env";
import { runAdapter, safeErrorMessage } from "@/lib/agent/live-adapter";
import { createRunLedger } from "@/lib/agent/ledger";
import { logError } from "@/lib/agent/log";
import { liveTools } from "@/lib/agent/live-tools";
import { SYSTEM_PROMPT } from "@/lib/agent/prompt";
import { registry } from "@/lib/content/registry";
import { AgentEventSchema, AgentRequestSchema, type AgentEvent } from "@/lib/schema";

// A-1 · POST /api/agent (spec 04, sections 1 and 2). One request, one run, one reader of the
// stream, and a body that is exactly `{ prompt }` (D-018): no messages, no resume, nothing a client
// could use to put more than a bounded string into the model.
//
// The response is newline-delimited JSON, one `AgentEvent` per line and nothing else, so the client
// needs no event-name parsing and the recorder writes a trace by collecting lines (section 9).
//
// **Nothing reachable from this file imports src/lib/agent/dispatch.ts.** The live `contact_dispatch`
// tool returns a validated draft and the adapter raises `approval-request`; the only path that can
// send is POST /api/contact, which the human reaches by pressing APPROVE (D-018, rule 5).
// tests/unit/agent-route.test.ts walks the module graph from here and asserts it.

export const runtime = "nodejs";
export const maxDuration = 60;

const NDJSON_HEADERS = {
  "Content-Type": "application/x-ndjson; charset=utf-8",
  "Cache-Control": "no-store",
} as const;

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// 503 and not 404: the endpoint exists and is switched off, which is what the dock says to a
// visitor (spec 02 section 9). `error` stays the one string the client branches on.
function liveOff(reason: "switch" | "no-key"): Response {
  return json(
    {
      error: "live-off",
      reason,
      message:
        reason === "switch"
          ? "Live mode is off. The chips play recorded runs."
          : "Live mode is off: this deployment has no model key.",
    },
    503,
  );
}

export async function POST(request: Request): Promise<Response> {
  // Before the body is read, before the limiter L-1 adds, before anything that costs: production
  // runs with LIVE_AGENT=off and pays one comparison for it (D-013, spec 04 section 2).
  if (env.LIVE_AGENT !== "on") return liveOff("switch");
  const apiKey = env.ANTHROPIC_API_KEY;
  if (apiKey === undefined) return liveOff("no-key");

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: "bad-json", message: "The body is not JSON." }, 400);
  }

  const parsed = AgentRequestSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue === undefined || issue.path.length === 0 ? "body" : issue.path.join(".");
    return json(
      { error: "bad-request", field, message: issue?.message ?? "The body is not a prompt." },
      400,
    );
  }

  const config = registry.config;
  // The schema's cap is the contract's; the config's is the one the owner may lower. A longer
  // prompt names the field rather than being truncated silently (spec 04, section 2).
  if (parsed.data.prompt.length > config.model.maxPromptChars) {
    return json(
      {
        error: "bad-request",
        field: "prompt",
        message: `Too long: at most ${String(config.model.maxPromptChars)} characters.`,
      },
      400,
    );
  }

  const ledger = createRunLedger();
  const result = streamText({
    model: createAnthropic({ apiKey })(config.model.id),
    system: SYSTEM_PROMPT,
    prompt: parsed.data.prompt,
    tools: liveTools(ledger),
    stopWhen: isStepCount(config.model.maxSteps),
    maxOutputTokens: config.model.maxOutputTokens,
    abortSignal: request.signal,
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (event: AgentEvent): void => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        // Awaited, and that is load-bearing: `runAdapter` does strictly more than the model's
        // stream — after the `finish` part it runs the evaluator and writes `eval-result` and
        // `run-finish`. A producer that closed without waiting would drop those two silently
        // (R11; tests/unit/agent-route.test.ts fails without this await).
        await runAdapter({
          stream: result.stream,
          write,
          ledger,
          prompt: parsed.data.prompt,
          runId: crypto.randomUUID(),
          limits: {
            maxSteps: config.model.maxSteps,
            maxOutputTokens: config.model.maxOutputTokens,
          },
          nodeFor: (tool, input) => registry.nodeForTool(tool, input)?.slug,
        });
      } catch (cause) {
        // The adapter already turns a failing stream into one `run-error`, so reaching here means
        // the write side itself failed — a closed controller, say. The event is still written with
        // seq 0, because there is no run left to continue numbering.
        logError("api/agent", "the response stream failed", cause);
        write(
          AgentEventSchema.parse({
            type: "run-error",
            seq: 0,
            atMs: 0,
            message: safeErrorMessage(cause),
          }),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: NDJSON_HEADERS });
}
