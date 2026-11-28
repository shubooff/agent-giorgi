import { describe, expect, it } from "vitest";
import agentConfig from "@/../agent.config";
import { reduce, reduceAll } from "@/lib/graph/reducer";
import { callList, initialState, type RunState, runAttr } from "@/lib/graph/state";
import type { AgentEvent } from "@/lib/schema";
import {
  AGENT,
  approvalRequest,
  approvalResponse,
  block,
  contactBlock,
  CONTACT_EDGE,
  CONTACT_NODE,
  DRAFT,
  evalResult,
  EVAL,
  FAILING_CHECKS,
  MEMORY,
  MEMORY_EDGE,
  runError,
  runFinish,
  runStart,
  sequence,
  synthesisStart,
  textDelta,
  TOOL,
  TOOL_EDGE,
  toolCall,
  toolError,
  toolResult,
  ZERO_USAGE,
} from "./helpers/events";

const fresh = (): RunState => initialState(agentConfig);

function play(events: readonly AgentEvent[]): RunState {
  return reduceAll(fresh(), events);
}

// The run every graph case starts from: a memory read and a tool call, both answered.
const openRun = () =>
  sequence([
    runStart(),
    toolCall("c1", MEMORY, "read_memory", { cluster: "ai-harnesses" }),
    toolResult("c1", MEMORY, { itemCount: 3, durationMs: 18, sourceIds: ["ai-harnesses"] }),
  ]);

describe("initialState", () => {
  it("puts every config node at idle and every edge at zero", () => {
    const state = fresh();
    expect(state.phase).toBe("IDLE");
    expect(Object.keys(state.nodes)).toHaveLength(agentConfig.graph.nodes.length);
    expect(Object.values(state.nodes).every((node) => node.status === "idle")).toBe(true);
    expect(Object.keys(state.edges)).toHaveLength(agentConfig.graph.edges.length);
    expect(Object.values(state.edges)).toEqual(
      agentConfig.graph.edges.map(() => ({ outbound: 0, inbound: 0 })),
    );
    expect(state.calls).toEqual({});
    expect(state.items).toEqual({});
    expect(state.output).toEqual({ status: "idle", blocks: 0 });
    expect(state.focus).toEqual({ kind: "idle", ids: [], at: 0 });
    expect(state.dropped).toBe(0);
  });

  it("starts every evaluator check idle", () => {
    const { checks } = fresh();
    expect(checks.schema).toEqual({ status: "idle", detail: null });
    expect(checks.grounding.status).toBe("idle");
    expect(checks["tool-use"].status).toBe("idle");
    expect(checks.completion.status).toBe("idle");
  });
});

describe("run-start", () => {
  it("a new runId plans, records the run and frames the agent", () => {
    const state = play(sequence([runStart({ runId: "run-a", mode: "live", prompt: "Why?" })]));
    expect(state.phase).toBe("PLANNING");
    expect(state.source).toBe("live");
    expect(state.runId).toBe("run-a");
    expect(state.queryId).toBe("agent-harness");
    expect(state.prompt).toBe("Why?");
    expect(state.events).toHaveLength(1);
    expect(state.focus).toEqual({ kind: "run-start", ids: [AGENT], at: 1 });
  });

  it("the same runId again is ignored by reference and not counted", () => {
    const [first] = sequence([runStart({ runId: "run-a" })]);
    const started = reduce(fresh(), first as AgentEvent);
    const again = reduce(started, first as AgentEvent);
    expect(again).toBe(started);
    expect(again.dropped).toBe(0);
  });

  it("a new runId mid-run is a restart that leaves nothing behind", () => {
    const mid = play(openRun());
    expect(mid.nodes[MEMORY]?.status).toBe("done");

    const restarted = reduce(mid, sequence([runStart({ runId: "run-2" })])[0] as AgentEvent);
    expect(restarted.runId).toBe("run-2");
    expect(restarted.phase).toBe("PLANNING");
    expect(restarted.nodes[MEMORY]?.status).toBe("idle");
    expect(restarted.edges[MEMORY_EDGE]).toEqual({ outbound: 0, inbound: 0 });
    expect(restarted.calls).toEqual({});
    expect(restarted.items).toEqual({});
    expect(restarted.events).toHaveLength(1);
    expect(restarted.dropped).toBe(0);
  });

  it("restarts after a finished run too", () => {
    const finished = play([...openRun(), ...sequence([runFinish()]).map(bump(3))]);
    expect(finished.finished).toBe(true);
    const restarted = reduce(finished, sequence([runStart({ runId: "run-3" })])[0] as AgentEvent);
    expect(restarted.finished).toBe(false);
    expect(restarted.phase).toBe("PLANNING");
    expect(restarted.usage).toBeNull();
    expect(restarted.totalMs).toBeNull();
  });
});

// The sequence helper numbers from zero; a tail appended to a run needs its seq pushed past it.
function bump(by: number): (event: AgentEvent) => AgentEvent {
  return (event) => ({ ...event, seq: event.seq + by });
}

describe("tool-call", () => {
  it("routes, opens the call, lights the node and sends one packet", () => {
    const state = play(sequence([runStart(), toolCall("c1", TOOL, "search_adrs")]));
    expect(state.phase).toBe("ROUTING");
    expect(state.calls.c1).toMatchObject({
      nodeSlug: TOOL,
      tool: "search_adrs",
      state: "open",
      approvalId: null,
      startMs: 100,
      durationMs: null,
    });
    expect(state.nodes[TOOL]?.status).toBe("active");
    expect(state.nodes[TOOL]?.telemetry).toBe("search_adrs · query: harness");
    expect(state.edges[TOOL_EDGE]).toEqual({ outbound: 1, inbound: 0 });
    expect(state.focus).toEqual({ kind: "tool-call", ids: [AGENT, TOOL], at: 2 });
    expect(state.dropped).toBe(0);
  });

  it("an unknown node is dropped and changes nothing else", () => {
    const started = play(sequence([runStart()]));
    const call = sequence([runStart(), toolCall("c9", "tool_nope", "nope")])[1] as AgentEvent;
    const state = reduce(started, call);
    expect(state.dropped).toBe(1);
    expect(state.phase).toBe("PLANNING");
    expect(state.calls).toEqual({});
    expect(state.events).toHaveLength(1);
  });

  it("a duplicate callId is dropped", () => {
    const events = sequence([runStart(), toolCall("c1", TOOL, "search_adrs")]);
    const once = play(events);
    const twice = reduce(once, events[1] as AgentEvent);
    expect(twice.dropped).toBe(1);
    expect(twice.edges[TOOL_EDGE]).toEqual({ outbound: 1, inbound: 0 });
  });

  it("a call while idle is dropped", () => {
    const state = reduce(
      fresh(),
      sequence([runStart(), toolCall("c1", TOOL, "search_adrs")])[1] as AgentEvent,
    );
    expect(state.dropped).toBe(1);
    expect(state.phase).toBe("IDLE");
  });

  it("a call after the run finished is ignored without being counted", () => {
    const finished = play([...sequence([runStart(), evalResult(), runFinish()])]);
    const late = reduce(
      finished,
      sequence([runStart(), toolCall("c7", TOOL, "search_adrs")])[1] as AgentEvent,
    );
    expect(late).toBe(finished);
    expect(late.dropped).toBe(0);
  });
});

describe("tool-result", () => {
  it("closes the call, sends the return packet and lights the ids it returned", () => {
    const state = play(openRun());
    expect(state.calls.c1?.state).toBe("done");
    expect(state.calls.c1?.durationMs).toBe(18);
    expect(state.nodes[MEMORY]?.status).toBe("done");
    expect(state.nodes[MEMORY]?.telemetry).toBe("3 items · 18ms");
    expect(state.edges[MEMORY_EDGE]).toEqual({ outbound: 1, inbound: 1 });
    expect(state.items).toEqual({ "ai-harnesses": true });
    expect(state.focus).toEqual({
      kind: "tool-result",
      ids: [AGENT, MEMORY, "ai-harnesses"],
      at: 3,
    });
  });

  it("a tool node's telemetry is its summary, a memory node's its item count", () => {
    const state = play(
      sequence([
        runStart(),
        toolCall("c1", TOOL, "search_adrs"),
        toolResult("c1", TOOL, { summary: "2 matches", durationMs: 44 }),
      ]),
    );
    expect(state.nodes[TOOL]?.telemetry).toBe("2 matches · 44ms");
  });

  it("a repeated result is idempotent: same reference, no second packet, nothing counted", () => {
    const events = openRun();
    const once = play(events);
    const twice = reduce(once, events[2] as AgentEvent);
    expect(twice).toBe(once);
    expect(twice.edges[MEMORY_EDGE]?.inbound).toBe(1);
    expect(twice.dropped).toBe(0);
  });

  it("an unknown callId is dropped and nothing else changes", () => {
    const state = play([...openRun(), ...sequence([toolResult("nope", TOOL)]).map(bump(3))]);
    expect(state.dropped).toBe(1);
    expect(state.edges[TOOL_EDGE]).toEqual({ outbound: 0, inbound: 0 });
    expect(state.events).toHaveLength(3);
  });

  it("two calls to one node both land, with the first result arriving after the second call", () => {
    const state = play(
      sequence([
        runStart(),
        toolCall("c1", TOOL, "search_adrs", { query: "caching" }),
        toolCall("c2", TOOL, "search_adrs", { query: "orders" }),
        toolResult("c1", TOOL, { summary: "1 match", sourceIds: ["adr-001"] }),
        toolResult("c2", TOOL, { summary: "2 matches", sourceIds: ["adr-002"] }),
      ]),
    );
    expect(state.calls.c1?.state).toBe("done");
    expect(state.calls.c2?.state).toBe("done");
    expect(state.nodes[TOOL]?.status).toBe("done");
    expect(state.edges[TOOL_EDGE]).toEqual({ outbound: 2, inbound: 2 });
    expect(state.items).toEqual({ "adr-001": true, "adr-002": true });
    expect(state.dropped).toBe(0);
  });

  it("the node reads active while one of its two calls is still open", () => {
    const state = play(
      sequence([
        runStart(),
        toolCall("c1", TOOL, "search_adrs"),
        toolCall("c2", TOOL, "search_adrs"),
        toolResult("c1", TOOL),
      ]),
    );
    expect(state.nodes[TOOL]?.status).toBe("active");
  });
});

describe("tool-error", () => {
  it("marks the call and the node, keeps the run going and shows the message", () => {
    const state = play(
      sequence([
        runStart(),
        toolCall("c1", TOOL, "search_adrs"),
        toolError("c1", TOOL, "upstream 502"),
        synthesisStart(),
      ]),
    );
    expect(state.calls.c1?.state).toBe("error");
    expect(state.nodes[TOOL]?.status).toBe("error");
    expect(state.nodes[TOOL]?.telemetry).toBe("upstream 502");
    expect(state.phase).toBe("SYNTHESIZING");
    expect(state.dropped).toBe(0);
  });

  it("error wins over a later successful call on the same node", () => {
    const state = play(
      sequence([
        runStart(),
        toolCall("c1", TOOL, "search_adrs"),
        toolError("c1", TOOL),
        toolCall("c2", TOOL, "search_adrs"),
        toolResult("c2", TOOL),
      ]),
    );
    expect(state.nodes[TOOL]?.status).toBe("error");
  });

  it("a repeated error is ignored by reference; an unknown callId is dropped", () => {
    const events = sequence([
      runStart(),
      toolCall("c1", TOOL, "search_adrs"),
      toolError("c1", TOOL),
    ]);
    const once = play(events);
    expect(reduce(once, events[2] as AgentEvent)).toBe(once);
    expect(
      reduce(once, sequence([toolError("nope", TOOL)]).map(bump(3))[0] as AgentEvent).dropped,
    ).toBe(1);
  });
});

describe("synthesis-start", () => {
  it("moves from planning or routing to synthesizing", () => {
    expect(play(sequence([runStart(), synthesisStart()])).phase).toBe("SYNTHESIZING");
    const routed = play(
      sequence([runStart(), toolCall("c1", TOOL, "search_adrs"), synthesisStart()]),
    );
    expect(routed.phase).toBe("SYNTHESIZING");
    expect(routed.focus.kind).toBe("synthesis-start");
  });

  it("a second one is ignored by reference, because a two-step run is normal", () => {
    const events = sequence([runStart(), synthesisStart()]);
    const once = play(events);
    const twice = reduce(once, events[1] as AgentEvent);
    expect(twice).toBe(once);
    expect(twice.dropped).toBe(0);
  });

  it("while idle it is dropped", () => {
    expect(reduce(fresh(), sequence([synthesisStart()])[0] as AgentEvent).dropped).toBe(1);
  });
});

describe("text-delta and block", () => {
  it("text-delta changes nothing, by reference", () => {
    const state = play(openRun());
    const after = reduce(state, sequence([textDelta()]).map(bump(3))[0] as AgentEvent);
    expect(after).toBe(state);
    expect(after.dropped).toBe(0);
  });

  it("the first block makes the output active and frames it", () => {
    const state = play([...openRun(), ...sequence([block()]).map(bump(3))]);
    expect(state.output).toEqual({ status: "active", blocks: 1 });
    expect(state.focus).toEqual({ kind: "block", ids: [AGENT, "output"], at: 4 });
    expect(state.phase).toBe("ROUTING");
    expect(state.nodes[MEMORY]?.status).toBe("done");
  });

  it("further blocks count up without changing the status", () => {
    const state = play([...openRun(), ...sequence([block(), block()]).map(bump(3))]);
    expect(state.output).toEqual({ status: "active", blocks: 2 });
  });

  it("a block while idle is dropped", () => {
    expect(reduce(fresh(), sequence([block()])[0] as AgentEvent).dropped).toBe(1);
  });
});

describe("eval-result", () => {
  it("sets the verdict on the evaluator, every check row, and frames the rows", () => {
    const state = play([...openRun(), ...sequence([evalResult()]).map(bump(3))]);
    expect(state.nodes[EVAL]?.status).toBe("verified");
    expect(state.verdict).toBe("verified");
    expect(state.evalChecks).toHaveLength(4);
    expect(state.checks.grounding).toEqual({
      status: "pass",
      detail: "every id cited was returned",
    });
    expect(state.nodes[EVAL]?.telemetry).toBe("SCHEMA ✓ · GROUNDING ✓ · TOOL USE ✓ · COMPLETION ✓");
    expect(state.focus.ids).toEqual(["schema", "grounding", "tool-use", "completion", EVAL, AGENT]);
  });

  it("a failing check marks its row and names itself in the evaluator's line", () => {
    const state = play([
      ...openRun(),
      ...sequence([evalResult("failed", FAILING_CHECKS)]).map(bump(3)),
    ]);
    expect(state.nodes[EVAL]?.status).toBe("failed");
    expect(state.checks.grounding).toEqual({
      status: "fail",
      detail: "cited adr-999, which no tool returned",
    });
    expect(state.checks.schema.status).toBe("pass");
    expect(state.nodes[EVAL]?.telemetry).toContain("cited adr-999, which no tool returned");
  });

  it("an ungrounded verdict says so in the line", () => {
    const state = play([
      ...openRun(),
      ...sequence([evalResult("ungrounded", FAILING_CHECKS)]).map(bump(3)),
    ]);
    expect(state.nodes[EVAL]?.status).toBe("ungrounded");
    expect(state.nodes[EVAL]?.telemetry).toContain("UNGROUNDED");
  });

  it("while idle it is dropped", () => {
    expect(reduce(fresh(), sequence([evalResult()])[0] as AgentEvent).dropped).toBe(1);
  });
});

describe("run-finish", () => {
  it("verifies a verified run, closes open calls and keeps the overview", () => {
    const state = play(
      sequence([
        runStart(),
        toolCall("c1", TOOL, "search_adrs"),
        block(),
        evalResult(),
        runFinish(),
      ]),
    );
    expect(state.phase).toBe("VERIFIED");
    expect(runAttr(state.phase)).toBe("finished");
    expect(state.calls.c1?.state).toBe("done");
    expect(state.nodes[TOOL]?.status).toBe("done");
    expect(state.nodes[EVAL]?.status).toBe("verified");
    expect(state.usage?.steps).toBe(2);
    expect(state.totalMs).toBe(1800);
    expect(state.output).toEqual({ status: "done", blocks: 1 });
    expect(state.focus).toEqual({ kind: "run-finish", ids: [], at: 5 });
    expect(state.finished).toBe(true);
  });

  it("fails a run whose verdict is not verified", () => {
    const state = play(sequence([runStart(), evalResult("failed", FAILING_CHECKS), runFinish()]));
    expect(state.phase).toBe("FAILED");
  });

  it("fails a run that had no verdict at all", () => {
    expect(play(sequence([runStart(), runFinish()])).phase).toBe("FAILED");
  });

  it("leaves the output idle when the run produced no block", () => {
    const state = play(sequence([runStart(), evalResult(), runFinish()]));
    expect(state.output).toEqual({ status: "idle", blocks: 0 });
  });

  it("awaits approval when a call is still awaiting one", () => {
    const state = play(contactSequence());
    expect(state.phase).toBe("AWAITING_APPROVAL");
    expect(runAttr(state.phase)).toBe("awaiting-approval");
    expect(state.nodes[CONTACT_NODE]?.status).toBe("awaiting-approval");
  });

  it("while idle it is dropped", () => {
    expect(reduce(fresh(), sequence([runFinish()])[0] as AgentEvent).dropped).toBe(1);
  });
});

describe("run-error", () => {
  it("errors the run and every call that had not come back", () => {
    const state = play(
      sequence([
        runStart(),
        toolCall("c1", TOOL, "search_adrs"),
        toolCall("c2", MEMORY, "read_memory"),
        toolResult("c2", MEMORY),
        runError("the model stream ended early"),
      ]),
    );
    expect(state.phase).toBe("ERROR");
    expect(runAttr(state.phase)).toBe("finished");
    expect(state.errorMessage).toBe("the model stream ended early");
    expect(state.calls.c1?.state).toBe("error");
    expect(state.nodes[TOOL]?.status).toBe("error");
    expect(state.calls.c2?.state).toBe("done");
    expect(state.nodes[MEMORY]?.status).toBe("done");
    expect(state.finished).toBe(true);
  });

  it("errors an approval that is still open mid-run", () => {
    const state = play(
      sequence([
        runStart(),
        toolCall("cc", CONTACT_NODE, "contact_dispatch"),
        approvalRequest("cc", "ap-1"),
        runError(),
      ]),
    );
    expect(state.phase).toBe("ERROR");
    expect(state.calls.cc?.state).toBe("error");
    expect(state.nodes[CONTACT_NODE]?.status).toBe("error");
  });

  it("while idle it still errors, because a loader failure has no run to belong to", () => {
    const state = reduce(fresh(), sequence([runError("fixture not found")])[0] as AgentEvent);
    expect(state.phase).toBe("ERROR");
    expect(state.errorMessage).toBe("fixture not found");
    expect(state.dropped).toBe(0);
  });
});

// The scripted contact sequence of spec 03 section 5, up to run-finish.
function contactSequence(): readonly AgentEvent[] {
  return sequence([
    runStart({ runId: "run-contact", queryId: "contact-giorgi" }),
    toolCall("cc", CONTACT_NODE, "contact_dispatch", { context: "Contact Giorgi" }),
    approvalRequest("cc", "ap-1"),
    contactBlock("form"),
    evalResult(),
    runFinish(ZERO_USAGE, 0),
  ]);
}

describe("the contact run", () => {
  it("raises the approval, keeps the panel's node awaiting and carries no draft on replay", () => {
    const state = play(contactSequence());
    expect(state.calls.cc).toMatchObject({
      state: "awaiting-approval",
      approvalId: "ap-1",
      draft: null,
    });
    expect(state.nodes[CONTACT_NODE]?.telemetry).toBe("AWAITING APPROVAL");
    expect(state.edges[CONTACT_EDGE]).toEqual({ outbound: 1, inbound: 0 });
    expect(state.usage).toEqual(ZERO_USAGE);
  });

  it("carries the model's draft on the live path", () => {
    const state = play(
      sequence([
        runStart({ mode: "live" }),
        toolCall("cc", CONTACT_NODE, "contact_dispatch"),
        approvalRequest("cc", "ap-1", DRAFT),
      ]),
    );
    expect(state.calls.cc?.draft).toEqual(DRAFT);
  });

  it("approve then a sent result verifies the run", () => {
    const after = play([
      ...contactSequence(),
      ...sequence([
        approvalResponse("cc", "ap-1", true),
        toolResult("cc", CONTACT_NODE, { summary: "sent", durationMs: 310, itemCount: 1 }),
        contactBlock("sent", null, "Sent. Giorgi replies by email."),
      ]).map(bump(6)),
    ]);
    expect(after.phase).toBe("VERIFIED");
    expect(after.calls.cc?.state).toBe("done");
    expect(after.nodes[CONTACT_NODE]?.status).toBe("done");
    expect(after.nodes[CONTACT_NODE]?.telemetry).toBe("sent · 310ms");
    expect(after.output.blocks).toBe(2);
    expect(after.dropped).toBe(0);
  });

  it("the node reads active while the send is in flight", () => {
    const sending = play([
      ...contactSequence(),
      ...sequence([approvalResponse("cc", "ap-1", true)]).map(bump(6)),
    ]);
    expect(sending.nodes[CONTACT_NODE]?.status).toBe("active");
    expect(sending.nodes[CONTACT_NODE]?.telemetry).toBe("SENDING…");
    expect(sending.phase).toBe("AWAITING_APPROVAL");
  });

  it("approve then a failed send fails the run", () => {
    const after = play([
      ...contactSequence(),
      ...sequence([
        approvalResponse("cc", "ap-1", true),
        toolError("cc", CONTACT_NODE, "the mail provider refused the message"),
      ]).map(bump(6)),
    ]);
    expect(after.phase).toBe("FAILED");
    expect(after.nodes[CONTACT_NODE]?.status).toBe("error");
    expect(after.nodes[CONTACT_NODE]?.telemetry).toBe("the mail provider refused the message");
  });

  // Ruling P3, revised after the design QA: a denial ends the run **neutral**. Nothing was sent,
  // so `VERIFIED` would overclaim and `FAILED` would blame the visitor for a deliberate decision.
  // The evaluator's verdict is a fact about the answer and is untouched.
  it("deny ends the run neutral, with the node denied and nothing sent", () => {
    const after = play([
      ...contactSequence(),
      ...sequence([approvalResponse("cc", "ap-1", false), contactBlock("form", DRAFT)]).map(
        bump(6),
      ),
    ]);
    expect(after.phase).toBe("IDLE");
    expect(after.verdict).toBe("verified");
    expect(after.calls.cc?.state).toBe("denied");
    expect(after.nodes[CONTACT_NODE]?.status).toBe("denied");
    expect(after.nodes[CONTACT_NODE]?.telemetry).toBe("DENIED");
    expect(after.edges[CONTACT_EDGE]?.inbound).toBe(0);
    // The form the card returns to is a block after a finished run, not a stray one before a run:
    // the phase is `IDLE` again, and the block is still accepted.
    expect(after.dropped).toBe(0);
    expect(after.output.blocks).toBe(2);
  });

  it("a block before any run is still dropped", () => {
    const before = play(sequence([contactBlock("form", DRAFT)]));
    expect(before.dropped).toBe(1);
    expect(before.output.blocks).toBe(0);
  });

  it("a denied call is never reopened", () => {
    const denied = play([
      ...contactSequence(),
      ...sequence([approvalResponse("cc", "ap-1", false)]).map(bump(6)),
    ]);
    const late = reduce(
      denied,
      sequence([toolResult("cc", CONTACT_NODE, { summary: "sent" })]).map(bump(7))[0] as AgentEvent,
    );
    expect(late).toBe(denied);
    expect(late.calls.cc?.state).toBe("denied");
  });

  it("a second approve while the send is in flight is ignored, not counted", () => {
    const approved = play([
      ...contactSequence(),
      ...sequence([approvalResponse("cc", "ap-1", true)]).map(bump(6)),
    ]);
    const twice = reduce(
      approved,
      sequence([approvalResponse("cc", "ap-1", true)]).map(bump(7))[0] as AgentEvent,
    );
    expect(twice).toBe(approved);
    expect(twice.dropped).toBe(0);
  });

  it("an approval-response for a call that is not awaiting one is dropped mid-run", () => {
    const state = play([
      ...openRun(),
      ...sequence([approvalResponse("c1", "ap-x", true)]).map(bump(3)),
    ]);
    expect(state.dropped).toBe(1);
    expect(state.calls.c1?.state).toBe("done");
  });

  it("an approval-request for a call that is not open is dropped", () => {
    const state = play([...openRun(), ...sequence([approvalRequest("c1", "ap-x")]).map(bump(3))]);
    expect(state.dropped).toBe(1);
    expect(state.nodes[MEMORY]?.status).toBe("done");
  });

  it("nothing else is accepted once the contact run has finished", () => {
    const finished = play(contactSequence());
    for (const event of sequence([
      synthesisStart(),
      textDelta(),
      evalResult("failed", FAILING_CHECKS),
      runFinish(),
      runError(),
    ]).map(bump(6))) {
      expect(reduce(finished, event)).toBe(finished);
    }
    expect(finished.dropped).toBe(0);
  });
});

describe("the call waterfall", () => {
  it("lists every call of the run in the order it was made, with its outcome", () => {
    const state = play(
      sequence([
        runStart(),
        toolCall("c1", MEMORY, "read_memory"),
        toolCall("c2", TOOL, "search_adrs"),
        toolResult("c2", TOOL, { durationMs: 44 }),
        toolError("c1", MEMORY, "cluster missing"),
        runFinish(),
      ]),
    );
    expect(
      callList(state).map((call) => [call.callId, call.startMs, call.durationMs, call.state]),
    ).toEqual([
      ["c1", 100, null, "error"],
      ["c2", 200, 44, "done"],
    ]);
  });
});

describe("totality", () => {
  it("every event type is defined against every reachable phase", () => {
    const states: readonly RunState[] = [
      fresh(),
      play(sequence([runStart()])),
      play(openRun()),
      play(sequence([runStart(), synthesisStart()])),
      play(contactSequence()),
      play(sequence([runStart(), evalResult(), runFinish()])),
      play(sequence([runStart(), runError()])),
    ];
    const events = sequence([
      runStart({ runId: "probe" }),
      toolCall("p1", TOOL, "search_adrs"),
      toolResult("p1", TOOL),
      toolError("p1", TOOL),
      approvalRequest("p1", "ap-p"),
      approvalResponse("p1", "ap-p", true),
      synthesisStart(),
      textDelta(),
      block(),
      evalResult(),
      runFinish(),
      runError(),
    ]);

    for (const state of states) {
      for (const event of events) {
        const next = reduce(state, event);
        expect(next.phase).toBeDefined();
        expect(next.dropped).toBeGreaterThanOrEqual(state.dropped);
        expect(Object.keys(next.nodes)).toHaveLength(agentConfig.graph.nodes.length);
      }
    }
  });

  it("an untouched node keeps its own object, so one node can re-render alone", () => {
    const before = play(openRun());
    const after = reduce(
      before,
      sequence([toolCall("c2", TOOL, "search_adrs")]).map(bump(3))[0] as AgentEvent,
    );
    expect(after).not.toBe(before);
    expect(after.nodes[MEMORY]).toBe(before.nodes[MEMORY]);
    expect(after.nodes[TOOL]).not.toBe(before.nodes[TOOL]);
    expect(after.edges[MEMORY_EDGE]).toBe(before.edges[MEMORY_EDGE]);
    expect(after.checks.schema).toBe(before.checks.schema);
  });
});
