import type { LayoutNode, LayoutNodeKind } from "@/lib/graph/layout";

// What every node element in the world carries, in one place, so spec 02 section 2's table has one
// implementation and a node cannot be rendered without its id, its kind or its accessible name.
//
// The node's role is `group` and its accessible name is its **URI, exactly** — `tool://adr-retriever`
// rather than the label — because the anatomy contract of `docs/design/BRIEF.md` section 7.3 fixes
// both and spec 08 section 5.1 matches a board element to a page element by those two values.

export type NodeAttributes = {
  readonly role: "group";
  readonly "aria-label": string;
  readonly "data-node-id": string;
  readonly "data-kind": LayoutNodeKind;
  readonly tabIndex: 0;
};

export function nodeAttributes(node: LayoutNode): NodeAttributes {
  return {
    role: "group",
    "aria-label": node.uri,
    "data-node-id": node.id,
    "data-kind": node.kind,
    // Every node is in the tab order, in the world's own reading order: the agent, then memory and
    // its items, the tools, the evaluator and its checks, the output, the registry, the protocols
    // (spec 07 section 5). `Cmd+K` jumps straight to the dock from anywhere, which is what keeps a
    // keyboard user from tabbing through the world to reach it.
    tabIndex: 0,
  };
}

/** The class of the `.ag-node--<kind>` variant, where the kind has one. */
export const NODE_VARIANT: Readonly<Partial<Record<LayoutNodeKind, string>>> = Object.freeze({
  agent: "ag-node--agent",
  memory: "ag-node--memory",
  tool: "ag-node--tool",
  evaluator: "ag-node--eval",
  output: "ag-node--output",
  registry: "ag-node--registry",
  protocol: "ag-node--protocol",
});
