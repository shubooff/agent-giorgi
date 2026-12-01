// Deliberately wrong: a computed member is still a read of process.env. Never imported.
export const key = process["env"].ANTHROPIC_API_KEY;
