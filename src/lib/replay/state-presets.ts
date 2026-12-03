import type { StatePresets } from "./fixture-states";

// The eight presets of spec 03 section 9.2, the one place a fixture is named in `src/`.
//
// Read by the server only: `page.tsx` passes the table to the runner as a prop in a build made
// with `NEXT_PUBLIC_E2E=1`, and passes null otherwise. A client module that imported it would put
// every fixture name in `.next/static/`, which `pnpm check:routes` fails on (rule 19); the names
// then reach a browser only in the flagged build's page, inside the server-rendered props.
//
// The pause indexes are properties of the committed fixtures; `tests/unit/fixtures.test.ts` asserts
// each against its file (for `running`, that index 7 of `fit-run` is the third `tool-call` of
// step 1).
export const STATE_PRESETS: StatePresets = {
  boot: {
    fixture: null,
    pause: null,
    ui: { drawerOpen: false, tab: "answer", traceView: "events" },
    boot: true,
  },
  idle: {
    fixture: null,
    pause: null,
    ui: { drawerOpen: false, tab: "answer", traceView: "events" },
    boot: false,
  },
  welcome: {
    fixture: null,
    pause: null,
    ui: { drawerOpen: true, tab: "answer", traceView: "events" },
    boot: false,
  },
  running: {
    fixture: "fit-run",
    pause: 7,
    ui: { drawerOpen: false, tab: "answer", traceView: "events" },
    boot: false,
  },
  answer: {
    fixture: "fit-run",
    pause: "last",
    ui: { drawerOpen: true, tab: "answer", traceView: "events" },
    boot: false,
  },
  trace: {
    fixture: "fit-run",
    pause: "last",
    ui: { drawerOpen: true, tab: "trace", traceView: "json" },
    boot: false,
  },
  mcp: {
    fixture: "mcp-run",
    pause: "last",
    ui: { drawerOpen: true, tab: "mcp", traceView: "events" },
    boot: false,
  },
  colophon: {
    fixture: null,
    pause: null,
    ui: { drawerOpen: true, tab: "colophon", traceView: "events" },
    boot: false,
  },
};
