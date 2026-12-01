import * as z from "zod";
import {
  ContextCardIdSchema,
  IdSchema,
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
  description: z.string().min(1).max(240),
  // 'later': no implementation yet, and the card says so at all times (D-029).
  status: z.enum(["built", "later"]),
  mcp: z.enum(["exposed", "later", "never"]),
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
  });

export type AgentLink = z.infer<typeof AgentLinkSchema>;
export type ToolConfig = z.infer<typeof ToolConfigSchema>;
export type ContextCard = z.infer<typeof ContextCardSchema>;
export type McpQueryInput = z.infer<typeof McpQueryInputSchema>;
export type FeaturedQuery = z.infer<typeof FeaturedQuerySchema>;
export type DrawerTab = z.infer<typeof DrawerTabSchema>;
export type CommandAction = z.infer<typeof CommandActionSchema>;
export type Command = z.infer<typeof CommandSchema>;
export type AgentConfig = z.infer<typeof AgentConfigSchema>;
