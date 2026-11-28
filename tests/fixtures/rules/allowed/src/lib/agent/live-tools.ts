// Allowed: src/lib/agent/ is one of the two places rule 4 lets the AI SDK be imported.
import { tool } from "ai";
import * as z from "zod";

export const tools = {
  get_stack: tool({
    description: "Return the stack rows.",
    inputSchema: z.strictObject({ category: z.string().optional() }),
    execute: () => Promise.resolve({ rows: [] }),
  }),
};
