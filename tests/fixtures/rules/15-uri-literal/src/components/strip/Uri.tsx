// Deliberately wrong: rule 15 keeps the four URI schemes in agent.config.ts and the registry, and
// code elsewhere asks the registry by slug. Never imported.
export function Uri(): string {
  return "agent://giorgi-shubitidze";
}
