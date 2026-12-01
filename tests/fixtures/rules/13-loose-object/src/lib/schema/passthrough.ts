// Rule 13: a strict object loosened again.
import * as z from "zod";

export const PassSchema = z.strictObject({ id: z.string() }).passthrough();
export const LooseSchema = z.looseObject({ id: z.string() });
