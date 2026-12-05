// The schema module of this fixture tree: the one source a route handler parses its body with.
import { z } from "zod";

export const EchoRequestSchema = z.object({ text: z.string() }).strict();
