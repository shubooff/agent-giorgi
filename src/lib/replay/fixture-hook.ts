import { e2e } from "@/env";
import type { AgentEvent } from "@/lib/schema";
import { loadTrace, resolvePause, runErrorEvent, type TraceSource } from "./load";
import { createPlayer, type PlayOutcome } from "./player";

// The test-only hook of spec 03 section 7.2: `/?fixture=<name>&pause=<index|last>`. It is the one
// module that may read `tests/fixtures/` (rule 19), and every exported function's body is behind
// the `e2e` flag, which `src/env.ts` derives from the NEXT_PUBLIC_E2E variable on its own. Next
// inlines that comparison, so in a build made without the variable the flag is the literal
// `false`, the bodies below are unreachable and neither the import nor any fixture name survives
// into the bundle.

export type FixtureRequest = { readonly name: string; readonly pause: string | null };

// Also what the mode badge reads to say `REPLAY · fixture <name>` rather than `recorded <date>`
// (spec 03, section 2): the request is in the URL, so neither the player nor the store has to
// carry it.
export function fixtureRequest(search: string): FixtureRequest | null {
  if (!e2e) return null;
  const params = new URLSearchParams(search);
  const name = params.get("fixture");
  if (name === null || name === "") return null;
  return { name, pause: params.get("pause") };
}

// A fixture name is a file name, and it reaches this function from a URL. Anything but a plain
// name is refused before it is looked up, so the parameter cannot walk out of the folder.
const FIXTURE_NAME = /^[a-z][a-z0-9-]*$/;

// **Empty, and it cannot be filled from here. Measured, twice, on `pnpm build` with no flag:**
//
// 1. A template-literal ``import(`../../../tests/fixtures/${name}.json`)`` makes the bundler build
//    a context over the whole folder: every JSON file under `tests/fixtures/` landed in
//    `.next/static/`, the rules fixtures' `expect.json` among them.
// 2. Six literal `import()`s instead — the shape that should have been safe — put all six traces
//    in `.next/static/` as lazy chunks, 137 KB of them, because Turbopack emits the chunk whether
//    or not the guarded branch can run. Reading `NEXT_PUBLIC_E2E` inside this file so the flag
//    folds to `false` does not change that either; that was measured too.
//
// So importing the fixtures from app code ships them, and rule 19 forbids that. The hook therefore
// takes its source from the caller: `startFixtureRun({ source })`, which every test uses, and the
// end-to-end route needs a server-side read under the flag instead (an open question on R-1's pull
// request). A name with no line here is an unknown fixture: the hook raises the loader's
// `run-error`, which is the documented behaviour for a name that does not resolve.
const FIXTURE_MODULES: Readonly<Record<string, () => Promise<unknown>>> = Object.freeze({});

export const fixtureSource: TraceSource = async (name: string) => {
  if (!e2e) throw new Error("fixtures are available only when the end-to-end flag is set");
  if (!FIXTURE_NAME.test(name)) throw new Error(`'${name}' is not a fixture name`);
  const load = FIXTURE_MODULES[name];
  if (load === undefined) {
    const known = Object.keys(FIXTURE_MODULES);
    throw new Error(
      known.length === 0
        ? "no fixture traces are committed yet (spec 03 section 7.1)"
        : `no such fixture; the committed ones are ${known.join(", ")}`,
    );
  }
  const loaded: unknown = await load();
  return loaded !== null && typeof loaded === "object" && "default" in loaded
    ? loaded.default
    : loaded;
};

export type FixtureRun =
  | { readonly ok: true; readonly name: string; readonly outcome: PlayOutcome }
  | { readonly ok: false; readonly message: string };

// `gapCapMs: 0` and no minimum step under the hook, so a test reaches a state in milliseconds
// (spec 03, section 7.2). The pacer's minimums hold an event until the previous event's
// choreography has finished, and under the hook there is no choreography worth waiting for: a
// board comparison wants the state, not the movement into it.
export async function startFixtureRun(options: {
  apply: (event: AgentEvent) => void;
  search: string;
  signal?: AbortSignal;
  source?: TraceSource;
}): Promise<FixtureRun | null> {
  if (!e2e) return null;
  const request = fixtureRequest(options.search);
  if (request === null) return null;

  const loaded = await loadTrace(request.name, options.source ?? fixtureSource);
  if (!loaded.ok) {
    options.apply(runErrorEvent(loaded.message));
    return { ok: false, message: loaded.message };
  }

  const pause = resolvePause(request.pause, loaded.trace);
  if (!pause.ok) {
    options.apply(runErrorEvent(pause.message));
    return { ok: false, message: pause.message };
  }

  const player = createPlayer({
    apply: options.apply,
    gapCapMs: 0,
    reducedMotion: true,
    pauseAt: pause.pauseAt,
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
  return { ok: true, name: request.name, outcome: await player.play(loaded.trace) };
}
