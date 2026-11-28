import { describe, expect, it } from "vitest";
import { registry } from "../../src/lib/content/registry";
import { parseContentEntries } from "../../src/lib/content/load";
import { StackEntrySchema } from "../../src/lib/schema";

// The registry is a module-level constant built from the real glob, so importing it is already the
// assertion that every committed content file parses. These cases are the claims C-3 (#10) makes
// about the set itself.
describe("content/", () => {
  // There was a loop here re-parsing `registry.items` through ContentItemSchema. It could not fail:
  // those items are what the schema itself produced at module load, so the import above had already
  // thrown on anything invalid. What is worth asserting is that the loader still refuses — a module
  // with no default export, and a default export the schema rejects. If either stopped throwing,
  // the import that carries "every committed file parses" would stop carrying it.
  it("loads the committed files, and refuses a module that does not parse", () => {
    expect(registry.items.length).toBeGreaterThan(0);

    const good = registry.items[0];
    expect(good).toBeDefined();
    expect(parseContentEntries({ "content/a.ts": { default: good } })).toHaveLength(1);

    expect(() => parseContentEntries({ "content/b.ts": { nope: good } })).toThrow(
      /must default-export one content item/,
    );
    expect(() =>
      parseContentEntries({ "content/c.ts": { default: { ...good, kind: "not-a-kind" } } }),
    ).toThrow(/content\/c\.ts/);
  });

  it("holds three ADRs, two case studies and the stack matrix", () => {
    expect(registry.adrs).toHaveLength(3);
    expect(registry.caseStudies).toHaveLength(2);
    expect(registry.stack.length).toBeGreaterThanOrEqual(7);
    expect(registry.items).toHaveLength(
      registry.adrs.length + registry.caseStudies.length + registry.stack.length,
    );
  });

  it("flags every item as a sample (D-016)", () => {
    expect(registry.items.filter((item) => !item.sample)).toEqual([]);
    expect(registry.hasSamples).toBe(true);
  });

  it("covers every stack category, so the matrix has a row group per column", () => {
    const covered = new Set(registry.stack.map((entry) => entry.category));
    expect([...covered].sort()).toEqual([...StackEntrySchema.shape.category.options].sort());
  });

  it("covers every stack depth", () => {
    const covered = new Set(registry.stack.map((entry) => entry.depth));
    expect([...covered].sort()).toEqual([...StackEntrySchema.shape.depth.options].sort());
  });

  it("gives every ADR a naive and an enterprise variant and at least one consequence", () => {
    for (const adr of registry.adrs) {
      expect(adr.naive.bullets.length, adr.id).toBeGreaterThan(0);
      expect(adr.enterprise.bullets.length, adr.id).toBeGreaterThan(0);
      expect(adr.naive.cost.length, adr.id).toBeGreaterThan(0);
      expect(adr.enterprise.cost.length, adr.id).toBeGreaterThan(0);
      expect(adr.consequences.length, adr.id).toBeGreaterThan(0);
    }
  });

  it("leaves every case study's client unpublished until the owner says otherwise", () => {
    for (const study of registry.caseStudies) {
      expect(study.client, study.id).toBeNull();
    }
  });

  it("fills every memory cluster, so no node lights up empty", () => {
    for (const cluster of registry.clusters) {
      expect(registry.byCluster(cluster.id).length, cluster.id).toBeGreaterThan(0);
    }
  });

  it("has no content left in content/_draft/", () => {
    // The draft config became agent.config.ts in C-2 (#9); the folder is gone, so the glob and
    // check:content have nothing of the sort to skip.
    expect(registry.items.some((item) => item.id.includes("draft"))).toBe(false);
  });
});
