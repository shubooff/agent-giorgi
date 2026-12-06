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
    caption: "story · how he works",
    description:
      "His story, the principles he works by, what he is doing now, and how to reach him.",
    returns: "story, principles, contact",
    status: "built",
    mcp: "exposed",
    query: "about",
  },
  {
    name: "get_skills",
    title: "Skills",
    caption: "by area, with proof",
    description: "His skills by area, each with a level and the projects that prove it.",
    returns: "areas, levels, proof",
    status: "built",
    mcp: "exposed",
    query: "skills",
  },
  {
    name: "get_projects",
    title: "Projects",
    caption: "work, anonymised",
    description: "His work, anonymised: where, his role, the year, what it did and its figures.",
    returns: "anonymised work",
    status: "built",
    mcp: "exposed",
    query: "projects",
  },
  {
    name: "get_roles",
    title: "Roles",
    caption: "what he can take on",
    description: "The roles he has held, with their years, scope and the projects that prove them.",
    returns: "roles with proof",
    status: "built",
    mcp: "exposed",
    query: "roles",
  },
  {
    name: "get_lab",
    title: "Lab",
    caption: "after launch",
    description: "His side projects. Not built yet.",
    returns: "side projects",
    status: "later",
    mcp: "later",
    query: null,
  },
  {
    name: "draft_contact",
    title: "Contact",
    caption: "drafts · you approve",
    description:
      "Prepares a draft message to him for a person to review. It never sends: the visitor approves and sends it.",
    returns: "needs a human",
    status: "built",
    mcp: "never",
    query: "contact",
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
    mcp: { name: "agent-giorgi" },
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
      label: "Input gate",
      checks: [
        { name: "length", label: "length" },
        { name: "injection", label: "injection" },
        { name: "on-topic", label: "on topic" },
        { name: "personal-data", label: "personal data" },
      ],
      // Approved by the owner on 2026-12-05 (D-030, #118), with "about" dropped from the topic
      // words because it let almost any question pass `on-topic` (batch b-20's review). The
      // registry adds topic words derived from the content to `topicKeywords` (spec 01 section 2);
      // only this hand-written base is reviewed.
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
    // The board's interface copy, as the pinned v19 boards draw it (spec 02 section 1).
    ui: {
      top: {
        replayTitle: "Replay the intro",
        sourceLabel: "Source on GitHub",
        badge: "REPLAY",
        badgeTitle: "Recorded runs until the live model launches",
        versionTitle: "Release notes on GitHub",
        untagged: "untagged",
        resume: "Résumé",
      },
      boot: {
        skipKey: "Press any key to skip",
        skipTap: "Tap to skip",
        identity: "identity",
        content: "content",
        items: "items",
        sample: "sample",
        tools: "tools",
        gate: "input gate",
        checks: "checks",
        mcp: "mcp /api/mcp",
        exposed: "tools exposed",
        model: "model",
        limits: "limits",
        chars: "chars",
        steps: "steps",
        tokens: "tokens",
        release: "release",
      },
      context: { label: "What the agent always knows", title: "Context", note: "every turn" },
      ask: {
        region: "Ask",
        label: "Ask Giorgi's agent",
        placeholder: "Ask about Giorgi’s work, or type / for commands",
        submit: "Ask",
        chips: ["fit", "projects", "skills", "about", "contact"],
        noScript: "Asking needs JavaScript. The same profile is on one plain page:",
        noScriptLink: "the résumé",
        liveOff:
          "Live questions are off for now. Type / for the commands, or pick a question below to replay a recorded run.",
        live: {
          busy: "A live question is still running. Wait for its answer, or pick a question below to replay a recorded run.",
          resting:
            "Live mode is resting until tomorrow (UTC). Type / for the commands, or pick a question below to replay a recorded run.",
          rateLimited:
            "Too many live questions from here. Try again in {minutes} min, or pick a question below to replay a recorded run.",
          rateLimitedLater:
            "Too many live questions from here. Try again later, or pick a question below to replay a recorded run.",
          refused: "The live endpoint did not take this question",
          unreachable:
            "The live endpoint could not be reached. Pick a question below to replay a recorded run.",
          unreadable: "The live endpoint answered with nothing the page can read",
          dropped:
            "Lines of the live run's stream that were not events, left out of the board: {count}.",
        },
      },
      agent: {
        label: "The agent",
        name: "Giorgi agent",
        idle: "Waiting for a question.",
        loop: [
          { step: "plan", name: "Plan", caption: "which tools?" },
          { step: "call", name: "Call", caption: "in parallel" },
          { step: "read", name: "Read", caption: "enough yet?" },
          { step: "answer", name: "Answer", caption: "cards + one line" },
        ],
      },
      timeline: {
        title: "Run timeline",
        idle: "no run yet",
        empty:
          "Ask something and the run draws here on one clock: the gate, context, the agent’s steps and every tool call.",
      },
      tickets: { question: "question", answer: "answer", call: "CALL", result: "RESULT" },
      tools: { label: "Tools: the portfolio", title: "Tools", note: "also over MCP" },
      drawer: {
        label: "Answer, trace, MCP and colophon",
        tabsLabel: "Drawer",
        tabs: [
          { tab: "answer", label: "Answer" },
          { tab: "trace", label: "Trace" },
          { tab: "mcp", label: "MCP" },
          { tab: "colophon", label: "Colophon" },
        ],
        status: "ask anything, or click a tool",
        toggle: "Open or close the drawer",
      },
      welcome: {
        kicker: "hello",
        title: "Giorgi Shubitidze, solutions architect.",
        line: "This page is his agent. Its tools are his portfolio: pick a question below and watch it plan, call the tools it needs and answer with real items, or click a tool to open that section directly.",
        cards: [
          {
            kicker: "experience",
            title: "Architect and tech lead",
            text: "Enterprise e-commerce and platforms, now AI systems that show their sources.",
          },
          {
            kicker: "open to",
            title: "Senior architecture and lead roles",
            text: "Remote, EU time zones.",
          },
          {
            kicker: "try",
            title: "Ask “Is he a fit for a tech lead role?”",
            text: "Three tools in parallel, then a second step.",
          },
        ],
        startLabel: "start",
        start: ["fit", "projects", "skills"],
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
        empty:
          "No run yet. Every event of the next run lands here: the same events the page animates.",
        views: { label: "Trace view", events: "Events", json: "Raw JSON" },
        totals: "Run totals from run-finish",
        dropped: "events the reducer could not place, so they are not in this list",
      },
      live: {
        approval: "A draft message is waiting for your approval.",
      },
      contact: {
        kicker: "contact",
        draft: "draft · not sent",
        sent: "Sent",
        title: "A message to Giorgi",
        fields: { name: "Your name", email: "Your email", message: "Message" },
        errors: {
          name: "Add your name, on one line, without hidden characters.",
          email: "Add an email address he can reply to.",
          message: "Write at least 10 characters, without hidden formatting characters.",
        },
        approve: "Approve and send",
        deny: "Deny",
        again: "Start again",
        sending: "Sending…",
        notSent: "Not sent",
        denied: "You denied it. Your text is kept above.",
        mock: "Contact is not connected yet. Nothing was sent.",
        noReason: "The server gave no reason",
      },
      mcp: {
        kicker: "Model Context Protocol · /api/mcp",
        title: "Other agents can use the same tools.",
        line: "Connect any MCP client, such as Claude Desktop or Claude Code, and ask about Giorgi from there. The read tools are exposed; contact is not, because only a person can approve a message.",
        tag: "MCP",
        exposure: { exposed: "exposed", later: "later", never: "not exposed" },
        copy: "Copy",
        copied: "Copied",
        noOrigin:
          "The install command is printed once the site's origin is configured for this build.",
        notServed:
          "The server is not deployed yet: the command works once it is. The recorded call below shows what a client gets.",
        replay: "Replay an MCP call",
        request: "request",
        response: "response · recorded round trip",
        method: "tools/call",
      },
      colophon: {
        kicker: "Colophon · how this site is built",
        title: "Built by hand, as a working agent.",
        line: "Giorgi designed and built this page as a live agent runtime. One stream of events drives the cards, the run timeline and the trace, so what moves on screen is what the agent did. No template.",
        sourceLabel: "source",
        versionLabel: "version",
        versionNote: "from the latest git tag",
        stack: [
          { label: "framework", package: "next", text: "Next.js {major} on Vercel" },
          { label: "agent", package: "ai", text: "AI SDK {major} · Claude · tool use" },
          { label: "mcp", package: "mcp-handler", text: "mcp-handler {major} · /api/mcp" },
          { label: "validation", package: "zod", text: "Zod {major} on every boundary" },
          { label: "state", package: "zustand", text: "Zustand {major}, changed only by events" },
          {
            label: "motion",
            package: null,
            text: "CSS and Web Animations · reduced motion honoured",
          },
        ],
        rulesTitle: "House rules",
        rules: [
          { rule: 3, text: "Nothing on screen is invented. Every number comes from an event." },
          { rule: 4, text: "A recorded run says REPLAY. It never pretends to be live." },
          { rule: 5, text: "Write actions need a person. Contact only ever drafts." },
          {
            rule: 6,
            text: "The agent speaks about Giorgi in the third person, and only from his own content.",
          },
          {
            rule: 7,
            text: "Colour is signal. Amber, cyan, violet and green mark live states only.",
          },
          {
            rule: 8,
            text: "Motion follows the tokens, and reduced motion is honoured everywhere.",
          },
        ],
        signature: "type /help in the ask box",
      },
      resume: {
        title: "Résumé",
        back: "Ask his agent instead",
        links: "Links",
        about: "About",
        principles: "How he works",
        now: "Now",
        availability: "Availability",
        roles: "Roles",
        projects: "Projects",
        skills: "Skills",
        lab: "Lab",
        columns: { area: "Area", skill: "Skill", level: "Level" },
        proof: "Proof",
        present: "now",
        sample: "sample",
      },
    },
  },
  "agent.config.ts",
);

export default agentConfig;
