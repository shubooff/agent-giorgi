import { describe, expect, it } from "vitest";
import * as z from "zod";
import {
  AdrCardBlockSchema,
  AdrCardRowSchema,
  AdrSchema,
  AdrVariantSchema,
  AgentConfigSchema,
  AgentEventSchema,
  AgentLinkSchema,
  AgentPhaseSchema,
  ApprovalRequestEventSchema,
  ApprovalResponseEventSchema,
  BlockEventSchema,
  CaseStudySchema,
  ContactCardBlockSchema,
  ContactDispatchInputSchema,
  ContactDispatchOutputSchema,
  ContactDraftSchema,
  ContentItemSchema,
  ContentKindSchema,
  EvalCheckSchema,
  EvalResultEventSchema,
  EvalVerdictSchema,
  EvaluatorStatusSchema,
  FeaturedQuerySchema,
  GetStackInputSchema,
  GetStackOutputSchema,
  GraphEdgeSchema,
  GraphNodeSchema,
  IdSchema,
  InspectGithubInputSchema,
  InspectGithubOutputSchema,
  MemoryStatusSchema,
  NodeKindSchema,
  ReadMemoryInputSchema,
  ReadMemoryOutputSchema,
  RepoCardBlockSchema,
  RepoSchema,
  RunErrorEventSchema,
  RunFinishEventSchema,
  RunStartEventSchema,
  SampleSchema,
  SearchAdrsInputSchema,
  SearchAdrsOutputSchema,
  SlugSchema,
  StackEntrySchema,
  StackMatrixBlockSchema,
  StackMatrixRowSchema,
  SynthesisStartEventSchema,
  TextDeltaEventSchema,
  ToolCallEventSchema,
  ToolErrorEventSchema,
  ToolNameSchema,
  ToolResultEventSchema,
  ToolStatusSchema,
  TopologyCardBlockSchema,
  TopologyClusterSchema,
  TopologyItemSchema,
  TraceSchema,
  UiBlockSchema,
  UriSchema,
  UsageSchema,
  toolSchemas,
} from "../../src/lib/schema";
import type { AgentConfig, EvaluatorStatus, MemoryStatus, Trace } from "../../src/lib/schema";

const variant = {
  label: "Naive",
  summary: "Put the catalogue in one table and query it directly.",
  bullets: ["One schema", "No cache"],
  cost: "Every list page reads the write database.",
};

const adr = {
  kind: "adr" as const,
  id: "adr-catalogue-read-model",
  title: "Separate the catalogue read model",
  date: "2026-03-04",
  status: "accepted" as const,
  context: "Catalogue reads and writes grew apart.",
  naive: variant,
  enterprise: { ...variant, label: "Enterprise" },
  consequences: ["A projection has to be rebuilt on deploy."],
  clusterIds: ["enterprise-ecommerce"],
};

const caseStudy = {
  kind: "case-study" as const,
  id: "cs-replatform",
  title: "Replatform a B2B catalogue",
  period: { from: "2024-01-01", to: null },
  role: "Solutions Architect",
  client: null,
  problem: "The monolith could not take another market.",
  approach: ["Split the catalogue read path first."],
  clusterIds: ["enterprise-ecommerce"],
  sample: true,
};

const stackEntry = {
  kind: "stack" as const,
  id: "nextjs",
  name: "Next.js",
  category: "framework" as const,
  depth: "production" as const,
  since: "2019",
  note: "App Router, server components, the edge where it earns it.",
  clusterIds: ["ai-harnesses"],
  sample: true,
};

const draft = {
  name: "Dana Keeler",
  email: "dana@example.com",
  message: "We are hiring a solutions architect and your ADR view caught my eye.",
};

const adrRow = {
  id: adr.id,
  title: adr.title,
  date: adr.date,
  status: adr.status,
  context: adr.context,
  naive: variant,
  enterprise: { ...variant, label: "Enterprise" },
  consequences: adr.consequences,
};

const stackRow = {
  id: stackEntry.id,
  name: stackEntry.name,
  category: stackEntry.category,
  depth: stackEntry.depth,
  since: stackEntry.since,
  note: stackEntry.note,
};

const cluster = {
  id: "enterprise-ecommerce",
  label: "Enterprise e-commerce",
  caption: "Catalogue, pricing and order flows at scale",
};

const topologyItem = { id: adr.id, kind: "adr" as const, title: adr.title };

const repo = {
  name: "agent-giorgi",
  description: null,
  language: "TypeScript",
  stars: 3,
  pushedAt: "2026-11-28",
  url: "https://github.com/shubooff/agent-giorgi",
};

const blockBase = { id: "b1", sourceIds: [adr.id], sample: true };

const usage = { inputTokens: 1200, outputTokens: 340, steps: 2, finishReason: "stop" };

const checks = [
  { name: "schema" as const, pass: true, detail: "3 outputs and 1 block re-parsed" },
  { name: "grounding" as const, pass: true, detail: "cited adr-catalogue-read-model" },
  { name: "tool-use" as const, pass: true, detail: "2 tool results" },
  { name: "completion" as const, pass: true, detail: "stop, 2 of 4 steps, 340 of 900 tokens" },
];

function validConfig(): AgentConfig {
  return {
    identity: {
      uri: "agent://giorgi-shubitidze",
      name: "Giorgi Shubitidze",
      role: "Senior Solutions Architect",
      summary: "Builds commerce platforms that survive their own growth.",
      location: "Tbilisi",
      sample: true,
    },
    links: [{ label: "GitHub", href: "https://github.com/shubooff", kind: "github" }],
    model: { id: "claude-haiku-5-5", maxOutputTokens: 900, maxSteps: 4, maxPromptChars: 300 },
    graph: {
      nodes: [
        {
          uri: "agent://giorgi-shubitidze",
          slug: "agent",
          kind: "agent",
          label: "giorgi-shubitidze",
          caption: "Solutions architect",
          order: 0,
        },
        {
          uri: "memory://enterprise-ecommerce",
          slug: "memory_enterprise_ecommerce",
          kind: "memory",
          label: "enterprise-ecommerce",
          caption: "Catalogue and order flows",
          cluster: "enterprise-ecommerce",
          order: 0,
        },
        {
          uri: "memory://solutions-architecture",
          slug: "memory_solutions_architecture",
          kind: "memory",
          label: "solutions-architecture",
          caption: "Decision records",
          cluster: "solutions-architecture",
          order: 1,
        },
        {
          uri: "memory://ai-harnesses",
          slug: "memory_ai_harnesses",
          kind: "memory",
          label: "ai-harnesses",
          caption: "Agent harnesses",
          cluster: "ai-harnesses",
          order: 2,
        },
        {
          uri: "tool://nextjs-stack",
          slug: "tool_nextjs_stack",
          kind: "tool",
          label: "nextjs-stack",
          caption: "Returns the stack matrix",
          tool: "get_stack",
          order: 0,
        },
        {
          uri: "tool://adr-retriever",
          slug: "tool_adr_retriever",
          kind: "tool",
          label: "adr-retriever",
          caption: "Searches the decision records",
          tool: "search_adrs",
          order: 1,
        },
        {
          uri: "tool://github-inspector",
          slug: "tool_github_inspector",
          kind: "tool",
          label: "github-inspector",
          caption: "Reads public repositories",
          tool: "inspect_github",
          order: 2,
        },
        {
          uri: "tool://contact-dispatch",
          slug: "tool_contact_dispatch",
          kind: "tool",
          label: "contact-dispatch",
          caption: "Prepares a message for approval",
          tool: "contact_dispatch",
          order: 3,
        },
        {
          uri: "eval://engineering-standards",
          slug: "eval_engineering_standards",
          kind: "evaluator",
          label: "engineering-standards",
          caption: "Four checks over the run",
          order: 0,
        },
      ],
      edges: [
        { id: "agent_memory_enterprise", from: "agent", to: "memory_enterprise_ecommerce" },
        { id: "agent_memory_solutions", from: "agent", to: "memory_solutions_architecture" },
        { id: "agent_memory_harnesses", from: "agent", to: "memory_ai_harnesses" },
        { id: "agent_tool_stack", from: "agent", to: "tool_nextjs_stack" },
        { id: "agent_tool_adrs", from: "agent", to: "tool_adr_retriever" },
        { id: "agent_tool_github", from: "agent", to: "tool_github_inspector" },
        { id: "agent_tool_contact", from: "agent", to: "tool_contact_dispatch" },
        { id: "agent_evaluator", from: "agent", to: "eval_engineering_standards" },
      ],
    },
    featuredQueries: [
      {
        id: "adr-run",
        chip: "How do you decide?",
        prompt: "How do you decide between the obvious answer and the one that scales?",
        kind: "trace",
      },
      {
        id: "contact-run",
        chip: "Reach Giorgi",
        prompt: "I would like to hire you.",
        kind: "contact",
      },
    ],
    protocols: [
      {
        id: "mcp",
        label: "MCP server",
        address: "mcp://api/mcp",
        caption: "The read tools over Streamable HTTP",
        snippet: "claude mcp add --transport http agent-giorgi <origin>/api/mcp",
      },
    ],
    features: { livePrompts: false, mcp: true, githubTool: true, idleHeartbeat: true },
  };
}

function validTrace(): Trace {
  return {
    queryId: "adr-run",
    recordedAt: "2026-11-28",
    model: "claude-haiku-5-5",
    prompt: "How do you decide between the obvious answer and the one that scales?",
    events: [
      {
        type: "run-start",
        seq: 0,
        atMs: 0,
        runId: "r1",
        mode: "replay",
        prompt: "How do you decide between the obvious answer and the one that scales?",
        queryId: "adr-run",
      },
      {
        type: "tool-call",
        seq: 1,
        atMs: 40,
        callId: "c1",
        nodeSlug: "tool_adr_retriever",
        tool: "search_adrs",
        input: { limit: 2 },
      },
      {
        type: "tool-result",
        seq: 2,
        atMs: 160,
        callId: "c1",
        nodeSlug: "tool_adr_retriever",
        summary: "2 decision records",
        durationMs: 120,
        itemCount: 2,
        sourceIds: [adr.id],
      },
      { type: "run-finish", seq: 3, atMs: 900, usage, totalMs: 900 },
    ],
  };
}

interface Pair {
  readonly name: string;
  readonly schema: z.ZodType;
  readonly valid: unknown;
  readonly invalid: unknown;
}

const pairs: readonly Pair[] = [
  { name: "IdSchema", schema: IdSchema, valid: "adr-001", invalid: "ADR_001" },
  { name: "SlugSchema", schema: SlugSchema, valid: "read_memory", invalid: "read-memory" },
  { name: "UriSchema", schema: UriSchema, valid: "memory://ai-harnesses", invalid: "http://x" },
  { name: "NodeKindSchema", schema: NodeKindSchema, valid: "memory", invalid: "cluster" },
  { name: "SampleSchema", schema: SampleSchema, valid: true, invalid: "true" },
  { name: "MemoryStatusSchema", schema: MemoryStatusSchema, valid: "active", invalid: "denied" },
  {
    name: "ToolStatusSchema",
    schema: ToolStatusSchema,
    valid: "awaiting-approval",
    invalid: "verified",
  },
  {
    name: "EvaluatorStatusSchema",
    schema: EvaluatorStatusSchema,
    valid: "ungrounded",
    invalid: "done",
  },
  {
    name: "AgentPhaseSchema",
    schema: AgentPhaseSchema,
    valid: "AWAITING_APPROVAL",
    invalid: "awaiting",
  },
  { name: "ContentKindSchema", schema: ContentKindSchema, valid: "case-study", invalid: "adrs" },
  { name: "ToolNameSchema", schema: ToolNameSchema, valid: "read_memory", invalid: "readMemory" },

  {
    name: "GraphNodeSchema",
    schema: GraphNodeSchema,
    valid: validConfig().graph.nodes[1],
    invalid: { ...validConfig().graph.nodes[1], order: -1 },
  },
  {
    name: "GraphEdgeSchema",
    schema: GraphEdgeSchema,
    valid: { id: "e1", from: "agent", to: "tool_nextjs_stack" },
    invalid: { id: "e1", from: "agent" },
  },
  {
    name: "FeaturedQuerySchema",
    schema: FeaturedQuerySchema,
    valid: validConfig().featuredQueries[0],
    invalid: { ...validConfig().featuredQueries[0], kind: "replay" },
  },
  {
    name: "AgentLinkSchema",
    schema: AgentLinkSchema,
    valid: { label: "GitHub", href: "https://github.com/shubooff", kind: "github" },
    invalid: { label: "GitHub", href: "shubooff", kind: "github" },
  },
  { name: "AgentConfigSchema", schema: AgentConfigSchema, valid: validConfig(), invalid: {} },

  {
    name: "AdrVariantSchema",
    schema: AdrVariantSchema,
    valid: variant,
    invalid: { ...variant, bullets: [] },
  },
  {
    name: "AdrSchema",
    schema: AdrSchema,
    valid: { ...adr, sample: true },
    invalid: { ...adr, sample: true, date: "04-03-2026" },
  },
  {
    name: "CaseStudySchema",
    schema: CaseStudySchema,
    valid: caseStudy,
    invalid: { ...caseStudy, clusterIds: [] },
  },
  {
    name: "StackEntrySchema",
    schema: StackEntrySchema,
    valid: stackEntry,
    invalid: { ...stackEntry, since: "19" },
  },
  {
    name: "ContentItemSchema",
    schema: ContentItemSchema,
    valid: stackEntry,
    invalid: { ...stackEntry, kind: "tool" },
  },

  {
    name: "ContactDraftSchema",
    schema: ContactDraftSchema,
    valid: draft,
    invalid: { ...draft, email: "dana(at)example.com" },
  },
  {
    name: "AdrCardRowSchema",
    schema: AdrCardRowSchema,
    valid: adrRow,
    invalid: { ...adrRow, status: "draft" },
  },
  {
    name: "StackMatrixRowSchema",
    schema: StackMatrixRowSchema,
    valid: stackRow,
    invalid: { ...stackRow, category: "frameworks" },
  },
  {
    name: "TopologyClusterSchema",
    schema: TopologyClusterSchema,
    valid: cluster,
    invalid: { ...cluster, caption: "" },
  },
  {
    name: "TopologyItemSchema",
    schema: TopologyItemSchema,
    valid: topologyItem,
    invalid: { ...topologyItem, kind: "adr-card" },
  },
  { name: "RepoSchema", schema: RepoSchema, valid: repo, invalid: { ...repo, stars: -1 } },
  {
    name: "AdrCardBlockSchema",
    schema: AdrCardBlockSchema,
    valid: { block: "adr-card", ...blockBase, adrs: [adrRow], defaultVariant: "naive" },
    invalid: { block: "adr-card", ...blockBase, adrs: [], defaultVariant: "naive" },
  },
  {
    name: "StackMatrixBlockSchema",
    schema: StackMatrixBlockSchema,
    valid: {
      block: "stack-matrix",
      ...blockBase,
      sourceIds: [stackEntry.id],
      rows: [stackRow],
      categories: ["framework"],
    },
    invalid: {
      block: "stack-matrix",
      ...blockBase,
      rows: [stackRow],
      categories: [],
    },
  },
  {
    name: "TopologyCardBlockSchema",
    schema: TopologyCardBlockSchema,
    valid: {
      block: "topology-card",
      ...blockBase,
      cluster,
      items: [topologyItem],
      durationMs: 18,
    },
    invalid: {
      block: "topology-card",
      ...blockBase,
      cluster,
      items: [topologyItem],
      durationMs: 18.5,
    },
  },
  {
    name: "RepoCardBlockSchema",
    schema: RepoCardBlockSchema,
    valid: {
      block: "repo-card",
      ...blockBase,
      sourceIds: [],
      repos: [repo],
      fetchedAt: "2026-11-28",
    },
    invalid: {
      block: "repo-card",
      ...blockBase,
      repos: [repo],
      fetchedAt: "2026-11-28T10:00:00Z",
    },
  },
  {
    name: "ContactCardBlockSchema",
    schema: ContactCardBlockSchema,
    valid: {
      block: "contact-card",
      ...blockBase,
      sourceIds: [],
      state: "form",
      draft,
      message: null,
    },
    invalid: { block: "contact-card", ...blockBase, state: "sending", draft, message: null },
  },
  {
    name: "UiBlockSchema",
    schema: UiBlockSchema,
    valid: { block: "adr-card", ...blockBase, adrs: [adrRow], defaultVariant: "enterprise" },
    invalid: { block: "unknown-card", ...blockBase },
  },

  {
    name: "EvalCheckSchema",
    schema: EvalCheckSchema,
    valid: checks[0],
    invalid: { name: "budget", pass: true, detail: "x" },
  },
  { name: "EvalVerdictSchema", schema: EvalVerdictSchema, valid: "verified", invalid: "idle" },
  { name: "UsageSchema", schema: UsageSchema, valid: usage, invalid: { ...usage, steps: null } },
  {
    name: "RunStartEventSchema",
    schema: RunStartEventSchema,
    valid: validTrace().events[0],
    invalid: { ...validTrace().events[0], mode: "recorded" },
  },
  {
    name: "ToolCallEventSchema",
    schema: ToolCallEventSchema,
    valid: validTrace().events[1],
    invalid: { ...validTrace().events[1], nodeSlug: "tool-adr-retriever" },
  },
  {
    name: "ToolResultEventSchema",
    schema: ToolResultEventSchema,
    valid: validTrace().events[2],
    invalid: { ...validTrace().events[2], summary: "" },
  },
  {
    name: "ToolErrorEventSchema",
    schema: ToolErrorEventSchema,
    valid: {
      type: "tool-error",
      seq: 2,
      atMs: 90,
      callId: "c1",
      nodeSlug: "tool_github_inspector",
      message: "GitHub replied 403",
    },
    invalid: {
      type: "tool-error",
      seq: 2,
      atMs: 90,
      callId: "c1",
      nodeSlug: "tool_github_inspector",
    },
  },
  {
    name: "ApprovalRequestEventSchema",
    schema: ApprovalRequestEventSchema,
    valid: {
      type: "approval-request",
      seq: 3,
      atMs: 300,
      callId: "c1",
      nodeSlug: "tool_contact_dispatch",
      approvalId: "a1",
      draft,
    },
    invalid: {
      type: "approval-request",
      seq: 3,
      atMs: 300,
      callId: "c1",
      nodeSlug: "tool_contact_dispatch",
      approvalId: "a1",
      draft: { ...draft, message: "too short" },
    },
  },
  {
    name: "ApprovalResponseEventSchema",
    schema: ApprovalResponseEventSchema,
    valid: {
      type: "approval-response",
      seq: 6,
      atMs: 9000,
      callId: "c1",
      approvalId: "a1",
      approved: true,
    },
    invalid: {
      type: "approval-response",
      seq: 6,
      atMs: 9000,
      callId: "c1",
      approvalId: "a1",
      approved: "yes",
    },
  },
  {
    name: "SynthesisStartEventSchema",
    schema: SynthesisStartEventSchema,
    valid: { type: "synthesis-start", seq: 3, atMs: 200 },
    invalid: { type: "synthesis-start", seq: 3, atMs: 200, text: "" },
  },
  {
    name: "TextDeltaEventSchema",
    schema: TextDeltaEventSchema,
    valid: { type: "text-delta", seq: 4, atMs: 220, text: "" },
    invalid: { type: "text-delta", seq: 4, atMs: -1, text: "" },
  },
  {
    name: "BlockEventSchema",
    schema: BlockEventSchema,
    valid: {
      type: "block",
      seq: 4,
      atMs: 240,
      block: { block: "adr-card", ...blockBase, adrs: [adrRow], defaultVariant: "naive" },
    },
    invalid: { type: "block", seq: 4, atMs: 240, block: { block: "adr-card", ...blockBase } },
  },
  {
    name: "EvalResultEventSchema",
    schema: EvalResultEventSchema,
    valid: { type: "eval-result", seq: 5, atMs: 800, checks, verdict: "verified" },
    invalid: {
      type: "eval-result",
      seq: 5,
      atMs: 800,
      checks: checks.slice(0, 3),
      verdict: "verified",
    },
  },
  {
    name: "RunFinishEventSchema",
    schema: RunFinishEventSchema,
    valid: validTrace().events[3],
    invalid: { type: "run-finish", seq: 3, atMs: 900, usage, totalMs: -1 },
  },
  {
    name: "RunErrorEventSchema",
    schema: RunErrorEventSchema,
    valid: { type: "run-error", seq: 2, atMs: 50, message: "the model stream failed" },
    invalid: { type: "run-error", seq: 2, atMs: 50, message: "" },
  },
  {
    name: "AgentEventSchema",
    schema: AgentEventSchema,
    valid: validTrace().events[2],
    invalid: { type: "tool-finish", seq: 2, atMs: 50 },
  },
  {
    name: "TraceSchema",
    schema: TraceSchema,
    valid: validTrace(),
    invalid: { ...validTrace(), events: [] },
  },

  {
    name: "ReadMemoryInputSchema",
    schema: ReadMemoryInputSchema,
    valid: { cluster: "ai-harnesses" },
    invalid: { cluster: "AI Harnesses" },
  },
  {
    name: "ReadMemoryOutputSchema",
    schema: ReadMemoryOutputSchema,
    valid: { cluster, items: [{ ...topologyItem, sample: true }], itemCount: 1 },
    // A tool row carries `sample`; the block row it becomes does not (spec 01, section 4).
    invalid: { cluster, items: [topologyItem], itemCount: 1 },
  },
  {
    name: "GetStackInputSchema",
    schema: GetStackInputSchema,
    valid: { category: "framework" },
    invalid: { category: "framework", depth: "expert" },
  },
  {
    name: "GetStackOutputSchema",
    schema: GetStackOutputSchema,
    valid: { rows: [{ ...stackRow, sample: true }], itemCount: 1, categories: ["framework"] },
    invalid: { rows: [{ ...stackRow, sample: true }], itemCount: 1, categories: "framework" },
  },
  {
    name: "SearchAdrsInputSchema",
    schema: SearchAdrsInputSchema,
    valid: { query: "read model" },
    invalid: { query: "read model", limit: 9 },
  },
  {
    name: "SearchAdrsOutputSchema",
    schema: SearchAdrsOutputSchema,
    valid: { adrs: [{ ...adrRow, sample: true }], itemCount: 1 },
    invalid: { adrs: [{ ...adrRow, sample: true, id: "Adr" }], itemCount: 1 },
  },
  {
    name: "InspectGithubInputSchema",
    schema: InspectGithubInputSchema,
    valid: { repo: "agent-giorgi" },
    invalid: { repo: "shubooff/agent-giorgi" },
  },
  {
    name: "InspectGithubOutputSchema",
    schema: InspectGithubOutputSchema,
    valid: { repos: [repo], fetchedAt: "2026-11-28", itemCount: 1 },
    invalid: { repos: [repo], fetchedAt: "yesterday", itemCount: 1 },
  },
  {
    name: "ContactDispatchInputSchema",
    schema: ContactDispatchInputSchema,
    valid: draft,
    invalid: { ...draft, to: "someone@example.com" },
  },
  {
    name: "ContactDispatchOutputSchema",
    schema: ContactDispatchOutputSchema,
    valid: { draft, approvalId: "a1" },
    invalid: { draft, approvalId: "" },
  },
];

describe("src/lib/schema — every schema accepts a valid value and rejects an invalid one", () => {
  for (const { name, schema, valid, invalid } of pairs) {
    it(name, () => {
      const accepted = schema.safeParse(valid);
      expect(accepted.error?.issues ?? []).toEqual([]);
      expect(accepted.success).toBe(true);
      expect(schema.safeParse(invalid).success).toBe(false);
    });
  }
});

describe("AgentConfigSchema cross-field checks", () => {
  it("rejects two agent nodes", () => {
    const config = validConfig();
    const nodes = [...config.graph.nodes];
    nodes.push({ ...nodes[0]!, uri: "agent://second", slug: "agent_two" });
    const result = AgentConfigSchema.safeParse({ ...config, graph: { ...config.graph, nodes } });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("exactly one node of kind 'agent'");
  });

  it("rejects a memory node without a cluster", () => {
    const config = validConfig();
    const nodes = config.graph.nodes.map((node, index) =>
      index === 1 ? { ...node, cluster: undefined } : node,
    );
    const result = AgentConfigSchema.safeParse({ ...config, graph: { ...config.graph, nodes } });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("must have 'cluster'");
  });

  it("rejects a non-memory node that carries a cluster", () => {
    const config = validConfig();
    const nodes = config.graph.nodes.map((node, index) =>
      index === 4 ? { ...node, cluster: "ai-harnesses" } : node,
    );
    const result = AgentConfigSchema.safeParse({ ...config, graph: { ...config.graph, nodes } });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("only a node of the matching kind");
  });

  it("rejects two memory nodes sharing a cluster", () => {
    const config = validConfig();
    const nodes = config.graph.nodes.map((node, index) =>
      index === 2 ? { ...node, cluster: "enterprise-ecommerce" } : node,
    );
    const result = AgentConfigSchema.safeParse({ ...config, graph: { ...config.graph, nodes } });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("duplicate cluster 'enterprise-ecommerce'");
  });

  it("rejects two tool nodes sharing a tool", () => {
    const config = validConfig();
    const nodes = config.graph.nodes.map((node, index) =>
      index === 5 ? { ...node, tool: "get_stack" } : node,
    );
    const result = AgentConfigSchema.safeParse({ ...config, graph: { ...config.graph, nodes } });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("duplicate tool 'get_stack'");
  });

  it("rejects a duplicate node slug and a duplicate uri", () => {
    const config = validConfig();
    const nodes = config.graph.nodes.map((node, index) =>
      index === 3
        ? { ...node, slug: "memory_enterprise_ecommerce", uri: "memory://enterprise-ecommerce" }
        : node,
    );
    const result = AgentConfigSchema.safeParse({ ...config, graph: { ...config.graph, nodes } });
    expect(result.success).toBe(false);
    const message = z.prettifyError(result.error!);
    expect(message).toContain("duplicate node slug");
    expect(message).toContain("duplicate node uri");
  });

  it("rejects an edge to an unknown slug", () => {
    const config = validConfig();
    const edges = [...config.graph.edges, { id: "agent_nowhere", from: "agent", to: "nowhere" }];
    const result = AgentConfigSchema.safeParse({ ...config, graph: { ...config.graph, edges } });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("is not a node slug");
  });

  it("rejects a self-edge and a duplicate edge id", () => {
    const config = validConfig();
    const edges = [...config.graph.edges, { id: "agent_evaluator", from: "agent", to: "agent" }];
    const result = AgentConfigSchema.safeParse({ ...config, graph: { ...config.graph, edges } });
    expect(result.success).toBe(false);
    const message = z.prettifyError(result.error!);
    expect(message).toContain("self-edge");
    expect(message).toContain("duplicate edge id");
  });

  it("rejects two contact featured queries", () => {
    const config = validConfig();
    const featuredQueries = [
      ...config.featuredQueries,
      { id: "contact-two", chip: "Hire", prompt: "Hire Giorgi.", kind: "contact" as const },
    ];
    const result = AgentConfigSchema.safeParse({ ...config, featuredQueries });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("at most one featured query");
  });

  it("rejects maxSteps above four and maxPromptChars above 300 (D-007)", () => {
    const config = validConfig();
    const result = AgentConfigSchema.safeParse({
      ...config,
      model: { ...config.model, maxSteps: 5, maxPromptChars: 301 },
    });
    expect(result.success).toBe(false);
    const message = z.prettifyError(result.error!);
    expect(message).toContain("at most 4");
    expect(message).toContain("at most 300");
  });
});

describe("TraceSchema cross-field checks", () => {
  it("rejects a seq gap", () => {
    const trace = validTrace();
    const events = trace.events.map((event, index) => (index === 2 ? { ...event, seq: 3 } : event));
    const result = TraceSchema.safeParse({ ...trace, events });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("seq must be 2");
  });

  it("rejects a tool-result with no matching tool-call", () => {
    const trace = validTrace();
    const events = trace.events.map((event, index) =>
      index === 2 ? { ...event, callId: "c9" } : event,
    );
    const result = TraceSchema.safeParse({ ...trace, events });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("has no earlier tool-call");
  });

  it("rejects a first event that is not run-start", () => {
    const trace = validTrace();
    const result = TraceSchema.safeParse({ ...trace, events: [...trace.events].reverse() });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("the first event must be 'run-start'");
  });

  it("rejects a last event that is neither run-finish nor run-error", () => {
    const trace = validTrace();
    const result = TraceSchema.safeParse({ ...trace, events: trace.events.slice(0, 3) });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("the last event must be");
  });

  it("rejects an atMs that decreases", () => {
    const trace = validTrace();
    const events = trace.events.map((event, index) =>
      index === 2 ? { ...event, atMs: 10 } : event,
    );
    const result = TraceSchema.safeParse({ ...trace, events });
    expect(result.success).toBe(false);
    expect(z.prettifyError(result.error!)).toContain("atMs must not decrease");
  });

  it("accepts a trace that ends in run-error", () => {
    const trace = validTrace();
    const events = [
      ...trace.events.slice(0, 3),
      { type: "run-error" as const, seq: 3, atMs: 400, message: "the model stream failed" },
    ];
    expect(TraceSchema.safeParse({ ...trace, events }).success).toBe(true);
  });
});

describe("approval-request without a draft", () => {
  it("accepts the replay path's empty form and still rejects an invalid draft", () => {
    const base = {
      type: "approval-request",
      seq: 3,
      atMs: 300,
      callId: "c1",
      nodeSlug: "tool_contact_dispatch",
      approvalId: "a1",
    };
    expect(ApprovalRequestEventSchema.safeParse(base).success).toBe(true);
    expect(ApprovalRequestEventSchema.safeParse({ ...base, draft }).success).toBe(true);
    expect(
      ApprovalRequestEventSchema.safeParse({ ...base, draft: { ...draft, email: "nope" } }).success,
    ).toBe(false);
  });
});

describe("run-finish without token counts", () => {
  it("accepts null inputTokens and outputTokens", () => {
    const result = RunFinishEventSchema.safeParse({
      type: "run-finish",
      seq: 3,
      atMs: 900,
      usage: { inputTokens: null, outputTokens: null, steps: 1, finishReason: "stop" },
      totalMs: 900,
    });
    expect(result.success).toBe(true);
  });
});

describe("tool-call keeps whatever the model sent", () => {
  it("accepts a malformed input and the tool's own schema then rejects it", () => {
    const event = { ...validTrace().events[1], input: { cluster: 17 } };
    expect(ToolCallEventSchema.safeParse(event).success).toBe(true);
    expect(ReadMemoryInputSchema.safeParse({ cluster: 17 }).success).toBe(false);
  });
});

describe("a status outside its kind's enum does not compile", () => {
  it("rejects the cross-kind assignments of spec 01 section 1.1.1", () => {
    // @ts-expect-error a memory node has no 'awaiting-approval' status (spec 01, section 1.1.1)
    const memory: MemoryStatus = "awaiting-approval";
    // @ts-expect-error the evaluator has no 'done' status (spec 01, section 1.1.1)
    const evaluator: EvaluatorStatus = "done";
    expect(MemoryStatusSchema.safeParse(memory).success).toBe(false);
    expect(EvaluatorStatusSchema.safeParse(evaluator).success).toBe(false);
  });
});

describe("toolSchemas", () => {
  it("has an input and an output schema for every tool name", () => {
    expect(Object.keys(toolSchemas).sort()).toEqual([...ToolNameSchema.options].sort());
  });

  it("applies the search_adrs limit default", () => {
    expect(SearchAdrsInputSchema.parse({})).toEqual({ limit: 3 });
  });
});
