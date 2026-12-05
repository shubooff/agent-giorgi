import type { StatePresets } from "./fixture-states";
import type { QueryFixtures } from "./query-source";

// The eight presets of spec 03 section 9.2, and the state URLs `/e2e/states` builds its
// run-dependent states from (spec 03 section 9.3): the one place a fixture is named in `src/`.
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

// What `/e2e/states` plays, on the server, through the state route's own runner, so the sheet shows
// only states a run reaches and words the run produced (review of batch b-7, finding 10). Each is
// the URL a visitor of a flagged build would open to see the same thing on the board.
export const SHEET_RUNS = {
  // The running board: the agent card mid-call.
  running: "?state=running",
  // The finished main run.
  finished: "?state=answer",
  // A tool that errored, with the message the run carries.
  toolError: "?state=answer&fixture=tool-error-run",
  // A request the route refuses: the loader's run-error and its message, as the board shows it.
  error: "?state=unknown",
  // An MCP client's run: no gate, no context, one call.
  mcp: "?state=mcp",
  // The contact run, ended awaiting approval: the draft card and the awaiting statuses (U-13).
  // `contact-run` is the scripted sequence written down (#174), so the sheet plays the same events.
  contact: "?state=answer&fixture=contact-run",
} as const;

// The fixture a featured query plays in place of its recording, in a build made with the flag only
// (spec 03 section 1, D-073): the browser suite's assertions read these hand-written runs, which a
// re-recording of `traces/` does not move. Only the queries a fixture was written for: `fit-run` is
// the main run's own prompt and `mcp-run` the MCP query's call. Every other query plays its
// recording, in that build as in every other (`query-source.ts`). Read by the server only, like
// the presets above.
// The contact query has no entry: it plays the scripted sequence in every build
// (`contact-sequence.ts`, #174).
export const QUERY_FIXTURES: QueryFixtures = {
  fit: "fit-run",
  "mcp-skills": "mcp-run",
};
