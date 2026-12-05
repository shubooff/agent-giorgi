// Allowed (rule 4): a module a client island reaches may name the SDK's types with `import type`,
// which TypeScript erases, so nothing of the SDK reaches the browser.
import type { FinishReason } from "ai";

export const labelOf = (reason: FinishReason): string => reason;
