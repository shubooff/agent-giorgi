// Deliberately wrong even here: src/env.ts reads process.env directly, never through node:process.
import process from "node:process";
export const live = process.env.LIVE_AGENT;
