// Deliberately wrong (rule 4): a component importing the AI SDK. The event union is the seam, and
// a component that knows the SDK would ship it to the browser and make replay and live two paths.
import { streamText } from "ai";

export function LiveChip(): null {
  void streamText;
  return null;
}
