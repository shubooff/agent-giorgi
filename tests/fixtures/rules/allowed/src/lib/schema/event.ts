// The control for rules 12 and 13: rule 13's one carve-out, a z.object( closed by .strict(), and
// types inferred from their schemas rather than restated.
import * as z from "zod";

export const ToolCallInputSchema = z.unknown().refine((value) => value !== undefined);

export const ClosedSchema = z
  .object({ id: z.string(), nested: z.strictObject({ n: z.number() }) })
  .strict();

export type ToolCallInput = z.infer<typeof ToolCallInputSchema>;
export type Closed = z.infer<typeof ClosedSchema>;
