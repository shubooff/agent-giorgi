// Rule 13: the tool definitions are boundary schemas too.
import * as z from "zod";

export const ToolInputSchema = z.object({ area: z.string() });
