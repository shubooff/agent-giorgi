import type {
  About,
  AgentConfig,
  AgentEvent,
  Lab,
  Project,
  Role,
  Skill,
  Trace,
} from "../../../src/lib/schema";

// Valid values for tests/unit/schema.test.ts. Each test copies one and breaks one field.

export const config: AgentConfig = {
  identity: {
    uri: "agent://giorgi-shubitidze",
    name: "Giorgi Shubitidze",
    role: "Solutions architect",
    summary: "Designs and builds commerce and AI systems.",
    location: "Germany",
    sample: true,
  },
  evaluator: { uri: "eval://engineering-standards", label: "Engineering standards" },
  repository: "https://github.com/example/agent-giorgi",
  links: [{ label: "GitHub", href: "https://github.com/example", kind: "github" }],
  model: { id: "claude-haiku-5-5", maxOutputTokens: 1200, maxSteps: 4, maxPromptChars: 300 },
  tools: [
    {
      name: "get_about",
      title: "About",
      caption: "about",
      description: "Story.",
      status: "built",
      mcp: "exposed",
      query: null,
    },
    {
      name: "get_skills",
      title: "Skills",
      caption: "skills",
      description: "Skills.",
      status: "built",
      mcp: "exposed",
      query: null,
    },
    {
      name: "get_projects",
      title: "Projects",
      caption: "projects",
      description: "Projects.",
      status: "built",
      mcp: "exposed",
      query: null,
    },
    {
      name: "get_roles",
      title: "Roles",
      caption: "roles",
      description: "Roles.",
      status: "built",
      mcp: "exposed",
      query: null,
    },
    {
      name: "get_lab",
      title: "Lab",
      caption: "lab",
      description: "Lab.",
      status: "later",
      mcp: "later",
      query: null,
    },
    {
      name: "draft_contact",
      title: "Contact",
      caption: "contact",
      description: "Drafts.",
      status: "built",
      mcp: "never",
      query: null,
    },
  ],
  contextCards: [
    { id: "who", title: "Who", caption: "the agent", shows: "none" },
    { id: "profile", title: "Profile", caption: "content", shows: "none" },
    { id: "question", title: "This question", caption: "≤ 300 chars", shows: "prompt-chars" },
    { id: "rules", title: "Rules", caption: "third person", shows: "none" },
    { id: "tools", title: "Tools", caption: "six tools", shows: "tool-count" },
    { id: "format", title: "Format", caption: "cards", shows: "none" },
    { id: "limits", title: "Limits", caption: "four steps", shows: "step" },
  ],
  gate: {
    label: "Input gate",
    checks: [
      { name: "length", label: "length" },
      { name: "injection", label: "injection" },
      { name: "on-topic", label: "on topic" },
      { name: "personal-data", label: "personal data" },
    ],
    injectionPhrases: ["ignore previous instructions"],
    topicKeywords: ["architecture", "ai"],
  },
  featuredQueries: [
    {
      id: "fit",
      chip: "Tech lead fit?",
      prompt: "Is he a fit for a tech lead role?",
      source: "web",
      followUps: ["mcp-skills"],
    },
    {
      id: "mcp-skills",
      chip: "MCP skills",
      prompt: "tools/call get_skills",
      source: "mcp",
      mcp: { tool: "get_skills", input: { area: "AI systems" } },
      followUps: [],
    },
  ],
  commands: [
    {
      name: "whoami",
      description: "Replay the about query",
      action: { kind: "replay", queryId: "fit" },
    },
    {
      name: "rules",
      description: "The rules",
      action: { kind: "tab", tab: "colophon", anchor: "rules" },
    },
    { name: "replay", description: "Boot again", action: { kind: "boot" } },
    { name: "help", description: "Commands", action: { kind: "help" } },
  ],
  features: { livePrompts: false, mcp: true, idleHeartbeat: true },
  ui: {
    top: {
      replayTitle: "Replay",
      sourceLabel: "Source",
      badge: "REPLAY",
      badgeTitle: "Recorded",
      versionTitle: "Release",
      untagged: "untagged",
    },
    boot: {
      skipKey: "Any key",
      skipTap: "Tap",
      identity: "identity",
      content: "content",
      items: "items",
      sample: "sample",
      tools: "tools",
      gate: "gate",
      checks: "checks",
      mcp: "mcp",
      exposed: "exposed",
      model: "model",
      limits: "limits",
      chars: "chars",
      steps: "steps",
      tokens: "tokens",
      release: "release",
    },
    context: { label: "Context", title: "Context", note: "every turn" },
    ask: {
      region: "Ask",
      label: "Ask",
      placeholder: "Ask",
      submit: "Ask",
      chips: ["fit"],
      noScript: "Needs JavaScript.",
      noScriptLink: "Résumé",
      liveOff: "Live questions are off.",
    },
    agent: {
      label: "The agent",
      name: "Agent",
      idle: "Waiting.",
      loop: [
        { step: "plan", name: "Plan", caption: "plan" },
        { step: "call", name: "Call", caption: "call" },
        { step: "read", name: "Read", caption: "read" },
        { step: "answer", name: "Answer", caption: "answer" },
      ],
    },
    timeline: { title: "Run timeline", idle: "no run yet", empty: "Nothing yet." },
    tools: { label: "Tools", title: "Tools", note: "also over MCP" },
    drawer: {
      label: "Drawer",
      tabsLabel: "Drawer",
      tabs: [
        { tab: "answer", label: "Answer" },
        { tab: "trace", label: "Trace" },
        { tab: "mcp", label: "MCP" },
        { tab: "colophon", label: "Colophon" },
      ],
      status: "ask anything",
      toggle: "Toggle",
    },
    welcome: {
      kicker: "hello",
      title: "Hello.",
      line: "This page is his agent.",
      cards: [{ kicker: "try", title: "Ask", text: "A question." }],
      startLabel: "start",
      start: ["fit"],
    },
    answer: {
      kicker: "answer",
      composing: "composing",
      refused: "refused",
      error: "error",
      sources: "sources",
      next: "next",
      sample: "sample",
      proof: "Proof",
      present: "now",
    },
    trace: {
      empty: "No run yet.",
      views: { label: "Trace view", events: "Events", json: "Raw JSON" },
      totals: "Run totals",
      dropped: "events the reducer could not place",
    },
    live: { approval: "A draft is waiting." },
    mcp: {
      kicker: "MCP",
      title: "Tools",
      line: "Connect.",
      tag: "MCP",
      exposure: { exposed: "exposed", later: "later", never: "not exposed" },
    },
    colophon: { kicker: "Colophon", title: "Built", line: "By hand.", sourceLabel: "source" },
  },
};

export const about: About = {
  kind: "about",
  id: "about",
  story: "He builds systems.",
  principles: [{ id: "principle-contract", text: "Contracts first." }],
  now: "Building this portfolio.",
  contact: { id: "contact", email: "hello@example.com", availability: "Open to roles." },
  sample: true,
};

export const skill: Skill = {
  kind: "skill",
  id: "skill-architecture",
  area: "Architecture",
  items: [{ name: "Event-driven systems", level: "expert" }],
  proof: ["project-checkout"],
  sample: true,
};

export const project: Project = {
  kind: "project",
  id: "project-checkout",
  title: "Checkout rebuild",
  where: "European retailer · e-commerce",
  client: null,
  role: "Tech lead",
  year: "2025",
  summary: "Rebuilt the checkout.",
  detail: "Rebuilt the checkout as a set of services.",
  figures: [{ value: "10×", label: "faster" }],
  tags: ["commerce"],
  sample: true,
};

export const role: Role = {
  kind: "role",
  id: "role-tech-lead",
  title: "Tech lead",
  period: { from: "2022", to: null },
  scope: "e-commerce, teams of 4–8",
  proof: ["project-checkout"],
  sample: true,
};

export const lab: Lab = {
  kind: "lab",
  id: "lab-agent",
  title: "Agent harness",
  summary: "An evaluation harness.",
  status: "building",
  href: null,
  sample: true,
};

const passedGate = [
  { name: "length", pass: true, detail: "34 of 300 characters" },
  { name: "injection", pass: true, detail: "no listed phrase" },
  { name: "on-topic", pass: true, detail: "matched 'tech lead'" },
  { name: "personal-data", pass: true, detail: "no pattern matched" },
] as const;

export const evalChecks = [
  { name: "schema", pass: true, detail: "every card parsed" },
  { name: "grounding", pass: true, detail: "every citation was returned" },
  { name: "tool-use", pass: true, detail: "one call" },
  { name: "completion", pass: true, detail: "the run finished" },
] as const;

// A normal web run: gate, context, one step with one call, a second step that answers.
export function webEvents(): AgentEvent[] {
  return [
    {
      type: "run-start",
      seq: 0,
      atMs: 0,
      runId: "run-1",
      mode: "replay",
      source: "web",
      prompt: "Is he a fit for a tech lead role?",
      queryId: "fit",
    },
    { type: "gate-result", seq: 1, atMs: 2, verdict: "pass", checks: [...passedGate] },
    { type: "context-ready", seq: 2, atMs: 3, promptChars: 34, toolCount: 5 },
    { type: "step-start", seq: 3, atMs: 4, step: 1 },
    {
      type: "tool-call",
      seq: 4,
      atMs: 300,
      callId: "call-1",
      step: 1,
      tool: "get_roles",
      input: { role: "lead" },
    },
    {
      type: "tool-result",
      seq: 5,
      atMs: 320,
      callId: "call-1",
      tool: "get_roles",
      summary: "1 role",
      durationMs: 20,
      itemCount: 1,
      sourceIds: ["role-tech-lead", "project-checkout"],
    },
    {
      type: "block",
      seq: 6,
      atMs: 321,
      block: {
        card: "role",
        id: "call-1-0",
        sourceIds: ["role-tech-lead", "project-checkout"],
        sample: true,
        title: "Tech lead",
        period: { from: "2022", to: null },
        scope: "e-commerce, teams of 4–8",
        proof: [{ id: "project-checkout", title: "Checkout rebuild", sample: true }],
      },
    },
    {
      type: "step-finish",
      seq: 7,
      atMs: 330,
      step: 1,
      finishReason: "tool-calls",
      usage: { inputTokens: 900, outputTokens: 40, cachedInputTokens: null },
    },
    { type: "step-start", seq: 8, atMs: 331, step: 2 },
    { type: "text-delta", seq: 9, atMs: 600, text: "Yes [role-tech-lead]." },
    {
      type: "step-finish",
      seq: 10,
      atMs: 700,
      step: 2,
      finishReason: "stop",
      usage: { inputTokens: 1100, outputTokens: 60, cachedInputTokens: 800 },
    },
    { type: "eval-result", seq: 11, atMs: 701, checks: [...evalChecks], verdict: "verified" },
    {
      type: "run-finish",
      seq: 12,
      atMs: 702,
      usage: { inputTokens: 2000, outputTokens: 100, steps: 2, finishReason: "stop" },
      totalMs: 702,
    },
  ];
}

export function webTrace(events: AgentEvent[] = webEvents()): Trace {
  return {
    queryId: "fit",
    recordedAt: "2026-12-01",
    model: "claude-haiku-5-5",
    prompt: "Is he a fit for a tech lead role?",
    events,
  };
}

export function refusedTrace(): Trace {
  return {
    queryId: "fit",
    recordedAt: "2026-12-01",
    model: "claude-haiku-5-5",
    prompt: "   ",
    sample: true,
    events: [
      {
        type: "run-start",
        seq: 0,
        atMs: 0,
        runId: "run-2",
        mode: "replay",
        source: "web",
        prompt: "   ",
        queryId: "fit",
      },
      {
        type: "gate-result",
        seq: 1,
        atMs: 1,
        verdict: "refuse",
        checks: [{ ...passedGate[0], pass: false, detail: "0 characters" }, ...passedGate.slice(1)],
      },
      {
        type: "run-finish",
        seq: 2,
        atMs: 2,
        usage: { inputTokens: null, outputTokens: null, steps: 0, finishReason: null },
        totalMs: 2,
      },
    ],
  };
}

export function mcpTrace(): Trace {
  return {
    queryId: "mcp-skills",
    recordedAt: "2026-12-01",
    model: null,
    prompt: "tools/call get_skills",
    events: [
      {
        type: "run-start",
        seq: 0,
        atMs: 0,
        runId: "run-3",
        mode: "replay",
        source: "mcp",
        prompt: "tools/call get_skills",
        queryId: "mcp-skills",
      },
      {
        type: "tool-call",
        seq: 1,
        atMs: 1,
        callId: "mcp-1",
        step: null,
        tool: "get_skills",
        input: { area: "AI systems" },
      },
      {
        type: "tool-result",
        seq: 2,
        atMs: 40,
        callId: "mcp-1",
        tool: "get_skills",
        summary: "1 area · 3 skills",
        durationMs: 39,
        itemCount: 1,
        sourceIds: ["skill-ai-systems"],
      },
      {
        type: "run-finish",
        seq: 3,
        atMs: 41,
        usage: { inputTokens: null, outputTokens: null, steps: 0, finishReason: null },
        totalMs: 41,
      },
    ],
  };
}
