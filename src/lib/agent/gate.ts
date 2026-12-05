import type { GateCheck } from "@/lib/schema";

// The seam for the input gate of spec 04 section 7 (D-030). The gate itself is S-4's: its
// normalisation, the injection and topic lists the owner reviews, and the personal-data patterns.
// S-1 needs a `gate-result` event all the same, because the run's order is run-start, gate-result,
// context-ready (spec 04 section 1; the reducer and TraceSchema refuse a context without a gate).
//
// So S-1 ships `lengthOnlyGate`: the `length` check is run for real (it needs no list, and it is the
// check an empty or whitespace-only prompt must fail, section 7.2), and the other three say in their
// own detail that they were not run. A pass from them claims nothing. S-4 replaces this function
// with `gate()` behind the same `Gate` type, and the route does not change. The lists are not
// arguments: S-4's gate reads `config.gate.injectionPhrases` and `registry.topicKeywords` itself,
// so the signature stays `(prompt, { maxPromptChars })` (spec 04 section 7).

export type GateVerdict = { readonly verdict: "pass" | "refuse"; readonly checks: GateCheck[] };

export type Gate = (prompt: string, limits: { readonly maxPromptChars: number }) => GateVerdict;

const NOT_RUN = "not run yet: the input gate arrives with S-4";

export const lengthOnlyGate: Gate = (prompt, limits) => {
  const length = prompt.trim().length;
  const lengthCheck: GateCheck =
    length === 0
      ? { name: "length", pass: false, detail: "empty after trimming" }
      : {
          name: "length",
          pass: length <= limits.maxPromptChars,
          detail: `${String(length)} / ${String(limits.maxPromptChars)} characters`,
        };
  const checks: GateCheck[] = [
    lengthCheck,
    { name: "injection", pass: true, detail: NOT_RUN },
    { name: "on-topic", pass: true, detail: NOT_RUN },
    { name: "personal-data", pass: true, detail: NOT_RUN },
  ];
  return { verdict: checks.every((check) => check.pass) ? "pass" : "refuse", checks };
};
