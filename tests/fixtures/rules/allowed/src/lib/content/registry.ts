// The control for rule 15: the registry is one of the two files that may hold the four URI schemes,
// so these literals must produce no report. Never imported by the application.
export const uris = [
  "agent://giorgi-shubitidze",
  "memory://enterprise-ecommerce",
  "tool://contact-dispatch",
  "eval://engineering-standards",
] as const;
