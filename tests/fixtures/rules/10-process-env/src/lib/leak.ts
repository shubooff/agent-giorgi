// Deliberately wrong: rule 10 puts every read of process.env in src/env.ts. Never imported.
export const region = process.env.VERCEL_REGION ?? "unknown";
