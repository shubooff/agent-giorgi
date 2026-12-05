// Deliberately wrong (rule 4): a dynamic import of the SDK outside the agent's folder. Never imported.
export const load = (): Promise<unknown> => import("ai/test");
