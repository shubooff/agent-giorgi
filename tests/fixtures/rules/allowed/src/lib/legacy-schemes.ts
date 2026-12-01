// The control for spec 00 section 4.3's change to rule 15: `memory://` and `tool://` named the
// graph's nodes and are no longer the rule's, so outside the registry they must produce no report.
export const legacy = ["memory://enterprise-ecommerce", "tool://contact-dispatch"] as const;
