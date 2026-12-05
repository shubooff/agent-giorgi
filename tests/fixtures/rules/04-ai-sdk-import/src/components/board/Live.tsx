// Deliberately wrong (rule 4): a component importing the AI SDK would carry it into the client
// bundle and know a run is live by its source. Never imported.
import { streamText } from "ai";
export const sdk = streamText;
