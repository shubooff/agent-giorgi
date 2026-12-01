// Support for this fixture: the real src/env.ts is the only reader of NEXT_PUBLIC_E2E and exports
// the answer as `e2e`, so the leak below has something to resolve against.
export const publicEnv = Object.freeze({ NEXT_PUBLIC_E2E: "1" });
export const e2e: boolean = publicEnv.NEXT_PUBLIC_E2E === "1";
