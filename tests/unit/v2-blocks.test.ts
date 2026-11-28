import { describe, expect, it } from "vitest";
import { codeCompareBlockFor, sequenceBlockFor } from "../../src/lib/agent/blocks";
import { registry } from "../../src/lib/content/registry";
import { type Adr, UiBlockSchema } from "../../src/lib/schema";

// The two version 2 blocks (spec 11 §7). Both are pure over one ADR, so the assertions are the
// same ones the five tool-built blocks get: the block parses, and it carries only what was handed
// in.

function adrWithSequence(): Adr {
  const adr = registry.adrs.find((item) => item.sequence !== undefined);
  if (adr === undefined) throw new Error("the sample corpus has no ADR with a sequence");
  return adr;
}

describe("sequenceBlockFor", () => {
  it("builds a block that parses, from the ADR's own lanes and steps", () => {
    const adr = adrWithSequence();
    const block = sequenceBlockFor(adr, { id: "b1", durationMs: 0 });
    expect(UiBlockSchema.safeParse(block).success).toBe(true);
    expect(block?.lanes).toEqual(adr.sequence?.lanes);
    expect(block?.steps).toEqual(adr.sequence?.steps);
    expect(block?.sourceIds).toEqual([adr.id]);
    expect(block?.sample).toBe(adr.sample);
  });

  it("every step names a lane that exists", () => {
    const block = sequenceBlockFor(adrWithSequence(), { id: "b1", durationMs: 0 });
    for (const step of block?.steps ?? []) {
      expect(step.from).toBeLessThan(block?.lanes.length ?? 0);
      expect(step.to).toBeLessThan(block?.lanes.length ?? 0);
      expect(step.from).not.toBe(step.to);
    }
  });

  it("produces no block for a decision that carries no sequence", () => {
    const adr: Adr = { ...adrWithSequence(), sequence: undefined };
    expect(sequenceBlockFor(adr, { id: "b1", durationMs: 0 })).toBeUndefined();
  });
});

describe("codeCompareBlockFor", () => {
  it("builds a block that parses, from the two variants' own code", () => {
    const adr = adrWithSequence();
    const block = codeCompareBlockFor(adr, { id: "b2", durationMs: 0 });
    expect(UiBlockSchema.safeParse(block).success).toBe(true);
    expect(block?.naive).toEqual({ label: adr.naive.label, code: adr.naive.code });
    expect(block?.enterprise).toEqual({ label: adr.enterprise.label, code: adr.enterprise.code });
    expect(block?.language).toBe(adr.codeLanguage);
    expect(block?.sourceIds).toEqual([adr.id]);
  });

  it("produces no block when either side has no code, or the language is missing", () => {
    const adr = adrWithSequence();
    expect(
      codeCompareBlockFor(
        { ...adr, naive: { ...adr.naive, code: undefined } },
        { id: "b2", durationMs: 0 },
      ),
    ).toBeUndefined();
    expect(
      codeCompareBlockFor(
        { ...adr, enterprise: { ...adr.enterprise, code: undefined } },
        { id: "b2", durationMs: 0 },
      ),
    ).toBeUndefined();
    expect(
      codeCompareBlockFor({ ...adr, codeLanguage: undefined }, { id: "b2", durationMs: 0 }),
    ).toBeUndefined();
  });
});
