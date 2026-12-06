import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type AgentEvent, AgentEventSchema, DrawerTabSchema } from "@/lib/schema";
import { reduce, reduceAll } from "@/lib/run/reducer";
import { runErrorEvent } from "@/lib/replay/load";
import { initialState, type RunState } from "@/lib/run/state";
import { firstCard } from "@/lib/run/wires";
import { drawerHeight, drawerOnRun, tabForKey } from "@/lib/ui/drawer";
import { createUiStore, initialUi } from "@/lib/ui/store";
import {
  contactApproved,
  contactDenied,
  contactRun,
  contactSendFailed,
  evalRun,
  fitRun,
  indexOf,
  mcpRun,
  refusedRun,
} from "./helpers/runs";
import { LiveFixtureSchema } from "./helpers/live-fixture";

// Spec 03 section 5.1: the tablist's keys, the open height, and the UI store that holds the drawer.

const TABS = DrawerTabSchema.options;

describe("the drawer's tabs", () => {
  it("move with Left and Right, wrapping, and jump with Home and End", () => {
    expect(tabForKey(TABS, "answer", "ArrowRight")).toBe("trace");
    expect(tabForKey(TABS, "colophon", "ArrowRight")).toBe("answer");
    expect(tabForKey(TABS, "answer", "ArrowLeft")).toBe("colophon");
    expect(tabForKey(TABS, "mcp", "ArrowLeft")).toBe("trace");
    expect(tabForKey(TABS, "mcp", "Home")).toBe("answer");
    expect(tabForKey(TABS, "trace", "End")).toBe("colophon");
  });

  it("select nothing on any other key", () => {
    for (const key of ["ArrowUp", "ArrowDown", "Enter", " ", "Tab", "a"]) {
      expect(tabForKey(TABS, "trace", key)).toBeNull();
    }
  });
});

describe("the open height", () => {
  it("fits the panel between 260 px and the cap", () => {
    // v18's numbers: the head, the panel with the body's padding, 2 px.
    expect(drawerHeight(52, 439, 844)).toBe(493);
    expect(drawerHeight(52, 100, 844)).toBe(260);
    expect(drawerHeight(52, 900, 844)).toBe(540);
  });

  it("never caps below 320 px", () => {
    expect(drawerHeight(52, 900, 300)).toBe(320);
  });
});

describe("the UI store", () => {
  it("starts closed on the Answer tab", () => {
    const store = createUiStore();
    expect(store.getState().drawerOpen).toBe(false);
    expect(store.getState().tab).toBe("answer");
  });

  it("sets the drawer and its tab in one write", () => {
    const store = createUiStore();
    const seen: Array<{ open: boolean; tab: string }> = [];
    store.subscribe((state) => seen.push({ open: state.drawerOpen, tab: state.tab }));
    store.getState().set({ drawerOpen: true, tab: "trace" });
    expect(seen).toEqual([{ open: true, tab: "trace" }]);
  });

  it("holds no run field", () => {
    expect(Object.keys(initialUi()).sort()).toEqual(
      [
        "announcement",
        "askText",
        "askUnknown",
        "bootRequest",
        "bootSeen",
        "contactCarry",
        "drawerOpen",
        "drawerRequest",
        "tab",
        "traceView",
      ].sort(),
    );
  });
});

// Every move the drawer makes over a whole run, event by event, as DrawerTabs applies them. Only the
// run's transitions move it: a card, the answer's text and the answer ticket never do (D-079).
function moves(events: readonly AgentEvent[]): string[] {
  const out: string[] = [];
  let state: RunState = initialState();
  for (const event of events) {
    if (event.type === "text-delta" || event.type === "block") continue;
    const next = reduce(state, event);
    const move = drawerOnRun(next, state);
    state = next;
    if (move !== null) out.push(`${event.type}: ${move.drawerOpen ? `open ${move.tab}` : "close"}`);
  }
  return out;
}

// #260: one real response of the live endpoint, whose cards arrive with its first step's tool
// results, long before the answer's text and the run's end.
const captured = LiveFixtureSchema.parse(
  JSON.parse(readFileSync(new URL("../fixtures/live/fit-stream.json", import.meta.url), "utf8")),
);

describe("the drawer over a run", () => {
  it("closes on run-start and opens on Answer at the finish, and at nothing between", () => {
    expect(moves(fitRun())).toEqual(["run-start: close", "run-finish: open answer"]);
  });

  it("stays closed over a live run whose cards land at its first step (#260, D-079)", () => {
    const events = captured.arrivals.map(({ line }) => AgentEventSchema.parse(JSON.parse(line)));
    const types = events.map((event) => event.type);
    // The shape that opened the drawer mid-run: a card before the model's second step.
    expect(types.indexOf("block")).toBeLessThan(types.lastIndexOf("step-start"));
    expect(moves(events)).toEqual(["run-start: close", "run-finish: open answer"]);
  });

  it("starts the answer ticket at a run's first card only", () => {
    expect(firstCard({ runId: "r", cards: ["a", "b"] }, { runId: "r", cards: ["a"] })).toBe(false);
    expect(firstCard({ runId: "r", cards: ["a"] }, { runId: "r", cards: [] })).toBe(true);
    expect(firstCard({ runId: "s", cards: ["a"] }, { runId: "r", cards: ["a"] })).toBe(true);
  });

  it("opens on the MCP tab at an MCP run's finish", () => {
    expect(moves(mcpRun()).at(-1)).toBe("run-finish: open mcp");
  });

  it("opens on Answer when the contact run finishes awaiting approval, and the decision moves nothing", () => {
    expect(moves(contactRun())).toEqual(["run-start: close", "run-finish: open answer"]);
    for (const run of [contactApproved(), contactSendFailed(), contactDenied()]) {
      expect(moves(run)).toEqual(["run-start: close", "run-finish: open answer"]);
    }
  });

  it("opens on Answer at a refused run's finish, where no card lands", () => {
    expect(moves(refusedRun())).toEqual(["run-start: close", "run-finish: open answer"]);
  });

  // Finding 3 of the review of batch b-26: a run that ended in its own run-error after its cards
  // had arrived left the drawer closed, since only the finish opened it. Every end of a run opens
  // it now, live as on replay; the Answer tab shows the error's message (spec 03 section 6).
  it("opens on Answer when a replayed run ends in its own run-error after its cards", () => {
    const events = fitRun();
    const cut = events.slice(0, indexOf(events, "block") + 1);
    const last = cut.at(-1);
    const error: AgentEvent = {
      type: "run-error",
      seq: cut.length,
      atMs: (last?.atMs ?? 0) + 200,
      message: "the model stopped answering",
    };
    expect(moves([...cut, error])).toEqual(["run-start: close", "run-error: open answer"]);
  });

  it("opens on Answer when a live run ends in its own run-error after its cards (#260's capture)", () => {
    const events = captured.arrivals.map(({ line }) => AgentEventSchema.parse(JSON.parse(line)));
    const cut = events.slice(0, events.findIndex((event) => event.type === "block") + 1);
    const last = cut.at(-1);
    const error: AgentEvent = {
      type: "run-error",
      seq: cut.length,
      atMs: (last?.atMs ?? 0) + 200,
      message: "the model stopped answering",
    };
    expect(moves([...cut, error])).toEqual(["run-start: close", "run-error: open answer"]);
  });

  // An evaluator's failed or ungrounded verdict still ends in run-finish, which opens the drawer:
  // this held before the finding's fix too, and is pinned here beside it.
  it("opens on Answer at the finish of a run the evaluator did not verify", () => {
    for (const check of ["grounding", "completion", "schema", "tool-use"] as const) {
      const run = evalRun(check);
      const verdict = run.find((event) => event.type === "eval-result");
      expect(verdict?.type === "eval-result" ? verdict.verdict : null, check).not.toBe("verified");
      expect(moves(run), check).toEqual(["run-start: close", "run-finish: open answer"]);
    }
  });

  it("opens on the MCP tab when an MCP run ends in its own run-error", () => {
    const events = mcpRun();
    const cut = events.slice(0, indexOf(events, "tool-call") + 1);
    const error: AgentEvent = {
      type: "run-error",
      seq: cut.length,
      atMs: (cut.at(-1)?.atMs ?? 0) + 10,
      message: "the call failed",
    };
    expect(moves([...cut, error])).toEqual(["run-start: close", "run-error: open mcp"]);
  });

  it("neither opens nor closes for a query that cannot be loaded, after a run or before (D-049)", () => {
    const finished = reduceAll(initialState(), fitRun());
    const failed = reduce(
      finished,
      runErrorEvent("trace 'projects' could not be loaded", "projects#9"),
    );
    expect(failed).toMatchObject({ status: "error", runId: "projects#9" });
    expect(drawerOnRun(failed, finished)).toBeNull();
    const idle = initialState();
    expect(drawerOnRun(reduce(idle, runErrorEvent("no", "about#2")), idle)).toBeNull();
  });
});
