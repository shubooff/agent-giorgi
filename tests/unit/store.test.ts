import { describe, expect, it } from "vitest";
import agentConfig from "../../agent.config";
import { createGraphStore, stepList } from "@/lib/graph/store";
import type { AgentEvent } from "@/lib/schema";
import {
  approvalRequest,
  approvalResponse,
  block,
  CONTACT_NODE,
  DRAFT,
  evalResult,
  MEMORY,
  MEMORY_EDGE,
  runFinish,
  runStart,
  sequence,
  textDelta,
  TOOL,
  toolCall,
  toolResult,
} from "./helpers/events";

function store(): ReturnType<typeof createGraphStore> {
  return createGraphStore(agentConfig);
}

function applyAll(api: ReturnType<typeof createGraphStore>, events: readonly AgentEvent[]): void {
  for (const event of events) api.getState().apply(event);
}

describe("the graph store", () => {
  it("exposes one mutator and starts from the config's idle state", () => {
    const api = store();
    const state = api.getState();
    expect(Object.keys(state).toSorted()).toEqual(["apply", "run"]);
    expect(state.run.phase).toBe("IDLE");
  });

  it("applies events through the reducer", () => {
    const api = store();
    applyAll(
      api,
      sequence([
        runStart(),
        toolCall("c1", MEMORY, "read_memory"),
        toolResult("c1", MEMORY, { sourceIds: ["ai-harnesses"] }),
      ]),
    );
    const { run } = api.getState();
    expect(run.phase).toBe("ROUTING");
    expect(run.nodes[MEMORY]?.status).toBe("done");
    expect(run.items["ai-harnesses"]).toBe(true);
    expect(run.edges[MEMORY_EDGE]).toEqual({ outbound: 1, inbound: 1 });
  });

  it("an event that changes nothing notifies no subscriber", () => {
    const api = store();
    applyAll(api, sequence([runStart()]));
    let notified = 0;
    const unsubscribe = api.subscribe(() => {
      notified += 1;
    });
    api.getState().apply(sequence([textDelta()])[0] as AgentEvent);
    expect(notified).toBe(0);
    api
      .getState()
      .apply(sequence([runStart(), toolCall("c1", TOOL, "search_adrs")])[1] as AgentEvent);
    expect(notified).toBe(1);
    unsubscribe();
  });

  it("two stores do not share state", () => {
    const a = store();
    const b = store();
    applyAll(a, sequence([runStart({ runId: "run-a" })]));
    expect(a.getState().run.runId).toBe("run-a");
    expect(b.getState().run.runId).toBeNull();
  });

  it("the pending approval carries the call, the approval id and the draft", () => {
    const api = store();
    applyAll(
      api,
      sequence([
        runStart({ mode: "live" }),
        toolCall("cc", CONTACT_NODE, "contact_dispatch"),
        approvalRequest("cc", "ap-1", DRAFT),
      ]),
    );
    const { run } = api.getState();
    const pending = Object.values(run.calls).find((call) => call.state === "awaiting-approval");
    expect(pending).toMatchObject({ callId: "cc", approvalId: "ap-1", draft: DRAFT });

    api.getState().apply(
      sequence([approvalResponse("cc", "ap-1", true)]).map((event) => ({
        ...event,
        seq: event.seq + 3,
      }))[0] as AgentEvent,
    );
    expect(
      Object.values(api.getState().run.calls).some((call) => call.state === "awaiting-approval"),
    ).toBe(false);
  });

  it("the step list is one row per accepted event, in run order, from event fields", () => {
    const api = store();
    applyAll(
      api,
      sequence([
        runStart(),
        toolCall("c1", TOOL, "search_adrs"),
        toolResult("c1", TOOL, { summary: "2 matches" }),
        textDelta(),
        block(),
        evalResult(),
        runFinish(),
      ]),
    );
    const rows = stepList(api.getState().run);
    expect(rows.map((row) => row.type)).toEqual([
      "run-start",
      "tool-call",
      "tool-result",
      "block",
      "eval-result",
      "run-finish",
    ]);
    expect(rows[1]).toMatchObject({ nodeSlug: TOOL, detail: "search_adrs", atMs: 100 });
    expect(rows[2]).toMatchObject({ nodeSlug: TOOL, detail: "2 matches" });
    expect(rows[4]?.detail).toBe("verified");
  });
});
