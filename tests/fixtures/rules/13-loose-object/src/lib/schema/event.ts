// Rule 13: z.unknown( in event.ts, but not as ToolCallInputSchema, the one carve-out.
import * as z from "zod";

export const ToolResultOutputSchema = z.unknown();
