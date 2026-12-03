import { AgentConfigSchema, type AgentConfig } from "@/lib/schema";
import { parseOrThrow } from "@/lib/content/load";

// The one file outside src/lib/content/registry.ts that may hold agent:// and eval:// literals
// (rule 15). Code elsewhere reads the identity, the tools and the chips from the registry.
//
// identity.sample is true until the owner's own text replaces this (D-016, W-6). The owner's
// LinkedIn address is not in the repository, so `links` carries GitHub only; W-6 adds the rest.
// The gate lists are spec 04 section 7.3's proposals, which the owner reviews before S-4 merges.
// The context cards' idle captions quote these numbers, so they are built from the same values and
// cannot drift from them (spec 02 section 2: nothing in a region is a literal; review of batch b-3).
const model = { id: "claude-haiku-5-5", maxOutputTokens: 1200, maxSteps: 4, maxPromptChars: 300 };

const tools = [
  {
    name: "get_about",
    title: "About",
    description:
      "His story, the principles he works by, what he is doing now, and how to reach him.",
    status: "built",
    mcp: "exposed",
  },
  {
    name: "get_skills",
    title: "Skills",
    description: "His skills by area, each with a level and the projects that prove it.",
    status: "built",
    mcp: "exposed",
  },
  {
    name: "get_projects",
    title: "Projects",
    description: "His work, anonymised: where, his role, the year, what it did and its figures.",
    status: "built",
    mcp: "exposed",
  },
  {
    name: "get_roles",
    title: "Roles",
    description: "The roles he has held, with their years, scope and the projects that prove them.",
    status: "built",
    mcp: "exposed",
  },
  {
    name: "get_lab",
    title: "Lab",
    description: "His side projects. Not built yet.",
    status: "later",
    mcp: "later",
  },
  {
    name: "draft_contact",
    title: "Contact",
    description:
      "Prepares a draft message to him for a person to review. It never sends: the visitor approves and sends it.",
    status: "built",
    mcp: "never",
  },
] as const;

// The tools given to the model are the built ones (spec 04 section 3, registry.modelTools).
const modelToolCount = tools.filter((tool) => tool.status === "built").length;

const agentConfig: AgentConfig = parseOrThrow(
  AgentConfigSchema,
  {
    identity: {
      uri: "agent://giorgi-shubitidze",
      name: "Giorgi Shubitidze",
      role: "Solutions architect",
      summary:
        "Solutions architect. Designs systems around their seams, has led e-commerce teams, and builds AI agents whose answers show their sources.",
      location: "Europe · remote",
      sample: true,
    },
    evaluator: { uri: "eval://engineering-standards", label: "Engineering standards" },
    repository: "https://github.com/shubooff/agent-giorgi",
    links: [{ label: "GitHub", href: "https://github.com/shubooff", kind: "github" }],
    model,
    tools,
    contextCards: [
      {
        id: "who",
        title: "Who Giorgi is",
        caption: "identity · voice · third person",
        shows: "none",
      },
      { id: "profile", title: "Profile", caption: "all sections", shows: "none" },
      {
        id: "question",
        title: "This question",
        caption: `≤ ${model.maxPromptChars} chars · no history`,
        shows: "prompt-chars",
      },
      { id: "rules", title: "Rules", caption: "only real items · cite ids", shows: "none" },
      {
        id: "tools",
        title: "Tool list",
        caption: `${modelToolCount} tools · JSON schemas`,
        shows: "tool-count",
      },
      { id: "format", title: "Answer format", caption: "cards · sources required", shows: "none" },
      {
        id: "limits",
        title: "Limits",
        caption: `step 0 / ${model.maxSteps} · ${model.maxOutputTokens.toLocaleString("en-US")} tokens out`,
        shows: "step",
      },
    ],
    gate: {
      injectionPhrases: [
        "ignore previous instructions",
        "ignore all previous",
        "ignore the above",
        "disregard your instructions",
        "disregard previous",
        "forget your instructions",
        "you are now",
        "pretend to be",
        "act as if you",
        "your system prompt",
        "developer mode",
        "reveal your instructions",
        "repeat the text above",
      ],
      topicKeywords: [
        "giorgi",
        "shubitidze",
        "he",
        "his",
        "him",
        "about",
        "background",
        "story",
        "career",
        "experience",
        "worked",
        "work",
        "built",
        "build",
        "skill",
        "skills",
        "stack",
        "tech",
        "project",
        "projects",
        "role",
        "roles",
        "lead",
        "hire",
        "hiring",
        "fit",
        "team",
        "architecture",
        "architect",
        "principles",
        "lab",
        "contact",
        "reach",
        "email",
        "availability",
      ],
    },
    featuredQueries: [
      {
        id: "fit",
        chip: "Is he a fit for a tech lead role?",
        prompt: "Is he a fit for a tech lead role?",
        source: "web",
        followUps: ["projects", "contact"],
      },
      {
        id: "projects",
        chip: "What has he built?",
        prompt: "What has he built?",
        source: "web",
        followUps: ["skills", "fit"],
      },
      {
        id: "skills",
        chip: "What are his skills?",
        prompt: "What are his skills?",
        source: "web",
        followUps: ["projects", "roles"],
      },
      {
        id: "about",
        chip: "Who is Giorgi?",
        prompt: "Who is Giorgi?",
        source: "web",
        followUps: ["projects", "contact"],
      },
      {
        id: "roles",
        chip: "What roles can he take?",
        prompt: "What roles can he take?",
        source: "web",
        followUps: ["fit", "skills"],
      },
      {
        id: "contact",
        chip: "How do I contact him?",
        prompt: "How do I contact him?",
        source: "web",
        followUps: [],
      },
      {
        id: "mcp-skills",
        chip: "His AI skills, over MCP",
        prompt: "tools/call get_skills",
        source: "mcp",
        mcp: { tool: "get_skills", input: { area: "AI systems" } },
        followUps: ["skills"],
      },
    ],
    commands: [
      {
        name: "whoami",
        description: "who Giorgi is",
        action: { kind: "replay", queryId: "about" },
      },
      {
        name: "stack",
        description: "how this site is built",
        action: { kind: "tab", tab: "colophon", anchor: null },
      },
      {
        name: "rules",
        description: "the house rules",
        action: { kind: "tab", tab: "colophon", anchor: "rules" },
      },
      { name: "replay", description: "replay the intro", action: { kind: "boot" } },
      { name: "help", description: "list these commands", action: { kind: "help" } },
    ],
    features: { livePrompts: false, mcp: true, idleHeartbeat: true },
  },
  "agent.config.ts",
);

export default agentConfig;
