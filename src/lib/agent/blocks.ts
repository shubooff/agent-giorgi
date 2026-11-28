import type {
  Adr,
  CodeCompareBlock,
  SequenceDiagramBlock,
  ToolInput,
  ToolName,
  ToolOutput,
  UiBlock,
} from "@/lib/schema";

// What the caller measures rather than the tool: the block's id, unique within a run, and the
// duration the measured wrapper recorded (spec 01, section 4).
export interface BlockContext {
  readonly id: string;
  readonly durationMs: number;
}

type BlockBuilder<K extends ToolName> = (
  output: ToolOutput<K>,
  input: ToolInput<K>,
  context: BlockContext,
) => UiBlock | undefined;

// One map, tool name to builder. Every builder is pure: it reads only its arguments, never the
// registry, so a block cannot contain anything the tool did not return (D-003, rule 14). An empty
// result produces no block, and the caller then emits no `block` event.
export const blockFor: { [K in ToolName]?: BlockBuilder<K> } = {
  read_memory: (output, _input, context) => {
    if (output.cluster === null || output.items.length === 0) return undefined;
    return {
      block: "topology-card",
      id: context.id,
      sourceIds: output.items.map((item) => item.id),
      sample: output.items.some((item) => item.sample),
      cluster: output.cluster,
      items: output.items.map((item) => ({ id: item.id, kind: item.kind, title: item.title })),
      durationMs: context.durationMs,
    };
  },

  get_stack: (output, _input, context) => {
    if (output.rows.length === 0) return undefined;
    return {
      block: "stack-matrix",
      id: context.id,
      sourceIds: output.rows.map((row) => row.id),
      sample: output.rows.some((row) => row.sample),
      rows: output.rows.map(({ sample: _sample, ...row }) => row),
      categories: output.categories,
    };
  },

  search_adrs: (output, _input, context) => {
    if (output.adrs.length === 0) return undefined;
    return {
      block: "adr-card",
      id: context.id,
      sourceIds: output.adrs.map((adr) => adr.id),
      sample: output.adrs.some((adr) => adr.sample),
      adrs: output.adrs.map(({ sample: _sample, ...adr }) => adr),
      // The toggle starts on the obvious answer, so the enterprise one reads as a choice.
      defaultVariant: "naive",
    };
  },

  inspect_github: (output, _input, context) => {
    if (output.repos.length === 0) return undefined;
    return {
      block: "repo-card",
      id: context.id,
      // Repositories are not content items, so nothing here is grounded in content and nothing is
      // a sample.
      sourceIds: [],
      sample: false,
      repos: output.repos,
      fetchedAt: output.fetchedAt,
    };
  },

  contact_dispatch: (output, _input, context) => ({
    block: "contact-card",
    id: context.id,
    sourceIds: [],
    sample: false,
    // The tool only ever produces the form. The client produces 'awaiting-approval', 'sent' and
    // 'failed' as the human decides (D-018, spec 03 section 5).
    state: "form",
    draft: output.draft,
    message: null,
  }),
};

// The two version 2 blocks (spec 11 §7). They are **not** entries in `blockFor`, because that map
// is keyed by tool and `search_adrs` already owns `adr-card`: one tool, one block. They are pure
// functions over one ADR instead, so the same rule holds — a block contains only what was handed
// in — and R-7 can call them from wherever it decides the two blocks are emitted, once
// `search_adrs`'s output carries `sequence` and `code`.
//
// Both return `undefined` when the decision does not hold the data, which is the same answer an
// empty tool result already gives: no block, and no `block` event.

export function sequenceBlockFor(
  adr: Adr,
  context: BlockContext,
): SequenceDiagramBlock | undefined {
  if (adr.sequence === undefined) return undefined;
  return {
    block: "sequence-diagram",
    id: context.id,
    sourceIds: [adr.id],
    sample: adr.sample,
    title: adr.sequence.title,
    lanes: adr.sequence.lanes,
    steps: adr.sequence.steps,
  };
}

export function codeCompareBlockFor(adr: Adr, context: BlockContext): CodeCompareBlock | undefined {
  const naive = adr.naive.code;
  const enterprise = adr.enterprise.code;
  if (naive === undefined || enterprise === undefined || adr.codeLanguage === undefined) {
    return undefined;
  }
  return {
    block: "code-compare",
    id: context.id,
    sourceIds: [adr.id],
    sample: adr.sample,
    title: adr.title,
    language: adr.codeLanguage,
    naive: { label: adr.naive.label, code: naive },
    enterprise: { label: adr.enterprise.label, code: enterprise },
  };
}
