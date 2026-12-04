import { describe, expect, it } from "vitest";
import { type AgentEvent, DrawerTabSchema } from "@/lib/schema";
import { reduce, reduceAll } from "@/lib/run/reducer";
import { runErrorEvent } from "@/lib/replay/load";
import { initialState, type RunState } from "@/lib/run/state";
import { firstCard } from "@/lib/run/wires";
import { drawerHeight, drawerOnAnswer, drawerOnRun, tabForKey } from "@/lib/ui/drawer";
import { createUiStore, initialUi } from "@/lib/ui/store";
import {
  contactApproved,
  contactDenied,
  contactRun,
  contactSendFailed,
  fitRun,
  mcpRun,
  refusedRun,
} from "./helpers/runs";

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
        "answerArrival",
        "tab",
        "traceView",
      ].sort(),
    );
  });
});

// Every move the drawer makes over a whole run, event by event, as DrawerTabs applies them. The
// answer arrives at the first card's ticket landing; with no ticket left to land in between, here it
// arrives with the card.
function moves(events: readonly AgentEvent[], open = true): string[] {
  const out: string[] = [];
  let state: RunState = initialState();
  let cards: string[] = [];
  let drawerOpen = open;
  for (const event of events) {
    if (event.type === "block") {
      const next = [...cards, event.block.id];
      const arrives = firstCard({ runId: "r", cards: next }, { runId: "r", cards });
      cards = next;
      const move = arrives ? drawerOnAnswer(drawerOpen) : null;
      if (move !== null) {
        drawerOpen = move.drawerOpen;
        out.push(`block: open ${move.tab}`);
      }
      continue;
    }
    if (event.type === "text-delta") continue;
    const next = reduce(state, event);
    const move = drawerOnRun(next, state);
    state = next;
    if (move !== null) {
      drawerOpen = move.drawerOpen;
      out.push(`${event.type}: ${move.drawerOpen ? `open ${move.tab}` : "close"}`);
    }
  }
  return out;
}

describe("the drawer over a run", () => {
  it("closes on run-start, opens on Answer at the first card, and stays open at the finish", () => {
    expect(moves(fitRun())).toEqual([
      "run-start: close",
      "block: open answer",
      "run-finish: open answer",
    ]);
  });

  it("does not reopen on a later card once the visitor has closed it, nor move an open one", () => {
    expect(firstCard({ runId: "r", cards: ["a", "b"] }, { runId: "r", cards: ["a"] })).toBe(false);
    expect(firstCard({ runId: "r", cards: ["a"] }, { runId: "r", cards: [] })).toBe(true);
    expect(firstCard({ runId: "s", cards: ["a"] }, { runId: "r", cards: ["a"] })).toBe(true);
    expect(drawerOnAnswer(true)).toBeNull();
    expect(drawerOnAnswer(false)).toEqual({ drawerOpen: true, tab: "answer" });
  });

  it("opens on the MCP tab at an MCP run's finish", () => {
    expect(moves(mcpRun()).at(-1)).toBe("run-finish: open mcp");
  });

  it("opens on Answer when the contact run finishes awaiting approval, and the decision moves nothing", () => {
    expect(moves(contactRun())).toEqual(["run-start: close", "run-finish: open answer"]);
    for (const run of [contactApproved(), contactSendFailed(), contactDenied()]) {
      expect(moves(run, true)).toEqual(["run-start: close", "run-finish: open answer"]);
    }
  });

  it("opens on Answer at a refused run's finish, where no card lands", () => {
    expect(moves(refusedRun())).toEqual(["run-start: close", "run-finish: open answer"]);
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
