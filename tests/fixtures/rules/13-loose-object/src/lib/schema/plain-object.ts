// Rule 13: z.object( without .strict() lets unknown keys through a boundary.
import * as z from "zod";

export const PlainSchema = z.object({ id: z.string() });
