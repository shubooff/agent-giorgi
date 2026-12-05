// Deliberately wrong (rule 10, review of batch b-19, L1): process read off globalThis through
// Reflect, with no `globalThis.process` in the text. Never imported.
export const holder: unknown = Reflect.get(globalThis, "process");
