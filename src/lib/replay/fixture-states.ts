import type { AgentEvent } from "@/lib/schema";
import type { UiFields } from "@/lib/ui/store";
import type { TraceMeta } from "@/components/shell/trace-meta";
import { loadTrace, resolvePause, runErrorEvent, type TraceSource } from "./load";
import { createInstantPacer } from "./pacer";
import { createPlayer, type PlayOutcome } from "./player";

// The state route of spec 03 section 9.2 (D-032):
//
//   /?state=<boot|idle|welcome|running|answer|trace|mcp|colophon>&pause=<index|last>[&fixture=<name>]
//
// It exists only in a build made with `NEXT_PUBLIC_E2E=1` (rule 19). Two things keep it out of a
// normal build. Nothing here imports `tests/fixtures/`: a fixture is fetched by name from the
// test-only route `/e2e/fixtures/<name>`, which reads the file on the server and answers 404
// without the flag (spec 03 section 9.4). And this module names no fixture: the preset table, the
// one place the names are written, is `state-presets.ts`, which only the server reads and which
// `page.tsx` hands to the runner as a prop in a flagged build alone.
//
// This module never reads the flag. It is in the client bundle, and `src/env.ts` is server only
// (D-043): importing it here shipped every server variable's name. The presets are the flag as the
// client sees it — null without it — so every body checks them (or the `enabled` its caller derives
// from them) first, and with the flag off the code is in the bundle and inert.

export const STATE_NAMES = [
  "boot",
  "idle",
  "welcome",
  "running",
  "answer",
  "trace",
  "mcp",
  "colophon",
] as const;

export type StateName = (typeof STATE_NAMES)[number];

// The drawer's part of a preset. The Drawer column of spec 03 section 9.2 applies at 1440 and 820
// px; at 390 px the drawer is in the flow and expanded whatever `drawerOpen` says (section 5.1).
export type StateUi = Pick<UiFields, "drawerOpen" | "tab" | "traceView">;

export type StatePreset = {
  // The fixture the state plays, or null for a state that plays none.
  readonly fixture: string | null;
  // The index to pause after, `last`, or null for a state that plays nothing.
  readonly pause: number | "last" | null;
  readonly ui: StateUi;
  // Only `boot` runs the boot overlay; every other state skips it (section 9.2).
  readonly boot: boolean;
};

export type StatePresets = Readonly<Record<StateName, StatePreset>>;

// What the URL asked for, before anything is checked against the presets.
export type StateRequest = {
  readonly state: string;
  readonly pause: string | null;
  readonly fixture: string | null;
};

// The idle page's drawer, which is what an error renders (section 9.2: never another state).
const IDLE_UI: StateUi = { drawerOpen: false, tab: "answer", traceView: "events" };

function isStateName(value: string): value is StateName {
  return (STATE_NAMES as readonly string[]).includes(value);
}

// The request in a query string, or null when there is none or the build has no flag. `enabled`
// is whether the server handed over the presets (`presets !== null`): a client module has no other
// way to know the flag. Pure, so an island that must behave differently under the route (the boot
// overlay, the heartbeat, the phone's follow-scroll, the tickets) asks it directly and does not
// depend on the order effects run in.
export function stateRequest(search: string, enabled: boolean): StateRequest | null {
  if (!enabled) return null;
  const params = new URLSearchParams(search);
  const state = params.get("state");
  if (state === null) return null;
  return { state, pause: params.get("pause"), fixture: params.get("fixture") };
}

// True while the page was opened through the state route: pacing, boot, heartbeat and follow-scroll
// are then the route's (section 9.2). False outside a browser and in a build without the flag.
export function stateRouteActive(enabled: boolean): boolean {
  return typeof window !== "undefined" && stateRequest(window.location.search, enabled) !== null;
}

// The state the page is showing under the route: the requested one when it is a known name, `idle`
// for anything else, null when the route is not in use.
export function activeState(enabled: boolean): StateName | null {
  if (typeof window === "undefined") return null;
  const request = stateRequest(window.location.search, enabled);
  if (request === null) return null;
  return isStateName(request.state) ? request.state : "idle";
}

// A fixture by name, from the test-only route. Never an import (section 9.4). A non-2xx answer is a
// failure the loader turns into a `run-error`.
export const fixtureSource: TraceSource = async (name) => {
  const response = await fetch(`/e2e/fixtures/${encodeURIComponent(name)}`);
  if (!response.ok) throw new Error(`the fixture route answered ${response.status}`);
  return response.json();
};

export type StateRunOutcome =
  | { readonly kind: "none" }
  | { readonly kind: "ready"; readonly state: StateName; readonly played: PlayOutcome | null }
  | { readonly kind: "error"; readonly message: string };

export type StateRunOptions = {
  readonly search: string;
  // Null in a build without the flag, where the page passes nothing.
  readonly presets: StatePresets | null;
  readonly apply: (event: AgentEvent) => void;
  readonly setUi: (fields: StateUi) => void;
  readonly setMeta: (meta: TraceMeta) => void;
  readonly signal?: AbortSignal;
  // The fixture route, unless a test hands over its own.
  readonly source?: TraceSource;
};

// Bring the page to the requested state. Every failure ends the same way: the idle page, with the
// loader's `run-error` in the drawer's status line. It never falls back to another state.
export async function startStateRun(options: StateRunOptions): Promise<StateRunOutcome> {
  if (options.presets === null) return { kind: "none" };
  const request = stateRequest(options.search, true);
  if (request === null) return { kind: "none" };

  const fail = (message: string): StateRunOutcome => {
    if (options.signal?.aborted === true) return { kind: "error", message };
    options.setUi(IDLE_UI);
    options.apply(runErrorEvent(message));
    return { kind: "error", message };
  };

  if (!isStateName(request.state)) {
    return fail(`state '${request.state}' is not one of ${STATE_NAMES.join(", ")}`);
  }
  const state = request.state;
  const preset = options.presets[state];
  const fixture = request.fixture ?? preset.fixture;

  if (fixture === null) {
    if (request.pause !== null) {
      return fail(
        `state '${state}' plays no fixture, so pause '${request.pause}' has no run to stop`,
      );
    }
    options.setUi(preset.ui);
    return { kind: "ready", state, played: null };
  }

  const loaded = await loadTrace(fixture, options.source ?? fixtureSource);
  if (options.signal?.aborted === true) return { kind: "ready", state, played: "cancelled" };
  if (!loaded.ok) return fail(loaded.message);

  const pause = resolvePause(request.pause, loaded.trace, preset.pause ?? "last");
  if (!pause.ok) return fail(pause.message);

  options.setUi(preset.ui);
  options.setMeta({ kind: "fixture", name: fixture });
  const player = createPlayer({
    apply: options.apply,
    pauseAt: pause.pauseAt,
    pacer: createInstantPacer(),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  const played = await player.play(loaded.trace);
  // The drawer opens and closes on the run's own transitions as it plays (spec 03 section 5.1); the
  // preset's drawer and tab are the state's, so they are written again once the run has stopped.
  // Read through a function: the play awaited above may have been aborted since the check before it.
  const aborted = (): boolean => options.signal?.aborted === true;
  if (!aborted()) options.setUi(preset.ui);
  return { kind: "ready", state, played };
}
