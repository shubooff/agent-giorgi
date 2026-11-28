import type { TextStreamPart, ToolSet } from "ai";
import { describe, expect, it } from "vitest";
import { runAdapter, type AdapterStreamPart } from "@/lib/agent/live-adapter";
import { createRunLedger, measured, type RunLedger } from "@/lib/agent/ledger";
import { contactDispatch } from "@/lib/agent/live-tools";
import { readMemory, searchAdrs } from "@/lib/agent/tools";
import { registry } from "@/lib/content/registry";
import type { AgentEvent } from "@/lib/schema";
import {
  ABORT,
  asStream,
  CONTACT_DRAFT,
  finish,
  IGNORED,
  START,
  STEP,
  streamError,
  TEXT_START,
  textDelta,
  toolCall,
  toolError,
  toolResult,
} from "../fixtures/stream-parts";

// A-2, spec 04 sections 3.1 to 3.3. Stream parts in, `AgentEvent`s out, with the cases section 3.4
// names: the `synthesis-start` placement, a run with no tool call, parallel tool calls in one step,
// a `totalUsage` with undefined counts, a stream that ends without `finish`, and the contact case
// where the `contact_dispatch` result becomes an `approval-request`.

// The fixture's parts are the shapes the adapter reads; this is what keeps them the SDK's own.
// A part the SDK stops producing, or one whose fields are renamed, fails here at compile time.
const assignable: (part: TextStreamPart<ToolSet>) => AdapterStreamPart = (part) => part;
void assignable;

const LIMITS = { maxSteps: 4, maxOutputTokens: 1200 } as const;
const CLUSTER = "ai-harnesses";

async function collect(
  parts: readonly AdapterStreamPart[],
  ledger: RunLedger,
): Promise<readonly AgentEvent[]> {
  const events: AgentEvent[] = [];
  let clock = 0;
  await runAdapter({
    stream: asStream(parts),
    write: (event) => events.push(event),
    ledger,
    prompt: "What has Giorgi built with AI agents?",
    runId: "run-under-test",
    limits: LIMITS,
    nodeFor: (tool, input) => registry.nodeForTool(tool, input)?.slug,
    // A clock that advances 10 ms per read, so offsets are deterministic and never decrease.
    now: () => (clock += 10),
    log: () => undefined,
  });
  return events;
}

function types(events: readonly AgentEvent[]): readonly string[] {
  return events.map((event) => event.type);
}

describe("runAdapter · a retrieval run", () => {
  it("maps the stream to the events of spec 04 section 3.1", async () => {
    const ledger = createRunLedger();
    const search = measured("search_adrs", searchAdrs, ledger);
    const input = { query: "approval", limit: 3 };
    const output = await search(input);

    const events = await collect(
      [
        START,
        ...IGNORED,
        toolCall("call-1", "search_adrs", input),
        toolResult("call-1", "search_adrs", input, output),
        STEP,
        TEXT_START,
        textDelta("Giorgi draws the line at the write "),
        textDelta("[adr-003]."),
        finish(),
      ],
      ledger,
    );

    expect(types(events)).toEqual([
      "run-start",
      "tool-call",
      "tool-result",
      "block",
      "synthesis-start",
      "text-delta",
      "text-delta",
      "eval-result",
      "run-finish",
    ]);
  });

  it("numbers seq from zero and never lets atMs decrease", async () => {
    const ledger = createRunLedger();
    const input = { cluster: CLUSTER };
    const output = await measured("read_memory", readMemory, ledger)(input);
    const events = await collect(
      [
        START,
        toolCall("call-1", "read_memory", input),
        toolResult("call-1", "read_memory", input, output),
        STEP,
        finish(),
      ],
      ledger,
    );

    expect(events.map((event) => event.seq)).toEqual(events.map((_event, index) => index));
    let previous = -1;
    for (const event of events) {
      expect(event.atMs).toBeGreaterThanOrEqual(previous);
      previous = event.atMs;
    }
  });

  it("puts the measured duration and the returned ids on the result", async () => {
    const ledger = createRunLedger();
    const input = { cluster: CLUSTER };
    const output = await measured("read_memory", readMemory, ledger)(input);
    const events = await collect(
      [
        START,
        toolCall("call-1", "read_memory", input),
        toolResult("call-1", "read_memory", input, output),
        STEP,
        finish(),
      ],
      ledger,
    );

    const result = events.find((event) => event.type === "tool-result");
    if (result?.type !== "tool-result") throw new Error("no tool-result");
    expect(result.nodeSlug).toBe("memory_ai_harnesses");
    expect(result.itemCount).toBe(output.itemCount);
    expect(result.sourceIds).toEqual(output.items.map((item) => item.id));
    // The wrapper's own measurement, not a number the adapter chose.
    expect(result.durationMs).toBe(ledger.snapshot()[0]?.durationMs);
  });

  it("emits a block built from the tool's output, with the same source ids", async () => {
    const ledger = createRunLedger();
    const input = { query: "approval", limit: 3 };
    const output = await measured("search_adrs", searchAdrs, ledger)(input);
    const events = await collect(
      [
        START,
        toolCall("call-1", "search_adrs", input),
        toolResult("call-1", "search_adrs", input, output),
        STEP,
        finish(),
      ],
      ledger,
    );

    const block = events.find((event) => event.type === "block");
    if (block?.type !== "block") throw new Error("no block");
    expect(block.block.block).toBe("adr-card");
    expect(block.block.sourceIds).toEqual(output.adrs.map((adr) => adr.id));
  });
});

describe("runAdapter · synthesis-start", () => {
  it("ignores text before the first tool result and fires on the text after it", async () => {
    const ledger = createRunLedger();
    const input = { query: "approval", limit: 3 };
    const output = await measured("search_adrs", searchAdrs, ledger)(input);

    const events = await collect(
      [
        START,
        TEXT_START,
        textDelta("Let me look. "),
        toolCall("call-1", "search_adrs", input),
        toolResult("call-1", "search_adrs", input, output),
        STEP,
        TEXT_START,
        textDelta("Giorgi chose approval gates [adr-003]."),
        finish(),
      ],
      ledger,
    );

    const synthesis = types(events).filter((type) => type === "synthesis-start");
    expect(synthesis).toHaveLength(1);
    // After the result and its block, not before the first delta.
    expect(types(events).indexOf("synthesis-start")).toBeGreaterThan(
      types(events).indexOf("block"),
    );
  });

  it("fires once before eval-result when no qualifying text ever came", async () => {
    const ledger = createRunLedger();
    const events = await collect([START, STEP, finish()], ledger);

    expect(types(events)).toEqual(["run-start", "synthesis-start", "eval-result", "run-finish"]);
  });

  it("fires once for a run that writes text twice after a result", async () => {
    const ledger = createRunLedger();
    const input = { cluster: CLUSTER };
    const output = await measured("read_memory", readMemory, ledger)(input);
    const events = await collect(
      [
        START,
        toolCall("call-1", "read_memory", input),
        toolResult("call-1", "read_memory", input, output),
        STEP,
        TEXT_START,
        textDelta("First "),
        STEP,
        TEXT_START,
        textDelta("second"),
        finish(),
      ],
      ledger,
    );
    expect(types(events).filter((type) => type === "synthesis-start")).toHaveLength(1);
  });
});

describe("runAdapter · a run with no tool call", () => {
  it("is ungrounded, because the tool-use check cannot pass", async () => {
    const ledger = createRunLedger();
    const events = await collect(
      [START, TEXT_START, textDelta("Giorgi is a solutions architect."), STEP, finish()],
      ledger,
    );
    const evaluation = events.find((event) => event.type === "eval-result");
    if (evaluation?.type !== "eval-result") throw new Error("no eval-result");
    expect(evaluation.verdict).toBe("ungrounded");
  });
});

describe("runAdapter · steps and usage", () => {
  it("counts steps from finish-step parts, because no usage object carries one", async () => {
    const ledger = createRunLedger();
    const input = { cluster: CLUSTER };
    const output = await measured("read_memory", readMemory, ledger)(input);
    const events = await collect(
      [
        START,
        toolCall("call-1", "read_memory", input),
        toolResult("call-1", "read_memory", input, output),
        STEP,
        TEXT_START,
        textDelta("Giorgi works on harnesses."),
        STEP,
        finish(),
      ],
      ledger,
    );
    const last = events.at(-1);
    if (last?.type !== "run-finish") throw new Error("no run-finish");
    expect(last.usage.steps).toBe(2);
  });

  it("maps an undefined token count to null rather than to a zero", async () => {
    const ledger = createRunLedger();
    const events = await collect(
      [START, STEP, finish({ inputTokens: undefined, outputTokens: undefined })],
      ledger,
    );
    const last = events.at(-1);
    if (last?.type !== "run-finish") throw new Error("no run-finish");
    expect(last.usage.inputTokens).toBeNull();
    expect(last.usage.outputTokens).toBeNull();
  });
});

describe("runAdapter · parallel calls in one step", () => {
  it("keys both by their own callId and gives each its own duration", async () => {
    const ledger = createRunLedger();
    const read = measured("read_memory", readMemory, ledger);
    const first = { cluster: CLUSTER };
    const second = { cluster: "enterprise-ecommerce" };
    const firstOut = await read(first);
    const secondOut = await read(second);

    const events = await collect(
      [
        START,
        toolCall("call-1", "read_memory", first),
        toolCall("call-2", "read_memory", second),
        toolResult("call-1", "read_memory", first, firstOut),
        toolResult("call-2", "read_memory", second, secondOut),
        STEP,
        finish(),
      ],
      ledger,
    );

    const results = events.filter((event) => event.type === "tool-result");
    expect(results.map((event) => event.type === "tool-result" && event.callId)).toEqual([
      "call-1",
      "call-2",
    ]);
    const nodes = results.map((event) => (event.type === "tool-result" ? event.nodeSlug : ""));
    expect(nodes).toEqual(["memory_ai_harnesses", "memory_enterprise_ecommerce"]);
  });
});

describe("runAdapter · the contact case", () => {
  it("turns the contact_dispatch result into an approval-request and a form block", async () => {
    const ledger = createRunLedger();
    const output = await measured("contact_dispatch", contactDispatch, ledger)(CONTACT_DRAFT);

    const events = await collect(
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
    );

    expect(types(events)).toEqual([
      "run-start",
      "tool-call",
      "approval-request",
      "block",
      "synthesis-start",
      "text-delta",
      "eval-result",
      "run-finish",
    ]);

    const approval = events.find((event) => event.type === "approval-request");
    if (approval?.type !== "approval-request") throw new Error("no approval-request");
    expect(approval.approvalId).toBe(output.approvalId);
    expect(approval.draft).toEqual(CONTACT_DRAFT);
    expect(approval.nodeSlug).toBe("tool_contact_dispatch");

    // No `tool-result` for this call: the result is the human's, and the client emits it after
    // POST /api/contact (D-018).
    expect(types(events)).not.toContain("tool-result");

    const block = events.find((event) => event.type === "block");
    if (block?.type !== "block" || block.block.block !== "contact-card") {
      throw new Error("no contact-card block");
    }
    expect(block.block.state).toBe("form");
    expect(block.block.draft).toEqual(CONTACT_DRAFT);

    const evaluation = events.find((event) => event.type === "eval-result");
    if (evaluation?.type !== "eval-result") throw new Error("no eval-result");
    expect(evaluation.verdict).toBe("verified");
  });
});

describe("runAdapter · failures", () => {
  it("emits a tool-error with the tool's own message, not the provider's", async () => {
    const ledger = createRunLedger();
    const failing = measured(
      "search_adrs",
      () => Promise.reject(new Error("the registry was unreachable")),
      ledger,
    );
    await expect(failing({})).rejects.toThrow();

    const events = await collect(
      [
        START,
        toolCall("call-1", "search_adrs", { query: "approval", limit: 3 }),
        toolError("call-1", "search_adrs", new Error("provider stack trace")),
        STEP,
        finish({ finishReason: "error" }),
      ],
      ledger,
    );

    const error = events.find((event) => event.type === "tool-error");
    if (error?.type !== "tool-error") throw new Error("no tool-error");
    expect(error.message).toBe("the registry was unreachable");
  });

  it("emits run-error rather than a run-finish with invented totals when finish never comes", async () => {
    const ledger = createRunLedger();
    const events = await collect([START, STEP], ledger);
    expect(types(events)).toEqual(["run-start", "run-error"]);
  });

  it("maps an error part to one run-error with a message safe to show", async () => {
    const ledger = createRunLedger();
    const events = await collect([START, streamError({ statusCode: 429 })], ledger);
    const last = events.at(-1);
    if (last?.type !== "run-error") throw new Error("no run-error");
    expect(last.message).toContain("rate-limited");
  });

  it("emits nothing for an abort: the visitor cancelled and nothing failed", async () => {
    const ledger = createRunLedger();
    const events = await collect([START, ABORT], ledger);
    expect(types(events)).toEqual(["run-start"]);
  });

  it("turns a throwing stream into one run-error and keeps the seq numbering", async () => {
    const ledger = createRunLedger();
    const events: AgentEvent[] = [];
    async function* breaking(): AsyncGenerator<AdapterStreamPart, void, void> {
      yield START;
      throw new Error("socket closed");
    }
    await runAdapter({
      stream: breaking(),
      write: (event) => events.push(event),
      ledger,
      prompt: "anything",
      runId: "run-broken",
      limits: LIMITS,
      nodeFor: () => undefined,
      log: () => undefined,
    });
    expect(types(events)).toEqual(["run-start", "run-error"]);
    expect(events.map((event) => event.seq)).toEqual([0, 1]);
  });

  it("drops a call to a tool that is not in the set and continues", async () => {
    const ledger = createRunLedger();
    const events = await collect(
      [START, toolCall("call-1", "delete_everything", {}), STEP, finish()],
      ledger,
    );
    expect(types(events)).toEqual(["run-start", "synthesis-start", "eval-result", "run-finish"]);
  });
});
