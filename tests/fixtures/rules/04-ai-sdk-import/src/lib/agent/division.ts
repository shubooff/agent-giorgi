// Deliberately wrong (rule 4): `x.of / 2` and `i++ / 2` are divisions, and a scanner that read
// either `/` as the start of a regular expression lost the import of the SDK between it and the
// next `/` on the line (review of batch b-19, finding M5). A client island reaches this file.
// Never served.
const x = { of: 4 };

export const half = [x.of / 2, import("ai"), 1 / 1];

export function step(i: number): readonly unknown[] {
  let j = i;
  return [j++ / 2, import("@ai-sdk/anthropic"), 4 / 2];
}
