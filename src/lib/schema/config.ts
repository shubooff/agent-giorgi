import * as z from "zod";
import { IdSchema, NodeKindSchema, SampleSchema, SlugSchema, UriSchema } from "./shared";

export const GraphNodeSchema = z.strictObject({
  uri: UriSchema,
  slug: SlugSchema,
  kind: NodeKindSchema,
  label: z.string().min(1),
  caption: z.string().min(1),
  cluster: IdSchema.optional(),
  tool: SlugSchema.optional(),
  order: z.number().int().nonnegative(),
});

export const GraphEdgeSchema = z.strictObject({
  id: SlugSchema,
  from: SlugSchema,
  to: SlugSchema,
});

export const FeaturedQuerySchema = z.strictObject({
  id: IdSchema,
  chip: z.string().min(1).max(48),
  prompt: z.string().min(1).max(300),
  kind: z.enum(["trace", "contact"]),
});

// A machine protocol is a way in that is not the human interface: the MCP server, `/llms.txt` and
// the Markdown view (spec 05). The version 2 world draws one node per entry (spec 02 section 3),
// so the list lives here and the layout derives the nodes from it rather than naming them again.
//
// `address` is not a graph URI and is not `UriSchema`: one of the three is a request header and
// another a path, so the only thing they share is that a machine reads them.
export const MachineProtocolSchema = z.strictObject({
  id: IdSchema,
  label: z.string().min(1),
  address: z.string().min(1),
  caption: z.string().min(1),
  snippet: z.string().min(1),
});

export const AgentLinkSchema = z.strictObject({
  label: z.string().min(1),
  href: z.url(),
  kind: z.enum(["github", "linkedin", "email", "other"]),
});

// D-007 caps a run at four steps and a prompt at 300 characters; the config may lower them but
// never raise them, which is cross-field check 6 below.
const MAX_STEPS = 4;
const MAX_PROMPT_CHARS = 300;

export const AgentConfigSchema = z
  .strictObject({
    identity: z.strictObject({
      uri: UriSchema,
      name: z.string().min(1),
      role: z.string().min(1),
      summary: z.string().min(1).max(280),
      location: z.string().min(1),
      sample: SampleSchema,
    }),
    links: z.array(AgentLinkSchema).min(1),
    model: z.strictObject({
      id: z.string().min(1),
      maxOutputTokens: z.number().int().positive(),
      maxSteps: z.number().int().positive(),
      maxPromptChars: z.number().int().positive(),
    }),
    graph: z.strictObject({
      nodes: z.array(GraphNodeSchema).min(1),
      edges: z.array(GraphEdgeSchema).min(1),
    }),
    featuredQueries: z.array(FeaturedQuerySchema).min(1),
    protocols: z.array(MachineProtocolSchema).min(1),
    features: z.strictObject({
      livePrompts: z.boolean(),
      mcp: z.boolean(),
      githubTool: z.boolean(),
      idleHeartbeat: z.boolean(),
    }),
  })
  .superRefine((config, ctx) => {
    const { nodes, edges } = config.graph;

    const ofKind = (kind: z.infer<typeof NodeKindSchema>): number =>
      nodes.filter((node) => node.kind === kind).length;

    for (const kind of ["agent", "evaluator"] as const) {
      if (ofKind(kind) !== 1) {
        ctx.addIssue({
          code: "custom",
          path: ["graph", "nodes"],
          message: `exactly one node of kind '${kind}' is required, found ${ofKind(kind)}`,
        });
      }
    }

    const seenSlugs = new Set<string>();
    const seenUris = new Set<string>();
    const seenClusters = new Set<string>();
    const seenTools = new Set<string>();

    nodes.forEach((node, index) => {
      for (const [field, value, seen] of [
        ["slug", node.slug, seenSlugs],
        ["uri", node.uri, seenUris],
      ] as const) {
        if (seen.has(value)) {
          ctx.addIssue({
            code: "custom",
            path: ["graph", "nodes", index, field],
            message: `duplicate node ${field} '${value}'`,
          });
        }
        seen.add(value);
      }

      // D-002 rests on this: nodeForTool('read_memory', { cluster }) and nodeForTool(tool) must
      // each resolve to one node, so a duplicate cluster or tool would make the lookup guess.
      for (const [field, value, required, seen] of [
        ["cluster", node.cluster, node.kind === "memory", seenClusters],
        ["tool", node.tool, node.kind === "tool", seenTools],
      ] as const) {
        if (required && value === undefined) {
          ctx.addIssue({
            code: "custom",
            path: ["graph", "nodes", index, field],
            message: `a node of kind '${node.kind}' must have '${field}'`,
          });
        }
        if (!required && value !== undefined) {
          ctx.addIssue({
            code: "custom",
            path: ["graph", "nodes", index, field],
            message: `only a node of the matching kind may have '${field}'`,
          });
        }
        if (value !== undefined) {
          if (seen.has(value)) {
            ctx.addIssue({
              code: "custom",
              path: ["graph", "nodes", index, field],
              message: `duplicate ${field} '${value}' across nodes`,
            });
          }
          seen.add(value);
        }
      }
    });

    const seenEdgeIds = new Set<string>();
    edges.forEach((edge, index) => {
      for (const end of ["from", "to"] as const) {
        if (!seenSlugs.has(edge[end])) {
          ctx.addIssue({
            code: "custom",
            path: ["graph", "edges", index, end],
            message: `edge ${end} '${edge[end]}' is not a node slug`,
          });
        }
      }
      if (edge.from === edge.to) {
        ctx.addIssue({
          code: "custom",
          path: ["graph", "edges", index],
          message: `self-edge on '${edge.from}'`,
        });
      }
      if (seenEdgeIds.has(edge.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["graph", "edges", index, "id"],
          message: `duplicate edge id '${edge.id}'`,
        });
      }
      seenEdgeIds.add(edge.id);
    });

    const seenProtocolIds = new Set<string>();
    config.protocols.forEach((protocol, index) => {
      if (seenProtocolIds.has(protocol.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["protocols", index, "id"],
          message: `duplicate protocol id '${protocol.id}'`,
        });
      }
      seenProtocolIds.add(protocol.id);
    });

    const contactQueries = config.featuredQueries.filter((query) => query.kind === "contact");
    if (contactQueries.length > 1) {
      ctx.addIssue({
        code: "custom",
        path: ["featuredQueries"],
        message: `at most one featured query of kind 'contact', found ${contactQueries.length}`,
      });
    }

    if (config.model.maxPromptChars > MAX_PROMPT_CHARS) {
      ctx.addIssue({
        code: "custom",
        path: ["model", "maxPromptChars"],
        message: `must be at most ${MAX_PROMPT_CHARS} (D-007)`,
      });
    }
    if (config.model.maxSteps > MAX_STEPS) {
      ctx.addIssue({
        code: "custom",
        path: ["model", "maxSteps"],
        message: `must be at most ${MAX_STEPS} (D-007)`,
      });
    }
  });

export type GraphNode = z.infer<typeof GraphNodeSchema>;
export type GraphEdge = z.infer<typeof GraphEdgeSchema>;
export type FeaturedQuery = z.infer<typeof FeaturedQuerySchema>;
export type MachineProtocol = z.infer<typeof MachineProtocolSchema>;
export type AgentLink = z.infer<typeof AgentLinkSchema>;
export type AgentConfig = z.infer<typeof AgentConfigSchema>;
