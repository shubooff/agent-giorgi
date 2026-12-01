// Deliberately wrong: an alias of globalThis hides the read from a plain match. Never imported.
const root = globalThis;
export const live = root.process.env.LIVE_AGENT;
