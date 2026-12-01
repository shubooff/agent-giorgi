// Rule 13: .catchall( accepts any extra key.
import * as z from "zod";

export const CatchSchema = z.strictObject({ id: z.string() }).catchall(z.string());
