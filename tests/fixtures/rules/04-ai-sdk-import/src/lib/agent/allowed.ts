// Allowed (rule 4): the agent's own folder may import the SDK. Comments naming from "ai" are not
// imports either.
import { isStepCount } from "ai";
export const stop = isStepCount(4);
