import { describe, expect, it } from "vitest";
import { type Approval, approve, deny, validateDraft } from "../../src/lib/contact/approval";
import { reduceAll } from "../../src/lib/graph/reducer";
import { initialState } from "../../src/lib/graph/state";
import { type AgentEvent, AgentEventSchema } from "../../src/lib/schema";
import config from "../../agent.config";
import { AgentConfigSchema } from "../../src/lib/schema";

// R-4's approval module: the one place the contact decision is made, which both the stage's card
// and the graph's contact node call. The assertions are about the events it emits, because those
// are the whole of its effect — the graph, the card and the phase all follow from them.

const VALID = {
  name: "Ada Reviewer",
  email: "ada@example.com",
  message: "We are hiring a principal architect for our commerce platform.",
};

const TARGET = {
  callId: "call_contact_1",
  approvalId: "approval-1",
  nodeSlug: "tool_contact_dispatch",
  blockId: "block-contact-1",
};

function recorder(): { events: AgentEvent[]; approval: Approval } {
  const events: AgentEvent[] = [];
  let clock = 1000;
  return {
    events,
    approval: {
      apply: (event) => events.push(event),
      target: TARGET,
      now: () => {
        clock += 20;
        return clock;
      },
      baseSeq: 5,
      baseAtMs: 460,
    },
  };
}

describe("validateDraft", () => {
  it("accepts a complete draft and reports the fields that are wrong", () => {
    expect(validateDraft(VALID).ok).toBe(true);

    const short = validateDraft({ ...VALID, message: "too short" });
    expect(short.ok).toBe(false);
    if (!short.ok) {
      expect(short.errors.message).toBeDefined();
      expect(short.errors.name).toBeUndefined();
    }

    const bad = validateDraft({ ...VALID, email: "ada" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.email).toBeDefined();

    const empty = validateDraft({ name: "", email: "", message: "" });
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.errors.name).toBeDefined();
      expect(empty.errors.email).toBeDefined();
      expect(empty.errors.message).toBeDefined();
    }
  });

  it("leaves an absent context out rather than sending an empty one", () => {
    const result = validateDraft(VALID);
    expect(result.ok).toBe(true);
    if (result.ok) expect("context" in result.draft).toBe(false);
  });
});

describe("approve", () => {
  it("emits approval-response, then the mock result and a sent card", async () => {
    const { events, approval } = recorder();
    const outcome = await approve(approval, VALID);

    expect(outcome).toBe("sent");
    expect(events.map((event) => event.type)).toEqual([
      "approval-response",
      "block",
      "tool-result",
      "block",
    ]);

    const [response, awaiting, result, sent] = events;
    if (
      response?.type !== "approval-response" ||
      awaiting?.type !== "block" ||
      result?.type !== "tool-result" ||
      sent?.type !== "block"
    ) {
      throw new Error("unexpected event shapes");
    }
    expect(response.approved).toBe(true);
    expect(response.callId).toBe(TARGET.callId);
    expect(awaiting.block).toMatchObject({ block: "contact-card", state: "awaiting-approval" });
    expect(result.nodeSlug).toBe(TARGET.nodeSlug);
    expect(sent.block).toMatchObject({ block: "contact-card", state: "sent" });
    // The mock says so in the words the card shows, so nothing claims a send that did not happen.
    if (sent.block.block === "contact-card") {
      expect(sent.block.message).toContain("Mock");
      expect(sent.block.message).toContain("nothing was sent");
    }
  });

  it("measures the duration it reports rather than inventing one", async () => {
    const { events, approval } = recorder();
    await approve(approval, VALID);
    const result = events.find((event) => event.type === "tool-result");
    if (result?.type !== "tool-result") throw new Error("no tool-result");
    // The fake clock advances 20 per read, so the measured request is a multiple of it and never
    // a number this module chose.
    expect(result.durationMs).toBeGreaterThan(0);
    expect(result.durationMs % 20).toBe(0);
  });

  it("continues the run's own numbering and offsets", async () => {
    const { events, approval } = recorder();
    await approve(approval, VALID);
    expect(events.map((event) => event.seq)).toEqual([6, 7, 8, 9]);
    for (const event of events) expect(event.atMs).toBeGreaterThanOrEqual(460);
  });

  it("does nothing at all when the form does not validate", async () => {
    const { events, approval } = recorder();
    expect(await approve(approval, { ...VALID, email: "ada" })).toBe("ignored");
    expect(events).toEqual([]);
  });

  it("emits events that are themselves valid AgentEvents", async () => {
    const { events, approval } = recorder();
    await approve(approval, VALID);
    for (const event of events) {
      expect(AgentEventSchema.safeParse(event).success, event.type).toBe(true);
    }
  });
});

describe("deny", () => {
  it("makes no request, and returns the card to its form with the text kept", () => {
    const { events, approval } = recorder();
    expect(deny(approval, VALID)).toBe("denied");

    expect(events.map((event) => event.type)).toEqual(["approval-response", "block"]);
    const [response, form] = events;
    if (response?.type !== "approval-response" || form?.type !== "block") {
      throw new Error("unexpected event shapes");
    }
    expect(response.approved).toBe(false);
    expect(form.block).toMatchObject({ block: "contact-card", state: "form" });
    if (form.block.block === "contact-card") {
      expect(form.block.draft).toMatchObject({ name: VALID.name, message: VALID.message });
    }
  });

  it("keeps a half-written draft on the card rather than losing it", () => {
    const { events, approval } = recorder();
    deny(approval, { ...VALID, email: "ada" });
    const [, form] = events;
    if (form?.type !== "block" || form.block.block !== "contact-card") {
      throw new Error("no contact card");
    }
    // The block's `draft` is a validated `ContactDraft`, so an invalid one cannot ride in it; the
    // card keeps its own fields, which is what the browser test checks.
    expect(form.block.draft).toBeNull();
    expect(form.block.state).toBe("form");
  });
});

describe("the events through the reducer", () => {
  const parsed = AgentConfigSchema.parse(config);

  function contactRun(): AgentEvent[] {
    return [
      {
        type: "run-start",
        seq: 0,
        atMs: 0,
        runId: "r1",
        mode: "replay",
        prompt: "contact",
        queryId: "contact-giorgi",
      },
      {
        type: "tool-call",
        seq: 1,
        atMs: 10,
        callId: TARGET.callId,
        nodeSlug: TARGET.nodeSlug,
        tool: "contact_dispatch",
        input: {},
      },
      {
        type: "approval-request",
        seq: 2,
        atMs: 20,
        callId: TARGET.callId,
        nodeSlug: TARGET.nodeSlug,
        approvalId: TARGET.approvalId,
      },
      {
        type: "block",
        seq: 3,
        atMs: 30,
        block: {
          block: "contact-card",
          id: TARGET.blockId,
          sourceIds: [],
          sample: false,
          state: "form",
          draft: null,
          message: null,
        },
      },
      {
        type: "eval-result",
        seq: 4,
        atMs: 40,
        verdict: "verified",
        checks: [
          { name: "schema", pass: true, detail: "d" },
          { name: "grounding", pass: true, detail: "d" },
          { name: "tool-use", pass: true, detail: "d" },
          { name: "completion", pass: true, detail: "d" },
        ],
      },
      {
        type: "run-finish",
        seq: 5,
        atMs: 460,
        totalMs: 460,
        usage: { inputTokens: 0, outputTokens: 0, steps: 1, finishReason: "stop" },
      },
    ];
  }

  it("an approval ends the run VERIFIED with the node done", async () => {
    const { events, approval } = recorder();
    await approve(approval, VALID);
    const state = reduceAll(initialState(parsed), [...contactRun(), ...events]);
    expect(state.phase).toBe("VERIFIED");
    expect(state.calls[TARGET.callId]?.state).toBe("done");
    expect(state.dropped).toBe(0);
  });

  it("a denial ends the run neutral, with the node denied and the verdict untouched", () => {
    const { events, approval } = recorder();
    deny(approval, VALID);
    const state = reduceAll(initialState(parsed), [...contactRun(), ...events]);
    // Ruling P3 (revised): neutral, not VERIFIED and not FAILED.
    expect(state.phase).toBe("IDLE");
    expect(state.verdict).toBe("verified");
    expect(state.calls[TARGET.callId]?.state).toBe("denied");
    expect(state.dropped).toBe(0);
  });
});
