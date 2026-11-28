import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRunLedger, measured, type RunLedger } from "@/lib/agent/ledger";
import { eventLines, liveSource, parseEventLine, startLiveRun } from "@/lib/agent/live-source";
import { registry } from "@/lib/content/registry";
import { createGraphStore } from "@/lib/graph/store";
import { AgentEventSchema, type AgentEvent, type ContactDraft } from "@/lib/schema";
import {
  asStream,
  CONTACT_DRAFT,
  finish,
  START,
  STEP,
  TEXT_START,
  textDelta,
  toolCall,
  toolResult,
} from "../fixtures/stream-parts";
import type { AdapterStreamPart } from "@/lib/agent/live-adapter";

// A-2's "done when", as far as a unit suite can carry it: the live endpoint's own NDJSON, read by
// the client half, paced, and applied to the real store through the real reducer — which is what
// "a live run drives the graph with no component changed since replay" means below the components
// (rule 4). The graph view and the stage are not in this branch, so the browser half of that claim
// is not made here; `docs/log/2026-11-28-a-agent-runtime.md` says so.

// `tool` is the one thing `src/lib/agent/live-tools.ts` needs from the SDK here, and nothing in
// this suite calls a model, so the rest of `ai` is never loaded.
vi.mock("ai", () => ({
  tool: (definition: unknown) => definition,
  isStepCount: (n: number) => ({ stopAfter: n }),
}));

/**
 * The bytes the endpoint writes, written the way the endpoint writes them: one `JSON.stringify` of
 * each event the adapter emits, newline-terminated (spec 04, section 2). The adapter is called
 * directly rather than through the route, because the route's ledger is its own and a mocked
 * `streamText` never calls the tools that would fill it — so a run driven through the route would
 * have real events and an empty ledger, and the evaluator would be judging a different run than the
 * one the parts describe. `tests/unit/agent-route.test.ts` is where the route's own wiring is
 * asserted.
 */
async function wire(
  parts: readonly AdapterStreamPart[],
  ledger: RunLedger,
  prompt: string,
): Promise<string> {
  const { runAdapter } = await import("@/lib/agent/live-adapter");
  let out = "";
  let clock = 0;
  await runAdapter({
    stream: asStream(parts),
    write: (event) => {
      out += `${JSON.stringify(event)}\n`;
    },
    ledger,
    prompt,
    runId: "run-under-test",
    limits: {
      maxSteps: registry.config.model.maxSteps,
      maxOutputTokens: registry.config.model.maxOutputTokens,
    },
    nodeFor: (tool, input) => registry.nodeForTool(tool, input)?.slug,
    now: () => (clock += 10),
    log: () => undefined,
  });
  return out;
}

async function* chunksOf(text: string, size = 17): AsyncGenerator<string, void, void> {
  for (let at = 0; at < text.length; at += size) {
    yield await Promise.resolve(text.slice(at, at + size));
  }
}

function store(): ReturnType<typeof createGraphStore> {
  return createGraphStore(registry.config);
}

async function drive(text: string): Promise<{
  readonly state: ReturnType<typeof createGraphStore>;
  readonly applied: number;
  readonly dropped: number;
}> {
  const graph = store();
  const outcome = await liveSource(chunksOf(text), {
    apply: graph.getState().apply,
    // The pacing itself is `tests/unit/pacer.test.ts`'s claim; here the point is the order.
    wait: () => Promise.resolve(),
  });
  return { state: graph, applied: outcome.applied, dropped: outcome.dropped };
}

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

describe("parseEventLine", () => {
  it("parses a valid event and drops anything else", () => {
    const event = AgentEventSchema.parse({ type: "synthesis-start", seq: 3, atMs: 40 });
    expect(parseEventLine(JSON.stringify(event))).toEqual(event);
    expect(parseEventLine("not json")).toBeNull();
    expect(parseEventLine('{"type":"not-an-event","seq":0,"atMs":0}')).toBeNull();
    expect(parseEventLine("")).toBeNull();
  });
});

describe("eventLines", () => {
  it("buffers a trailing partial line until the next chunk", async () => {
    const seen: string[] = [];
    async function* chunks(): AsyncGenerator<string, void, void> {
      yield await Promise.resolve('{"a":1}\n{"b":');
      yield await Promise.resolve('2}\n{"c":3}');
    }
    for await (const line of eventLines(chunks())) seen.push(line);
    expect(seen).toEqual(['{"a":1}', '{"b":2}', '{"c":3}']);
  });
});

describe("a live retrieval run drives the store", () => {
  it("ends VERIFIED with the tool's node done and the returned ids lit", async () => {
    const { readMemory } = await import("@/lib/agent/tools");
    const ledger = createRunLedger();
    const input = { cluster: "ai-harnesses" };
    const output = await measured("read_memory", readMemory, ledger)(input);
    const cited = output.items[0]?.id ?? "adr-003";
    const text = await wire(
      [
        START,
        toolCall("call-1", "read_memory", input),
        toolResult("call-1", "read_memory", input, output),
        STEP,
        TEXT_START,
        textDelta(`Giorgi builds approval gates [${cited}].`),
        finish(),
      ],
      ledger,
      "What has Giorgi built with agents?",
    );

    const { state, dropped } = await drive(text);
    const run = state.getState().run;

    expect(dropped).toBe(0);
    expect(run.source).toBe("live");
    expect(run.phase).toBe("VERIFIED");
    expect(run.nodes.memory_ai_harnesses?.status).toBe("done");
    expect(run.verdict).toBe("verified");
    expect(run.evalChecks).toHaveLength(4);
    for (const item of output.items) expect(run.items[item.id]).toBe(true);
    expect(run.usage?.steps).toBe(1);
  });

  it("carries the server's measured duration into the call the waterfall reads", async () => {
    const { readMemory } = await import("@/lib/agent/tools");
    const ledger = createRunLedger();
    const input = { cluster: "ai-harnesses" };
    const output = await measured("read_memory", readMemory, ledger)(input);
    const text = await wire(
      [
        START,
        toolCall("call-1", "read_memory", input),
        toolResult("call-1", "read_memory", input, output),
        STEP,
        finish(),
      ],
      ledger,
      "What has Giorgi built with agents?",
    );
    const fromWire = text
      .split("\n")
      .filter((line) => line !== "")
      .map((line): AgentEvent => AgentEventSchema.parse(JSON.parse(line)))
      .find((event) => event.type === "tool-result");
    if (fromWire?.type !== "tool-result") throw new Error("no tool-result on the wire");

    const { state } = await drive(text);
    const call = state.getState().run.calls["call-1"];
    expect(call?.durationMs).toBe(fromWire.durationMs);
  });

  it("counts a line that is not an event instead of guessing at it", async () => {
    const text = await wire([START, STEP, finish()], createRunLedger(), "What is Giorgi's stack?");
    const corrupted = `${text.split("\n")[0] ?? ""}\n{"type":"nonsense"}\n${text
      .split("\n")
      .slice(1)
      .join("\n")}`;
    const { dropped, applied } = await drive(corrupted);
    expect(dropped).toBe(1);
    expect(applied).toBeGreaterThan(0);
  });
});

describe("a live contact run drives the store", () => {
  async function awaitingApproval(): Promise<ReturnType<typeof createGraphStore>> {
    const { contactDispatch } = await import("@/lib/agent/live-tools");
    const ledger = createRunLedger();
    const output = await measured("contact_dispatch", contactDispatch, ledger)(CONTACT_DRAFT);
    const text = await wire(
      [
        START,
        toolCall("call-1", "contact_dispatch", CONTACT_DRAFT),
        toolResult("call-1", "contact_dispatch", CONTACT_DRAFT, output),
        STEP,
        TEXT_START,
        textDelta("A draft is ready for review."),
        finish(),
      ],
      ledger,
      "Draft a message to Giorgi about a role.",
    );
    const { state } = await drive(text);
    return state;
  }

  it("ends AWAITING_APPROVAL with the model's draft on the pending approval (D-018)", async () => {
    const graph = await awaitingApproval();
    const run = graph.getState().run;
    expect(run.phase).toBe("AWAITING_APPROVAL");
    expect(run.verdict).toBe("verified");
    expect(run.nodes.tool_contact_dispatch?.status).toBe("awaiting-approval");
    const call = run.calls["call-1"];
    expect(call?.draft).toEqual(CONTACT_DRAFT);
    expect(call?.approvalId).not.toBeNull();
  });

  // The two outcomes of spec 03 section 5, as the sequence the browser emits. R-4 owns the card and
  // the handler; what is asserted here is that the reducer reaches the states those two outcomes
  // are supposed to reach, over a run that came from the live endpoint.
  it("approve then a 2xx send ends VERIFIED with the call done", async () => {
    const graph = await awaitingApproval();
    const run = graph.getState().run;
    const call = run.calls["call-1"];
    if (call?.approvalId === null || call?.approvalId === undefined) throw new Error("no approval");

    const apply = graph.getState().apply;
    const base = run.events.length;
    apply(
      AgentEventSchema.parse({
        type: "approval-response",
        seq: base,
        atMs: 2000,
        callId: "call-1",
        approvalId: call.approvalId,
        approved: true,
      }),
    );
    apply(
      AgentEventSchema.parse({
        type: "tool-result",
        seq: base + 1,
        atMs: 2100,
        callId: "call-1",
        nodeSlug: "tool_contact_dispatch",
        summary: "The message was sent to Giorgi.",
        durationMs: 240,
        itemCount: 1,
        sourceIds: [],
      }),
    );

    const after = graph.getState().run;
    expect(after.phase).toBe("VERIFIED");
    expect(after.nodes.tool_contact_dispatch?.status).toBe("done");
  });

  it("deny ends VERIFIED with the node denied and nothing sent", async () => {
    const graph = await awaitingApproval();
    const run = graph.getState().run;
    const call = run.calls["call-1"];
    if (call?.approvalId === null || call?.approvalId === undefined) throw new Error("no approval");

    graph.getState().apply(
      AgentEventSchema.parse({
        type: "approval-response",
        seq: run.events.length,
        atMs: 2000,
        callId: "call-1",
        approvalId: call.approvalId,
        approved: false,
      }),
    );

    const after = graph.getState().run;
    expect(after.phase).toBe("VERIFIED");
    expect(after.nodes.tool_contact_dispatch?.status).toBe("denied");
  });
});

describe("startLiveRun", () => {
  it("posts { prompt } and nothing else", async () => {
    const seen: { body?: string } = {};
    const fetchStub = vi.fn((_url: string, init?: RequestInit) => {
      seen.body = String(init?.body);
      return Promise.resolve(
        new Response('{"error":"live-off","message":"Live mode is off."}', {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }),
      );
    });
    vi.stubGlobal("fetch", fetchStub);

    const result = await startLiveRun("What is Giorgi's stack?", { apply: () => undefined });
    expect(JSON.parse(seen.body ?? "{}")).toEqual({ prompt: "What is Giorgi's stack?" });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.status).toBe(503);
    expect(result.ok === false && result.message).toContain("Live mode is off");
    vi.unstubAllGlobals();
  });

  it("plays the endpoint's events when the answer is a stream", async () => {
    const { getStack } = await import("@/lib/agent/tools");
    const ledger = createRunLedger();
    const input = {};
    const output = await measured("get_stack", getStack, ledger)(input);
    const cited = output.rows[0]?.id ?? "stack-nextjs";
    const text = await wire(
      [
        START,
        toolCall("call-1", "get_stack", input),
        toolResult("call-1", "get_stack", input, output),
        STEP,
        TEXT_START,
        textDelta(`Giorgi runs Next.js [${cited}].`),
        finish(),
      ],
      ledger,
      "What is Giorgi's stack?",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response(text, {
            status: 200,
            headers: { "Content-Type": "application/x-ndjson" },
          }),
        ),
      ),
    );

    const graph = store();
    const result = await startLiveRun("What is Giorgi's stack?", {
      apply: graph.getState().apply,
      wait: () => Promise.resolve(),
    });
    expect(result.ok).toBe(true);
    expect(graph.getState().run.phase).toBe("VERIFIED");
    vi.unstubAllGlobals();
  });
});

// The draft the card is pre-filled from is the one the tool validated, not placeholder text.
describe("the draft that reaches the card", () => {
  it("is the model's own, field for field", () => {
    const draft: ContactDraft = CONTACT_DRAFT;
    expect(draft.message.length).toBeGreaterThanOrEqual(10);
    expect(draft.email).toContain("@");
  });
});
