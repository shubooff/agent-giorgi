// The control for rule 15: the registry is one of the two files that may hold the `agent://` and
// `eval://` literals, so these must produce no report. Never imported by the application.
export const uris = ["agent://giorgi-shubitidze", "eval://engineering-standards"] as const;
