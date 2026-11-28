import { toolSchemas, type ToolName } from "@/lib/schema";

// What a tool's typed output means to the run: the ids it returned, how many items it returned, and
// one line a human can read. The adapter puts all three on the `tool-result` event and the
// evaluator reads the ids back out of the ledger, so the set the grounding check compares against
// is the same set the interface lit up (rule 3, D-019).
//
// Each reader parses the output with the tool's own schema first. The ledger holds `unknown`,
// because a tool's `execute` is where the type ends; re-parsing here is what rule 1 asks of a
// boundary and what the evaluator's `schema` check reports on.

export type ResultFacts = {
  readonly summary: string;
  readonly itemCount: number;
  readonly sourceIds: readonly string[];
};

export function resultFacts(tool: ToolName, output: unknown): ResultFacts | null {
  switch (tool) {
    case "read_memory": {
      const parsed = toolSchemas.read_memory.output.safeParse(output);
      if (!parsed.success) return null;
      const { cluster, items, itemCount } = parsed.data;
      return {
        summary:
          cluster === null ? "no such cluster" : `${String(itemCount)} items in ${cluster.label}`,
        itemCount,
        sourceIds: items.map((item) => item.id),
      };
    }
    case "get_stack": {
      const parsed = toolSchemas.get_stack.output.safeParse(output);
      if (!parsed.success) return null;
      const { rows, itemCount } = parsed.data;
      return {
        summary: `${String(itemCount)} stack rows`,
        itemCount,
        sourceIds: rows.map((row) => row.id),
      };
    }
    case "search_adrs": {
      const parsed = toolSchemas.search_adrs.output.safeParse(output);
      if (!parsed.success) return null;
      const { adrs, itemCount } = parsed.data;
      return {
        summary: `${String(itemCount)} decision records`,
        itemCount,
        sourceIds: adrs.map((adr) => adr.id),
      };
    }
    case "inspect_github": {
      const parsed = toolSchemas.inspect_github.output.safeParse(output);
      if (!parsed.success) return null;
      const { itemCount } = parsed.data;
      // Repositories are not content items, so nothing here grounds a citation (blocks.ts says the
      // same of the block it builds).
      return { summary: `${String(itemCount)} repositories`, itemCount, sourceIds: [] };
    }
    case "contact_dispatch": {
      const parsed = toolSchemas.contact_dispatch.output.safeParse(output);
      if (!parsed.success) return null;
      // Never reaches a `tool-result` event (D-018); the adapter raises an `approval-request`
      // instead. The facts exist so the evaluator can say the draft parsed.
      return { summary: "one draft awaiting approval", itemCount: 1, sourceIds: [] };
    }
  }
}
