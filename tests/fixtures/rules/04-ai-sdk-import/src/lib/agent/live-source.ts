// Deliberately wrong (rule 4): the old runtime review's plant (PR #88, finding 5). The file is in
// the agent's folder, which may import the SDK, but a client island imports it, so the SDK would
// ship to the browser. The archived matcher carved out the whole folder. Never served.
import { streamText } from "ai";

export const source = streamText;
