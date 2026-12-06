import * as z from "zod";
import { normalise, words } from "../normalise";
import { STACK_PACKAGES } from "../stack-packages.mjs";
import {
  ContextCardIdSchema,
  GateCheckNameSchema,
  IdSchema,
  LoopStepSchema,
  QueryIdSchema,
  SampleSchema,
  ToolNameSchema,
  UriSchema,
} from "./shared";

// D-007 caps a run at four steps and a prompt at 300 characters. The config may lower them, never
// raise them (spec 01 section 1.3, check 6).
export const MAX_STEPS = 4;
export const MAX_PROMPT_CHARS = 300;

export const AgentLinkSchema = z.strictObject({
  label: z.string().min(1).max(40),
  href: z.url(),
  kind: z.enum(["github", "linkedin", "email", "other"]),
});

export const ToolConfigSchema = z.strictObject({
  name: ToolNameSchema,
  title: z.string().min(1).max(32),
  // The card's short line on the board (spec 02 section 1). The description is the model's and
  // MCP's, and too long for a card.
  caption: z.string().min(1).max(32),
  description: z.string().min(1).max(240),
  // What it returns, in a few words: the MCP tab's row for it (spec 03 section 5.4).
  returns: z.string().min(1).max(40),
  // 'later': no implementation yet, and the card says so at all times (D-029).
  status: z.enum(["built", "later"]),
  mcp: z.enum(["exposed", "later", "never"]),
  // The featured query its card plays when clicked (spec 03 section 4, v18's `data-run`); null for a
  // card that plays none, which a `later` tool must be (D-047).
  query: QueryIdSchema.nullable(),
});

export const ContextCardSchema = z.strictObject({
  id: ContextCardIdSchema,
  title: z.string().min(1).max(32),
  caption: z.string().min(1).max(60),
  // Which event field replaces the caption during a run.
  shows: z.enum(["none", "prompt-chars", "tool-count", "step"]),
});

export const McpQueryInputSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
);

export const FeaturedQuerySchema = z.strictObject({
  id: QueryIdSchema,
  chip: z.string().min(1).max(48),
  prompt: z.string().min(1).max(MAX_PROMPT_CHARS),
  source: z.enum(["web", "mcp"]),
  // The one call the recorder makes for an MCP query; present exactly when source is 'mcp'.
  mcp: z
    .strictObject({
      tool: ToolNameSchema,
      input: McpQueryInputSchema,
    })
    .optional(),
  followUps: z.array(QueryIdSchema).max(3),
});

export const DrawerTabSchema = z.enum(["answer", "trace", "mcp", "colophon"]);

// The packages a Colophon row may name (D-052); `src/lib/stack-packages.mjs` is the list, which
// the version script reads too.
export const StackPackageSchema = z.enum(STACK_PACKAGES);

// Where a stack row puts the package's installed major version.
export const MAJOR_SLOT = "{major}";

// A line of interface copy: every title, caption and sentence the board shows comes from the config
// (spec 02 section 1, rule 15), never from a literal in a component.
function copy(max: number) {
  return z.string().min(1).max(max);
}

// Copy that holds one placeholder, exactly once, which the page fills with a figure it read from a
// response (spec 03 section 3.2): never a figure written into the copy.
function filled(max: number, placeholder: string) {
  return copy(max).refine((text) => text.split(placeholder).length === 2, {
    message: `must hold ${placeholder} exactly once`,
  });
}

// A column: its accessible name and the two-part head drawn above its cards.
const HeadingSchema = z.strictObject({ label: copy(60), title: copy(24), note: copy(24) });
const PaneHeadSchema = z.strictObject({ kicker: copy(60), title: copy(80), line: copy(320) });

// The board's interface copy (spec 01 section 1.3, spec 02 section 1). Lists are in screen order.
export const UiSchema = z.strictObject({
  top: z.strictObject({
    replayTitle: copy(60), // the brand button's title: it replays the boot (spec 02 section 12)
    sourceLabel: copy(60), // the repository link's accessible name
    badge: copy(16), // the REPLAY badge before any run (spec 03 section 2)
    badgeTitle: copy(80),
    versionTitle: copy(60), // the version tag's title: it links to the tag's release (D-035)
    untagged: copy(16), // the version tag and the boot's release line without a release tag (D-048)
    resume: copy(24), // the link to the plain résumé page (spec 05 section 3, D-070)
  }),
  // The boot overlay's words (spec 02 section 12). Each line is a label and a value the page
  // computes from the config, the registry or the version module; these are the labels and the
  // units, never a claim such as `ok` or `ready` (spec 02 section 13.6).
  boot: z.strictObject({
    skipKey: copy(40), // the skip hint on a fine pointer
    skipTap: copy(40), // the skip hint on a coarse pointer
    identity: copy(24),
    content: copy(24),
    items: copy(16),
    sample: copy(16),
    tools: copy(24),
    gate: copy(24),
    checks: copy(16),
    mcp: copy(24),
    exposed: copy(24),
    model: copy(24),
    limits: copy(24),
    chars: copy(16),
    steps: copy(16),
    tokens: copy(16),
    release: copy(24),
  }),
  context: HeadingSchema,
  ask: z.strictObject({
    region: copy(32), // the region's accessible name
    label: copy(60), // the input's accessible name
    placeholder: copy(80),
    submit: copy(16),
    chips: z.array(QueryIdSchema).min(1).max(5), // the suggestion chips under the box
    noScript: copy(120), // what the box says without JavaScript (spec 02 section 4.3)
    noScriptLink: copy(40),
    // Under the box after a free question while live questions are off (spec 03 section 3.2, D-031),
    // and when the server answers `live-off` with live mode on.
    liveOff: copy(200),
    // Under the box with live mode on (spec 03 section 3.2, Y-2): a question asked while a live one
    // is still going, the server's refusals by their `error`, a request that got no response (none
    // at all, or none within `LIVE_RESPONSE_TIMEOUT_MS`) or an answer the page cannot read, and a
    // live run whose stream held lines that were not events. `rateLimited` takes the minutes read from `Retry-After`, and `rateLimitedLater`
    // stands in when the header gave none; `refused` and `unreadable` are followed by the HTTP
    // status (and the field a refusal names), as `contact.noReason` is.
    live: z.strictObject({
      busy: copy(200),
      resting: copy(200),
      rateLimited: filled(200, "{minutes}"),
      rateLimitedLater: copy(200),
      refused: copy(120),
      unreachable: copy(200),
      unreadable: copy(120),
      dropped: filled(200, "{count}"),
    }),
  }),
  agent: z.strictObject({
    label: copy(32), // the region's accessible name
    name: copy(32),
    idle: copy(80), // the think line at rest
    loop: z
      .array(z.strictObject({ step: LoopStepSchema, name: copy(16), caption: copy(32) }))
      .length(LoopStepSchema.options.length),
  }),
  timeline: z.strictObject({ title: copy(32), idle: copy(32), empty: copy(160) }),
  // The words a ticket draws besides the event's own fields (spec 02 §11.2): the question and answer
  // tickets' titles and the call and result tags, which follow `#n`.
  tickets: z.strictObject({
    question: copy(16),
    answer: copy(16),
    call: copy(8),
    result: copy(8),
  }),
  tools: HeadingSchema,
  drawer: z.strictObject({
    label: copy(80),
    tabsLabel: copy(32),
    tabs: z
      .array(z.strictObject({ tab: DrawerTabSchema, label: copy(16) }))
      .length(DrawerTabSchema.options.length),
    status: copy(60), // the status line before any run
    toggle: copy(60), // the toggle's accessible name
  }),
  welcome: z.strictObject({
    kicker: copy(24),
    title: copy(80),
    line: copy(320),
    cards: z.array(z.strictObject({ kicker: copy(24), title: copy(60), text: copy(120) })).max(3),
    startLabel: copy(16),
    start: z.array(QueryIdSchema).max(3),
  }),
  // The Answer tab's own words during and after a run (spec 03 section 6).
  answer: z.strictObject({
    kicker: copy(24), // over a finished or landing answer
    composing: copy(24), // over the skeleton while the run composes
    refused: copy(24),
    error: copy(24),
    sources: copy(24),
    next: copy(24), // before the follow-up and suggestion chips
    sample: copy(16), // the tag on a card that shows a sample (D-016)
    proof: copy(16), // before the projects a skill or role card cites
    present: copy(16), // a role's period that has not ended
  }),
  // The Trace tab (spec 03 section 7.1): the sentence before a run, the two views' button names and
  // the group's accessible name, the totals' accessible name, and what a dropped count means.
  trace: z.strictObject({
    empty: copy(160),
    views: z.strictObject({ label: copy(32), events: copy(16), json: copy(16) }),
    totals: copy(32),
    dropped: copy(120),
  }),
  // The page's one live region (spec 03 section 7.2): the sentence for an approval request. Every
  // other announcement is a label the page already shows.
  live: z.strictObject({ approval: copy(120) }),
  // The contact run's draft card (spec 03 section 8.2, U-13): the Answer tab's kicker over it, the
  // card's own kicker and title, each field's label and the error it shows while invalid, the
  // buttons, and the lines it adds below them. `mock` is what the mock endpoint answers until S-5
  // (spec 03 section 8.4); `noReason` is the failure line when a server answered without a message
  // the page can read, followed by the HTTP status it did answer.
  contact: z.strictObject({
    kicker: copy(24),
    draft: copy(24),
    sent: copy(24),
    title: copy(60),
    fields: z.strictObject({ name: copy(24), email: copy(24), message: copy(24) }),
    errors: z.strictObject({ name: copy(80), email: copy(80), message: copy(80) }),
    approve: copy(24),
    deny: copy(24),
    again: copy(24),
    sending: copy(60),
    notSent: copy(24),
    denied: copy(120),
    mock: copy(120),
    noReason: copy(120),
  }),
  mcp: z.strictObject({
    ...PaneHeadSchema.shape,
    tag: copy(8), // the tag on a tool card MCP exposes
    exposure: z.strictObject({ exposed: copy(16), later: copy(16), never: copy(16) }),
    // The install snippet's button, and what it says for a moment after a copy that happened.
    copy: copy(16),
    copied: copy(16),
    // In the snippet's place when the build had no site origin: no command with a guessed one
    // (spec 06 section 1, D-052).
    noOrigin: copy(160),
    // Under the line while the build has no MCP route: the tab never reads as a live server (D-052).
    notServed: copy(160),
    replay: copy(32), // the button that replays the recorded MCP call
    request: copy(16), // the recorded call's two parts (spec 05 section 6)
    response: copy(40),
    method: copy(24), // the MCP method the request names
  }),
  colophon: z.strictObject({
    ...PaneHeadSchema.shape,
    sourceLabel: copy(24),
    versionLabel: copy(24),
    versionNote: copy(60), // after the release tag; `untagged` stands alone
    // The build rows (spec 03 section 5.5): a package's row shows its installed major version where
    // the text says `{major}`, and is not shown when the package is not installed (D-052, rule 3).
    stack: z
      .array(
        z.strictObject({
          label: copy(16),
          package: StackPackageSchema.nullable(),
          text: copy(80),
        }),
      )
      .max(8),
    rulesTitle: copy(24),
    // The house rules: each a plain sentence of one of spec 00 section 4's rules, with its number.
    rules: z
      .array(z.strictObject({ rule: z.int().min(1).max(99), text: copy(120) }))
      .min(1)
      .max(12),
    signature: copy(60), // after the name and the version on the last line
  }),
  // The plain résumé page's own words (spec 05 section 3, W-3): its title, the link back to the
  // board, the section headings, the skills table's column heads and the words beside a field.
  resume: z.strictObject({
    title: copy(24),
    back: copy(40),
    links: copy(24),
    about: copy(24),
    principles: copy(24),
    now: copy(24),
    availability: copy(24),
    roles: copy(24),
    projects: copy(24),
    skills: copy(24),
    lab: copy(24),
    columns: z.strictObject({ area: copy(16), skill: copy(16), level: copy(16) }),
    proof: copy(16), // before the projects a role cites
    present: copy(16), // a role's period that has not ended
    sample: copy(16), // the tag on every sample item (D-016)
  }),
});

export const CommandActionSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("replay"), queryId: QueryIdSchema }),
  z.strictObject({ kind: z.literal("tab"), tab: DrawerTabSchema, anchor: IdSchema.nullable() }),
  z.strictObject({ kind: z.literal("boot") }),
  z.strictObject({ kind: z.literal("help") }),
]);

export const CommandSchema = z.strictObject({
  name: z.string().regex(/^[a-z]{2,16}$/),
  description: z.string().min(1).max(60),
  action: CommandActionSchema,
});

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}

export const AgentConfigSchema = z
  .strictObject({
    identity: z.strictObject({
      uri: UriSchema,
      name: z.string().min(1).max(60),
      role: z.string().min(1).max(60),
      summary: z.string().min(1).max(280),
      location: z.string().min(1).max(60),
      sample: SampleSchema,
    }),
    evaluator: z.strictObject({
      uri: UriSchema,
      label: z.string().min(1).max(40),
    }),
    repository: z.url(),
    // The MCP server's name: the install snippet's and, with W-1, the server's own (spec 05).
    mcp: z.strictObject({ name: z.string().regex(/^[a-z][a-z0-9-]{1,39}$/) }),
    links: z.array(AgentLinkSchema).min(1),
    model: z.strictObject({
      id: z.string().min(1),
      maxOutputTokens: z.number().int().positive(),
      maxSteps: z.number().int().positive().max(MAX_STEPS),
      maxPromptChars: z.number().int().positive().max(MAX_PROMPT_CHARS),
    }),
    tools: z.array(ToolConfigSchema).length(ToolNameSchema.options.length),
    contextCards: z.array(ContextCardSchema).length(ContextCardIdSchema.options.length),
    gate: z.strictObject({
      label: z.string().min(1).max(24), // the gate card's label
      // The four checks in the card's order, each with its label (spec 02 section 1).
      checks: z
        .array(z.strictObject({ name: GateCheckNameSchema, label: z.string().min(1).max(24) }))
        .length(GateCheckNameSchema.options.length),
      injectionPhrases: z.array(z.string().min(4).max(80)).min(1),
      topicKeywords: z.array(z.string().min(2).max(40)).min(1),
    }),
    featuredQueries: z.array(FeaturedQuerySchema).min(1),
    commands: z.array(CommandSchema).min(1),
    features: z.strictObject({
      livePrompts: z.boolean(),
      mcp: z.boolean(),
      idleHeartbeat: z.boolean(),
    }),
    ui: UiSchema,
  })
  .superRefine((config, ctx) => {
    // 1. Every tool exactly once.
    const toolNames = config.tools.map((tool) => tool.name);
    for (const name of duplicates(toolNames)) {
      ctx.addIssue({ code: "custom", path: ["tools"], message: `tool '${name}' is listed twice` });
    }
    for (const name of ToolNameSchema.options) {
      if (!toolNames.includes(name)) {
        ctx.addIssue({ code: "custom", path: ["tools"], message: `tool '${name}' is missing` });
      }
    }

    // 2. MCP never exposes draft_contact (D-029), and a tool with no implementation cannot be
    // served.
    config.tools.forEach((tool, index) => {
      if (tool.name === "draft_contact" && tool.mcp !== "never") {
        ctx.addIssue({
          code: "custom",
          path: ["tools", index, "mcp"],
          message: "draft_contact must have mcp 'never' (D-029)",
        });
      }
      if (tool.status === "later" && tool.mcp !== "later") {
        ctx.addIssue({
          code: "custom",
          path: ["tools", index, "mcp"],
          message: `tool '${tool.name}' is 'later', so its mcp must be 'later'`,
        });
      }
    });

    // 3. Every context card exactly once.
    const cardIds = config.contextCards.map((card) => card.id);
    for (const id of duplicates(cardIds)) {
      ctx.addIssue({
        code: "custom",
        path: ["contextCards"],
        message: `context card '${id}' is listed twice`,
      });
    }
    for (const id of ContextCardIdSchema.options) {
      if (!cardIds.includes(id)) {
        ctx.addIssue({
          code: "custom",
          path: ["contextCards"],
          message: `context card '${id}' is missing`,
        });
      }
    }

    // 4. Featured queries: unique ids, mcp exactly for MCP queries, an MCP query's tool built and
    // exposed, follow-ups naming another featured query.
    const queryIds = config.featuredQueries.map((query) => query.id);
    for (const id of duplicates(queryIds)) {
      ctx.addIssue({
        code: "custom",
        path: ["featuredQueries"],
        message: `featured query '${id}' is listed twice`,
      });
    }
    config.featuredQueries.forEach((query, index) => {
      const path = ["featuredQueries", index];
      if (query.source === "mcp" && query.mcp === undefined) {
        ctx.addIssue({
          code: "custom",
          path: [...path, "mcp"],
          message: "an MCP query needs mcp",
        });
      }
      if (query.source === "web" && query.mcp !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: [...path, "mcp"],
          message: "only an MCP query has mcp",
        });
      }
      if (query.mcp !== undefined) {
        const { tool: name } = query.mcp;
        const tool = config.tools.find((candidate) => candidate.name === name);
        if (tool === undefined || tool.status !== "built" || tool.mcp !== "exposed") {
          ctx.addIssue({
            code: "custom",
            path: [...path, "mcp", "tool"],
            message: `tool '${name}' is not built and exposed over MCP`,
          });
        }
      }
      query.followUps.forEach((followUp, followUpIndex) => {
        if (followUp === query.id || !queryIds.includes(followUp)) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "followUps", followUpIndex],
            message: `follow-up '${followUp}' names no other featured query`,
          });
        }
      });
    });

    // 5. Commands: unique names; a replay names a featured query.
    for (const name of duplicates(config.commands.map((command) => command.name))) {
      ctx.addIssue({
        code: "custom",
        path: ["commands"],
        message: `command '${name}' is listed twice`,
      });
    }
    config.commands.forEach((command, index) => {
      if (command.action.kind === "replay" && !queryIds.includes(command.action.queryId)) {
        ctx.addIssue({
          code: "custom",
          path: ["commands", index, "action", "queryId"],
          message: `command '${command.name}' replays '${command.action.queryId}', which is no featured query`,
        });
      }
    });

    // 5b. A tool card's query names a featured query; a `later` tool plays none (D-047).
    config.tools.forEach((tool, index) => {
      if (tool.query === null) return;
      if (tool.status === "later") {
        ctx.addIssue({
          code: "custom",
          path: ["tools", index, "query"],
          message: `tool '${tool.name}' is 'later', so its card plays no query`,
        });
      }
      if (!queryIds.includes(tool.query)) {
        ctx.addIssue({
          code: "custom",
          path: ["tools", index, "query"],
          message: `tool '${tool.name}' plays '${tool.query}', which is no featured query`,
        });
      }
    });

    // 6 is the .max() on model.maxSteps and model.maxPromptChars above.

    // 7. Gate lists: lower case, trimmed, unique within each list.
    for (const list of ["injectionPhrases", "topicKeywords"] as const) {
      const entries = config.gate[list];
      entries.forEach((entry, index) => {
        if (entry !== entry.trim().toLowerCase()) {
          ctx.addIssue({
            code: "custom",
            path: ["gate", list, index],
            message: `'${entry}' must be lower case and trimmed`,
          });
        }
      });
      for (const entry of duplicates(entries)) {
        ctx.addIssue({
          code: "custom",
          path: ["gate", list],
          message: `'${entry}' is listed twice`,
        });
      }
    }
    // 7b. The gate matches a topic keyword against one word of the normalised question, so a
    // keyword of two words, or one not in its own normalised form, could never match (correctness
    // 7 of the review of batch b-20).
    config.gate.topicKeywords.forEach((entry, index) => {
      const own = words(normalise(entry));
      if (own.length !== 1 || own[0] !== entry) {
        ctx.addIssue({
          code: "custom",
          path: ["gate", "topicKeywords", index],
          message: `'${entry}' must be one word in its normalised form`,
        });
      }
    });

    // 8. Each gate check, loop step and drawer tab exactly once; the chips name featured queries.
    const once = (path: string[], names: readonly string[], all: readonly string[]): void => {
      for (const name of duplicates(names)) {
        ctx.addIssue({ code: "custom", path, message: `'${name}' is listed twice` });
      }
      for (const name of all) {
        if (!names.includes(name)) {
          ctx.addIssue({ code: "custom", path, message: `'${name}' is missing` });
        }
      }
    };
    once(
      ["gate", "checks"],
      config.gate.checks.map((check) => check.name),
      GateCheckNameSchema.options,
    );
    once(
      ["ui", "agent", "loop"],
      config.ui.agent.loop.map((step) => step.step),
      LoopStepSchema.options,
    );
    once(
      ["ui", "drawer", "tabs"],
      config.ui.drawer.tabs.map((tab) => tab.tab),
      DrawerTabSchema.options,
    );
    const chipLists = [
      ["ask", config.ui.ask.chips],
      ["welcome", config.ui.welcome.start],
    ] as const;
    for (const [list, ids] of chipLists) {
      ids.forEach((id, index) => {
        if (!queryIds.includes(id)) {
          ctx.addIssue({
            code: "custom",
            path: ["ui", list, list === "ask" ? "chips" : "start", index],
            message: `chip '${id}' names no featured query`,
          });
        }
      });
    }

    // 9. The Colophon: each stack row has its own label, which keys it on the page; a row names
    // each package at most once and shows its major version exactly when it names one; each house
    // rule is a different rule (D-052).
    const { stack, rules } = config.ui.colophon;
    for (const label of duplicates(stack.map((row) => row.label))) {
      ctx.addIssue({
        code: "custom",
        path: ["ui", "colophon", "stack"],
        message: `stack row '${label}' is listed twice`,
      });
    }
    const packages = stack.flatMap((row) => (row.package === null ? [] : [row.package]));
    for (const name of duplicates(packages)) {
      ctx.addIssue({
        code: "custom",
        path: ["ui", "colophon", "stack"],
        message: `package '${name}' has two rows`,
      });
    }
    stack.forEach((row, index) => {
      if (row.text.includes(MAJOR_SLOT) !== (row.package !== null)) {
        ctx.addIssue({
          code: "custom",
          path: ["ui", "colophon", "stack", index, "text"],
          message: `a row shows ${MAJOR_SLOT} exactly when it names a package`,
        });
      }
    });
    for (const rule of duplicates(rules.map((entry) => String(entry.rule)))) {
      ctx.addIssue({
        code: "custom",
        path: ["ui", "colophon", "rules"],
        message: `rule ${rule} is listed twice`,
      });
    }
  });

export type AgentLink = z.infer<typeof AgentLinkSchema>;
export type ToolConfig = z.infer<typeof ToolConfigSchema>;
export type ContextCard = z.infer<typeof ContextCardSchema>;
export type McpQueryInput = z.infer<typeof McpQueryInputSchema>;
export type FeaturedQuery = z.infer<typeof FeaturedQuerySchema>;
export type DrawerTab = z.infer<typeof DrawerTabSchema>;
export type StackPackage = z.infer<typeof StackPackageSchema>;
export type Ui = z.infer<typeof UiSchema>;
export type CommandAction = z.infer<typeof CommandActionSchema>;
export type Command = z.infer<typeof CommandSchema>;
export type AgentConfig = z.infer<typeof AgentConfigSchema>;
