// Rule 13: z.any( accepts anything.
import * as z from "zod";

export const AnySchema = z.strictObject({ value: z.any() });
