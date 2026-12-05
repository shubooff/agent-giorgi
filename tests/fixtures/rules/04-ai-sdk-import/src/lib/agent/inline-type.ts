// Deliberately wrong (rule 4): `import { type X }` is kept as a bare import of "ai" under
// verbatimModuleSyntax, so a client island that reaches this file loads the SDK. Never served.
import { type FinishReason } from "ai";

export const labelOf = (reason: FinishReason): string => reason;
