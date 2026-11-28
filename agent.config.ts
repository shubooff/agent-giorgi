import { AgentConfigSchema, type AgentConfig } from "@/lib/schema";
import { parseOrThrow } from "@/lib/content/load";

// The only file besides src/lib/content/registry.ts that may hold agent:// memory:// tool:// and
// eval:// literals (rule 15). Code elsewhere uses the slugs.
//
// identity.sample is true until the owner's own text replaces this (D-016, P-7 #42). The owner's
// LinkedIn URL is not in the repository, so `links` carries GitHub only; P-7 adds the rest.
const agentConfig: AgentConfig = parseOrThrow(
  AgentConfigSchema,
  {
    identity: {
      uri: "agent://giorgi-shubitidze",
      name: "Giorgi Shubitidze",
      role: "Senior Solutions Architect",
      summary:
        "Senior solutions architect. Five years and more of enterprise e-commerce — headless storefronts, commerce integration, checkout and payments — now building AI agents and the harnesses that make them accountable: typed tools, deterministic evaluation, approval before any write.",
      location: "Germany, remote",
      sample: true,
    },
    links: [{ label: "GitHub", href: "https://github.com/shubooff", kind: "github" }],
    model: {
      id: "claude-haiku-5-5",
      maxOutputTokens: 1200,
      maxSteps: 4,
      maxPromptChars: 300,
    },
    graph: {
      nodes: [
        {
          uri: "agent://giorgi-shubitidze",
          slug: "agent",
          kind: "agent",
          label: "giorgi-shubitidze",
          caption: "Answers from retrieved content only",
          order: 0,
        },
        {
          uri: "memory://enterprise-ecommerce",
          slug: "memory_enterprise_ecommerce",
          kind: "memory",
          label: "enterprise-ecommerce",
          caption: "Storefronts, commerce integration, checkout",
          cluster: "enterprise-ecommerce",
          order: 0,
        },
        {
          uri: "memory://solutions-architecture",
          slug: "memory_solutions_architecture",
          kind: "memory",
          label: "solutions-architecture",
          caption: "Boundaries, trade-offs, decision records",
          cluster: "solutions-architecture",
          order: 1,
        },
        {
          uri: "memory://ai-harnesses",
          slug: "memory_ai_harnesses",
          kind: "memory",
          label: "ai-harnesses",
          caption: "Typed tools, evaluation, approval gates",
          cluster: "ai-harnesses",
          order: 2,
        },
        {
          uri: "tool://nextjs-stack",
          slug: "tool_nextjs_stack",
          kind: "tool",
          label: "nextjs-stack",
          caption: "Returns stack rows by category and depth",
          tool: "get_stack",
          order: 0,
        },
        {
          uri: "tool://adr-retriever",
          slug: "tool_adr_retriever",
          kind: "tool",
          label: "adr-retriever",
          caption: "Substring search over ADR title, context, tags",
          tool: "search_adrs",
          order: 1,
        },
        {
          uri: "tool://github-inspector",
          slug: "tool_github_inspector",
          kind: "tool",
          label: "github-inspector",
          caption: "Public repository metadata, cached hourly",
          tool: "inspect_github",
          order: 2,
        },
        {
          uri: "tool://contact-dispatch",
          slug: "tool_contact_dispatch",
          kind: "tool",
          label: "contact-dispatch",
          caption: "Drafts a message; it never sends one",
          tool: "contact_dispatch",
          order: 3,
        },
        {
          uri: "eval://engineering-standards",
          slug: "eval_engineering_standards",
          kind: "evaluator",
          label: "engineering-standards",
          caption: "Checks schema, grounding, tool use, completion",
          order: 0,
        },
      ],
      edges: [
        {
          id: "agent_memory_enterprise_ecommerce",
          from: "agent",
          to: "memory_enterprise_ecommerce",
        },
        {
          id: "agent_memory_solutions_architecture",
          from: "agent",
          to: "memory_solutions_architecture",
        },
        { id: "agent_memory_ai_harnesses", from: "agent", to: "memory_ai_harnesses" },
        { id: "agent_tool_nextjs_stack", from: "agent", to: "tool_nextjs_stack" },
        { id: "agent_tool_adr_retriever", from: "agent", to: "tool_adr_retriever" },
        { id: "agent_tool_github_inspector", from: "agent", to: "tool_github_inspector" },
        { id: "agent_tool_contact_dispatch", from: "agent", to: "tool_contact_dispatch" },
        { id: "agent_eval_engineering_standards", from: "agent", to: "eval_engineering_standards" },
      ],
    },
    featuredQueries: [
      {
        id: "adr-tradeoffs",
        chip: "ADR trade-offs",
        prompt:
          "How does Giorgi decide between the obvious option and the one that survives scale? Show the decision records on caching and on order placement.",
        kind: "trace",
      },
      {
        id: "stack-depth",
        chip: "Stack and depth",
        prompt: "What is Giorgi's stack, and how deep does it go in each part of it?",
        kind: "trace",
      },
      {
        id: "agent-harness",
        chip: "Agent harnesses",
        prompt:
          "What has Giorgi built with AI agents, and what makes one of those harnesses accountable rather than impressive?",
        kind: "trace",
      },
      {
        id: "contact-giorgi",
        chip: "Contact Giorgi",
        prompt: "Draft a message to Giorgi about a role or a project.",
        kind: "contact",
      },
    ],
    // The three machine entrances of spec 05, drawn as the world's protocol zone (spec 02
    // section 3). `<deployment-origin>` is a placeholder in the snippet on purpose: the real
    // origin is a deployment's own and is read from the environment, never committed here.
    protocols: [
      {
        id: "mcp",
        label: "MCP server",
        address: "mcp://api/mcp",
        caption: "The four read tools over Streamable HTTP",
        snippet: "claude mcp add --transport http agent-giorgi <deployment-origin>/api/mcp",
      },
      {
        id: "llms-txt",
        label: "llms.txt",
        address: "/llms.txt",
        caption: "Identity, links, every cluster and item by id",
        snippet: "curl <deployment-origin>/llms.txt",
      },
      {
        id: "markdown",
        label: "Markdown view",
        address: "Accept: text/markdown",
        caption: "The same page as Markdown, chosen by the request header",
        snippet: 'curl -H "Accept: text/markdown" <deployment-origin>/',
      },
    ],
    features: {
      livePrompts: false,
      mcp: true,
      githubTool: true,
      idleHeartbeat: true,
    },
  },
  "agent.config.ts",
);

export default agentConfig;
