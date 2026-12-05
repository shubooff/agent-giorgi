"use client";

// Allowed (rule 4): a client island importing a module that imports only the SDK's types.
import { labelOf } from "../../lib/agent/labels";

export function FixtureRunner(): string {
  return labelOf("stop");
}
