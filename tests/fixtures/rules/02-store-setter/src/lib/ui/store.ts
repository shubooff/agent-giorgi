// Deliberately wrong (rule 2), twice over: the UI store holds what is not telemetry, so it may not
// import run state, and it may not import the event schema. Calling `.setState(` is allowed here —
// components write the UI store directly — so that line alone must not report.
import type { RunState } from "../run/state";
import type { AgentEvent } from "../schema/event";

declare const uiStore: { setState(update: { drawerOpen: boolean }): void };

export type LastSeen = { readonly state: RunState; readonly event: AgentEvent };

export function openDrawer(): void {
  uiStore.setState({ drawerOpen: true });
}
