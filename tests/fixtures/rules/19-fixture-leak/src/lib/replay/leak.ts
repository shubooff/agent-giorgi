// Deliberately wrong (rule 19), twice over: a second module importing `tests/fixtures/`, so the
// fixture names would survive into a production bundle, and a read of NEXT_PUBLIC_E2E through the
// parsed public environment instead of the flag `src/env.ts` exports, which is what would make
// `pnpm build` demand variables the question does not involve (spec 03, section 7.2).
import { publicEnv } from "../../env";
import sample from "../../../tests/fixtures/sample.json";

export const on: boolean = publicEnv.NEXT_PUBLIC_E2E === "1";
export const events: unknown[] = sample.events;
