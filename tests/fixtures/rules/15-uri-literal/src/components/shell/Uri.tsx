// Deliberately wrong: rule 15 keeps `agent://` and `eval://` in agent.config.ts and the registry,
// and code elsewhere reads them from the registry. One literal of each scheme. Never imported.
export function Uri(): string {
  return "agent://giorgi-shubitidze";
}

export const standard = "eval://engineering-standards";
