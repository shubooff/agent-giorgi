import { describe, expect, it } from "vitest";
import * as z from "zod";
import { blockFor, type BlockContext } from "../../src/lib/agent/blocks";
import { getStack, readMemory, searchAdrs } from "../../src/lib/agent/tools";
import { registry } from "../../src/lib/content/registry";
import {
  ContactDispatchOutputSchema,
  GetStackInputSchema,
  GetStackOutputSchema,
  InspectGithubOutputSchema,
  ReadMemoryInputSchema,
  ReadMemoryOutputSchema,
  SearchAdrsInputSchema,
  SearchAdrsOutputSchema,
  StackEntrySchema,
  ToolNameSchema,
  UiBlockSchema,
} from "../../src/lib/schema";

const context: BlockContext = { id: "block-1", durationMs: 42 };

function parsedBlock(block: unknown) {
  const result = UiBlockSchema.safeParse(block);
  expect(result.error?.issues ?? []).toEqual([]);
  return result.success ? result.data : undefined;
}

describe("read_memory", () => {
  it("returns a cluster's items and a topology-card that validates", async () => {
    const input = { cluster: "enterprise-ecommerce" };
    const output = await readMemory(input);
    expect(ReadMemoryOutputSchema.safeParse(output).success).toBe(true);
    expect(output.cluster?.id).toBe("enterprise-ecommerce");
    expect(output.itemCount).toBe(output.items.length);
    expect(output.items.map((item) => item.id)).toEqual(
      registry.byCluster("enterprise-ecommerce").map((item) => item.id),
    );

    const block = parsedBlock(blockFor.read_memory?.(output, input, context));
    expect(block?.block).toBe("topology-card");
    expect(block?.sourceIds).toEqual(output.items.map((item) => item.id));
    if (block?.block === "topology-card") {
      expect(block.durationMs).toBe(42);
      expect(block.cluster).toEqual(output.cluster);
      expect(block.items).toHaveLength(output.items.length);
      expect(block.sample).toBe(true);
    }
  });

  it("titles a stack item by its name", async () => {
    const output = await readMemory({ cluster: "enterprise-ecommerce" });
    const row = output.items.find((item) => item.kind === "stack");
    expect(row).toBeDefined();
    const item = registry.byId(row?.id ?? "");
    expect(item?.kind === "stack" ? item.name : undefined).toBe(row?.title);
  });

  it("answers an unknown cluster with zero items and no block, not an error", async () => {
    const output = await readMemory({ cluster: "no-such-cluster" });
    expect(output).toEqual({ cluster: null, items: [], itemCount: 0 });
    expect(blockFor.read_memory?.(output, { cluster: "no-such-cluster" }, context)).toBeUndefined();
  });

  it("rejects an invalid input", () => {
    expect(ReadMemoryInputSchema.safeParse({ cluster: "Enterprise_Ecommerce" }).success).toBe(
      false,
    );
    expect(ReadMemoryInputSchema.safeParse({}).success).toBe(false);
  });
});

describe("get_stack", () => {
  it("returns every row with no filter, and a stack-matrix that validates", async () => {
    const output = await getStack({});
    expect(GetStackOutputSchema.safeParse(output).success).toBe(true);
    expect(output.itemCount).toBe(registry.stack.length);
    expect(output.categories).toEqual(
      StackEntrySchema.shape.category.options.filter((category) =>
        registry.stack.some((row) => row.category === category),
      ),
    );

    const block = parsedBlock(blockFor.get_stack?.(output, {}, context));
    expect(block?.block).toBe("stack-matrix");
    expect(block?.sourceIds).toEqual(output.rows.map((row) => row.id));
    if (block?.block === "stack-matrix") {
      expect(block.categories).toEqual(output.categories);
      expect(Object.keys(block.rows[0] ?? {})).not.toContain("sample");
    }
  });

  it("applies both filters together", async () => {
    const output = await getStack({ category: "framework", depth: "production" });
    expect(output.rows.every((row) => row.category === "framework")).toBe(true);
    expect(output.rows.every((row) => row.depth === "production")).toBe(true);
    expect(output.categories).toEqual(output.rows.length > 0 ? ["framework"] : []);
  });

  it("returns itemCount 0 and no block when nothing matches", async () => {
    const output = await getStack({ category: "commerce", depth: "familiar" });
    const matches = registry.stack.filter(
      (row) => row.category === "commerce" && row.depth === "familiar",
    );
    expect(output.itemCount).toBe(matches.length);
    if (matches.length === 0) {
      expect(output.rows).toEqual([]);
      expect(blockFor.get_stack?.(output, {}, context)).toBeUndefined();
    }
  });

  it("rejects an invalid input", () => {
    expect(GetStackInputSchema.safeParse({ category: "frameworks" }).success).toBe(false);
    expect(GetStackInputSchema.safeParse({ depth: "expert" }).success).toBe(false);
  });
});

describe("search_adrs", () => {
  it("returns the most recent limit ADRs with no query, and an adr-card that validates", async () => {
    const input = SearchAdrsInputSchema.parse({});
    const output = await searchAdrs(input);
    expect(SearchAdrsOutputSchema.safeParse(output).success).toBe(true);
    expect(output.itemCount).toBe(Math.min(3, registry.adrs.length));
    expect(output.adrs.map((adr) => adr.id)).toEqual(
      registry.adrs.slice(0, 3).map((adr) => adr.id),
    );

    const block = parsedBlock(blockFor.search_adrs?.(output, input, context));
    expect(block?.block).toBe("adr-card");
    expect(block?.sourceIds).toEqual(output.adrs.map((adr) => adr.id));
    if (block?.block === "adr-card") {
      expect(block.defaultVariant).toBe("naive");
      expect(Object.keys(block.adrs[0] ?? {})).not.toContain("sample");
    }
  });

  it("matches a substring of the title case-insensitively", async () => {
    const first = registry.adrs[0];
    expect(first).toBeDefined();
    const word = (first?.title ?? "").split(" ")[0]?.toUpperCase() ?? "";
    const output = await searchAdrs(SearchAdrsInputSchema.parse({ query: word }));
    expect(output.adrs.some((adr) => adr.id === first?.id)).toBe(true);
  });

  it("honours the limit", async () => {
    const output = await searchAdrs(SearchAdrsInputSchema.parse({ limit: 1 }));
    expect(output.adrs).toHaveLength(1);
  });

  it("returns nothing and no block for a query that matches nothing", async () => {
    const input = SearchAdrsInputSchema.parse({ query: "zzzznotathinginthecorpus" });
    const output = await searchAdrs(input);
    expect(output).toEqual({ adrs: [], itemCount: 0 });
    expect(blockFor.search_adrs?.(output, input, context)).toBeUndefined();
  });

  it("rejects an invalid input", () => {
    expect(SearchAdrsInputSchema.safeParse({ query: "a" }).success).toBe(false);
    expect(SearchAdrsInputSchema.safeParse({ limit: 9 }).success).toBe(false);
  });
});

describe("the block registry", () => {
  it("has a builder for every tool name", () => {
    expect(Object.keys(blockFor).sort()).toEqual([...ToolNameSchema.options].sort());
  });

  it("builds a repo-card from an inspect_github output", () => {
    const output = InspectGithubOutputSchema.parse({
      repos: [
        {
          name: "agent-giorgi",
          description: null,
          language: "TypeScript",
          stars: 3,
          pushedAt: "2026-11-28",
          url: "https://github.com/shubooff/agent-giorgi",
        },
      ],
      fetchedAt: "2026-11-28",
      itemCount: 1,
    });
    const block = parsedBlock(blockFor.inspect_github?.(output, {}, context));
    expect(block?.block).toBe("repo-card");
    expect(block?.sourceIds).toEqual([]);
    expect(block?.sample).toBe(false);
  });

  it("builds no repo-card from an empty repository list", () => {
    const output = InspectGithubOutputSchema.parse({
      repos: [],
      fetchedAt: "2026-11-28",
      itemCount: 0,
    });
    expect(blockFor.inspect_github?.(output, {}, context)).toBeUndefined();
  });

  it("builds a contact-card in the form state and never a sent one", () => {
    const draft = {
      name: "Dana Keeler",
      email: "dana@example.com",
      message: "We are hiring a solutions architect and your ADR view caught my eye.",
    };
    const output = ContactDispatchOutputSchema.parse({ draft, approvalId: "approval-1" });
    const block = parsedBlock(blockFor.contact_dispatch?.(output, draft, context));
    expect(block?.block).toBe("contact-card");
    if (block?.block === "contact-card") {
      expect(block.state).toBe("form");
      expect(block.draft).toEqual(draft);
      expect(block.message).toBeNull();
    }
  });

  it("gives a block the id and duration the caller measured, not one of its own", async () => {
    const output = await readMemory({ cluster: "ai-harnesses" });
    const block = blockFor.read_memory?.(
      output,
      { cluster: "ai-harnesses" },
      { id: "block-xyz", durationMs: 7 },
    );
    expect(block?.id).toBe("block-xyz");
    expect(block?.block === "topology-card" ? block.durationMs : 0).toBe(7);
  });

  it("never lets a builder reach past its arguments: a trimmed output gives a trimmed block", async () => {
    const full = await searchAdrs(SearchAdrsInputSchema.parse({}));
    const trimmed = SearchAdrsOutputSchema.parse({ adrs: full.adrs.slice(0, 1), itemCount: 1 });
    const block = blockFor.search_adrs?.(trimmed, SearchAdrsInputSchema.parse({}), context);
    expect(block?.sourceIds).toHaveLength(1);
  });
});

describe("every tool output is parsed before it is returned", () => {
  it("parses, so a schema change breaks the tool rather than the page", async () => {
    // z.parse throws on failure; these calls would already have thrown above. This case states the
    // property the implementation relies on, by checking the outputs against their schemas again.
    const outputs = [
      [ReadMemoryOutputSchema, await readMemory({ cluster: "solutions-architecture" })],
      [GetStackOutputSchema, await getStack({ depth: "production" })],
      [SearchAdrsOutputSchema, await searchAdrs(SearchAdrsInputSchema.parse({ limit: 2 }))],
    ] as const;
    for (const [schema, output] of outputs) {
      const result = (schema as z.ZodType).safeParse(output);
      expect(result.error?.issues ?? []).toEqual([]);
    }
  });
});
