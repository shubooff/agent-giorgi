import type { DrawerTab, RunStatus } from "@/lib/schema";

// The drawer's pure rules (spec 03 section 5.1), kept out of the island so the unit tests read
// them: which tab a key selects, and how tall the open drawer is.

// Left and Right move between the tabs and wrap; Home and End go to the first and the last. Any
// other key selects nothing.
export function tabForKey(
  tabs: readonly DrawerTab[],
  current: DrawerTab,
  key: string,
): DrawerTab | null {
  const index = tabs.indexOf(current);
  if (index === -1 || tabs.length === 0) return null;
  switch (key) {
    case "ArrowRight":
      return tabs[(index + 1) % tabs.length] ?? null;
    case "ArrowLeft":
      return tabs[(index - 1 + tabs.length) % tabs.length] ?? null;
    case "Home":
      return tabs[0] ?? null;
    case "End":
      return tabs.at(-1) ?? null;
    default:
      return null;
  }
}

// v18's drawerOpenH: the open height fits the selected panel, at least 260 px, and at most 64 % of
// the height it opens over, never capped below 320 px. `content` is the selected panel's height
// with the body's padding; the 2 px are the drawer's top border and v18's own allowance.
export const DRAWER_MIN_H = 260;
export const DRAWER_CAP_MIN = 320;
export const DRAWER_CAP_SHARE = 0.64;

export function drawerHeight(head: number, content: number, over: number): number {
  const cap = Math.max(DRAWER_CAP_MIN, Math.round(over * DRAWER_CAP_SHARE));
  return Math.min(cap, Math.max(DRAWER_MIN_H, Math.round(head + content + 2)));
}

// What a run's transition does to the drawer (spec 03 section 5.1), from the fields of run state it
// reads and nothing else, so this file stays free of the run store: a run-start closes it, so the
// board shows the run; the run's end opens it on the Answer tab, or the MCP tab for an MCP run.
// Its end is its finish or its own run-error: a run that fails after its cards arrived, a provider
// failing on its second step or a stream cut short, opens the drawer as a finished one does, where
// the Answer tab shows the error's message and the next chips (finding 3 of the review of batch
// b-26, D-079 item 1). Nothing between the start and the end opens it, a card no more than the
// answer's text: the board plays the whole run before the answer covers it, live as on replay,
// wherever the model's cards fall in the run (D-079).
// A run that finishes awaiting approval opens it on the Answer tab, where the draft card is (spec
// 03 section 8.2). What the visitor's decision does afterwards (a denial, a send's answer) is not a
// run-finish and moves nothing: the drawer is open on the card that took the decision.
// A query that cannot be loaded is a run of its own that ends in error at once (D-049): there is no
// run to watch, so it leaves the drawer as it was. Null leaves it as it is.
export type RunMoment = {
  readonly runId: string | null;
  readonly status: RunStatus;
  readonly source: "web" | "mcp" | null;
};

export type DrawerMove = { readonly drawerOpen: boolean; readonly tab?: DrawerTab };

export function drawerOnRun(next: RunMoment, previous: RunMoment): DrawerMove | null {
  if (next.runId !== null && next.runId !== previous.runId) {
    return next.status === "running" ? { drawerOpen: false } : null;
  }
  const ended =
    next.status === "finished" || next.status === "awaiting-approval" || next.status === "error";
  if (ended && previous.status === "running") {
    return { drawerOpen: true, tab: next.source === "mcp" ? "mcp" : "answer" };
  }
  return null;
}
