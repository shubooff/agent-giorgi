// Allowed (rule 1): the schema a route handler parses its body with lives in src/lib/schema/.
import { z } from "zod";

export const EchoRequestSchema = z.object({ text: z.string() }).strict();
