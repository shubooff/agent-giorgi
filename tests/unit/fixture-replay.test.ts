import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import agentConfig from "../../agent.config";
import { reduceAll } from "@/lib/graph/reducer";
import { initialState } from "@/lib/graph/state";
import { TraceSchema } from "@/lib/schema";

// Every hand-written fixture trace (spec 03, section 7.1) replayed whole through the reducer. The
// fixtures are another task's files, so this suite discovers them rather than naming them: when the
// content session's traces land in the batch, they are covered here without an edit, and until then
// the suite says out loud that it found none.

const FIXTURES = path.resolve(import.meta.dirname, "..", "fixtures");

function fixtureNames(): readonly string[] {
  return readdirSync(FIXTURES, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name.replace(/\.json$/, ""))
    .toSorted();
}

const names = fixtureNames();

describe("fixture traces", () => {
  it(`found ${names.length} fixture trace(s) in tests/fixtures/`, () => {
    expect(Array.isArray(names)).toBe(true);
  });

  describe.skipIf(names.length === 0)("each one replays into a finished run", () => {
    for (const name of names) {
      it(`${name} replays with nothing dropped`, () => {
        const raw: unknown = JSON.parse(readFileSync(path.join(FIXTURES, `${name}.json`), "utf8"));
        const trace = TraceSchema.parse(raw);
        const state = reduceAll(initialState(agentConfig), trace.events);

        expect(state.dropped).toBe(0);
        expect(state.runId).not.toBeNull();
        expect(state.finished).toBe(true);
        expect(state.phase).not.toBe("IDLE");
        expect(state.phase).not.toBe("PLANNING");
        // text-delta is the stage's channel and never enters graph state (rule 2).
        expect(state.events).toHaveLength(
          trace.events.filter((event) => event.type !== "text-delta").length,
        );
        for (const call of Object.values(state.calls)) {
          expect(call.state).not.toBe("open");
        }
      });
    }
  });
});
