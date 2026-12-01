// Support for this fixture, not a report: the schemas whose shapes the other files restate.
import * as z from "zod";

export const ThingSchema = z.strictObject({ id: z.string(), title: z.string() });
export const OtherThingSchema = z.strictObject({ id: z.string() });

export type Thing = z.infer<typeof ThingSchema>;
export type OtherThing = z.infer<typeof OtherThingSchema>;
