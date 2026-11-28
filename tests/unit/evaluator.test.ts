import { describe, expect, it } from "vitest";
import { citedIds, evaluate, returnedIds, type EvaluatorInput } from "@/lib/agent/evaluator";
import type { LedgerEntry } from "@/lib/agent/ledger";
import type { EvalCheck, UiBlock, Usage } from "@/lib/schema";

// A-3's "done when" and spec 04 section 11: one passing case and one failing case per check
// (D-019). Every check here fails on inputs a real run can produce, which is the whole point of
// D-019 — three of D-004's four checks could not fail at all.

const LIMITS = { maxSteps: 4, maxOutputTokens: 1200 } as const;

const NAIVE = {
  label: "The obvious option",
  summary: "Send straight from the tool.",
  bullets: ["One call, no pause"],
  cost: "Anything the model drafts leaves the building",
};

const ENTERPRISE = {
  label: "The one that survives scale",
  summary: "Draft, then approve, then send from one function.",
  bullets: ["One endpoint to protect", "A human sees what is sent"],
  cost: "A second request and a form to validate twice",
};

const ADR_ROW = {
  id: "adr-001",
  title: "Approval before any write",
  date: "2026-02-01",
  status: "accepted" as const,
  context: "A harness that can send needs a human in front of the send.",
  naive: NAIVE,
  enterprise: ENTERPRISE,
  consequences: ["One endpoint to protect", "A human sees what is sent"],
};

const ADR_OUTPUT = { adrs: [{ ...ADR_ROW, sample: true }], itemCount: 1 };

const ADR_BLOCK: UiBlock = {
  block: "adr-card",
  id: "b-0",
  sourceIds: ["adr-001"],
  sample: true,
  adrs: [{ ...ADR_ROW }],
  defaultVariant: "naive",
};

const SEARCH_ENTRY: LedgerEntry = {
  tool: "search_adrs",
  input: { query: "approval", limit: 3 },
  durationMs: 7,
  ok: true,
  output: ADR_OUTPUT,
};

const CONTACT_ENTRY: LedgerEntry = {
  tool: "contact_dispatch",
  input: {
    name: "Dana Reed",
    email: "dana@example.com",
    message: "We are hiring a solutions architect and your harness work is why I am writing.",
  },
  durationMs: 1,
  ok: true,
  output: {
    draft: {
      name: "Dana Reed",
      email: "dana@example.com",
      message: "We are hiring a solutions architect and your harness work is why I am writing.",
    },
    approvalId: "approval-1",
  },
};

const STOPPED: Usage = { inputTokens: 900, outputTokens: 240, steps: 2, finishReason: "stop" };

function input(overrides: Partial<EvaluatorInput> = {}): EvaluatorInput {
  return {
    blocks: [ADR_BLOCK],
    text: "Giorgi puts a human in front of every write [adr-001].",
    ledger: [SEARCH_ENTRY],
    usage: STOPPED,
    limits: LIMITS,
    ...overrides,
  };
}

function check(checks: readonly EvalCheck[], name: EvalCheck["name"]): EvalCheck {
  const found = checks.find((one) => one.name === name);
  if (found === undefined) throw new Error(`no ${name} check`);
  return found;
}

describe("citedIds", () => {
  it("reads the [adr-003] form and nothing else", () => {
    expect(citedIds("see [adr-001] and [stack-next] but not [Adr-2] or (adr-003)")).toEqual([
      "adr-001",
      "stack-next",
    ]);
  });

  it("counts a repeated citation once", () => {
    expect(citedIds("[adr-001] and again [adr-001]")).toEqual(["adr-001"]);
  });
});

describe("returnedIds", () => {
  it("reads the ids out of the ledger's own outputs", () => {
    expect([...returnedIds([SEARCH_ENTRY])]).toEqual(["adr-001"]);
  });

  it("ignores a failed call, which returned nothing", () => {
    const failed: LedgerEntry = {
      tool: "search_adrs",
      input: {},
      durationMs: 3,
      ok: false,
      message: "upstream 502",
    };
    expect([...returnedIds([failed])]).toEqual([]);
  });
});

describe("evaluate · the passing run", () => {
  it("passes all four checks and reads verified", () => {
    const result = evaluate(input());
    expect(result.checks.map((one) => one.name)).toEqual([
      "schema",
      "grounding",
      "tool-use",
      "completion",
    ]);
    expect(result.checks.every((one) => one.pass)).toBe(true);
    expect(result.verdict).toBe("verified");
  });

  it("says in the detail what it checked, not that it is fine", () => {
    const result = evaluate(input());
    expect(check(result.checks, "schema").detail).toContain("1 tool outputs and 1 blocks");
    expect(check(result.checks, "grounding").detail).toContain("adr-001");
    expect(check(result.checks, "completion").detail).toContain("2 of 4 steps");
  });
});

describe("evaluate · schema", () => {
  it("fails when a block does not re-parse at run time", () => {
    // Typed as a block and wrong at run time, which is the case the check exists for: a type says
    // nothing about the value that reached it (rule 1).
    const broken = { ...ADR_BLOCK, sourceIds: ["Adr-001"] } as UiBlock;
    const result = evaluate(input({ blocks: [broken] }));
    expect(check(result.checks, "schema").pass).toBe(false);
    expect(check(result.checks, "schema").detail).toContain("adr-card");
    expect(result.verdict).toBe("failed");
  });

  it("fails when a tool output does not re-parse", () => {
    const entry: LedgerEntry = { ...SEARCH_ENTRY, output: { adrs: [], itemCount: "one" } };
    const result = evaluate(input({ ledger: [entry], text: "No decisions matched." }));
    expect(check(result.checks, "schema").pass).toBe(false);
    expect(check(result.checks, "schema").detail).toContain("search_adrs");
  });
});

describe("evaluate · grounding", () => {
  it("fails on a citation of an id no tool returned in this run", () => {
    const result = evaluate(input({ text: "Giorgi decided this in [adr-999]." }));
    expect(check(result.checks, "grounding").pass).toBe(false);
    expect(check(result.checks, "grounding").detail).toContain("adr-999");
    expect(result.verdict).toBe("failed");
  });

  it("fails when tools returned items and the text cites none", () => {
    const result = evaluate(input({ text: "Giorgi puts a human in front of every write." }));
    expect(check(result.checks, "grounding").pass).toBe(false);
    expect(check(result.checks, "grounding").detail).toContain("cites none");
  });

  it("passes when nothing was retrieved and nothing is cited", () => {
    const result = evaluate(
      input({ blocks: [], ledger: [CONTACT_ENTRY], text: "A draft is ready for review." }),
    );
    expect(check(result.checks, "grounding").pass).toBe(true);
  });
});

describe("evaluate · tool-use", () => {
  it("fails and reads ungrounded when no tool returned anything", () => {
    const result = evaluate(input({ blocks: [], ledger: [], text: "Giorgi is an architect." }));
    expect(check(result.checks, "tool-use").pass).toBe(false);
    expect(result.verdict).toBe("ungrounded");
  });

  it("reads ungrounded even when another check also failed", () => {
    const result = evaluate(
      input({ blocks: [], ledger: [], text: "Giorgi decided this in [adr-999]." }),
    );
    expect(check(result.checks, "grounding").pass).toBe(false);
    expect(result.verdict).toBe("ungrounded");
  });

  it("passes for a contact run, which has a validated draft and no retrieval (D-018)", () => {
    const result = evaluate(
      input({ blocks: [], ledger: [CONTACT_ENTRY], text: "A draft is ready for review." }),
    );
    expect(check(result.checks, "tool-use").pass).toBe(true);
    expect(check(result.checks, "tool-use").detail).toContain("awaiting approval");
    // The verdict judges the run; the phase says a human is still owed a decision, and the two are
    // not the same thing (spec 04, section 6).
    expect(result.verdict).toBe("verified");
  });
});

describe("evaluate · completion", () => {
  it("fails when the answer was cut off at the token limit", () => {
    const usage: Usage = { ...STOPPED, finishReason: "length", outputTokens: 1200 };
    const result = evaluate(input({ usage }));
    expect(check(result.checks, "completion").pass).toBe(false);
    expect(check(result.checks, "completion").detail).toContain("length");
    expect(result.verdict).toBe("failed");
  });

  it("fails when steps reached the limit and the model still wanted to work", () => {
    const usage: Usage = { ...STOPPED, steps: 4, finishReason: "tool-calls" };
    const result = evaluate(input({ usage }));
    expect(check(result.checks, "completion").pass).toBe(false);
    expect(check(result.checks, "completion").detail).toContain("steps reached the limit of 4");
  });

  it("does not fail on a missing token count; it says the count was missing", () => {
    const usage: Usage = { ...STOPPED, outputTokens: null, inputTokens: null };
    const result = evaluate(input({ usage }));
    expect(check(result.checks, "completion").pass).toBe(true);
    expect(check(result.checks, "completion").detail).toContain("missing");
    expect(result.verdict).toBe("verified");
  });
});
