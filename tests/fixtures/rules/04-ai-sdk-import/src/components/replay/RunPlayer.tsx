"use client";

// A client island (spec 02 section 4.2). It imports nothing from the SDK itself; what it reaches
// does, so those files are reported, naming this island. Never served.
import { half } from "../../lib/agent/division";
import { loaded } from "../../lib/agent/globbed";
import { Docs, pair } from "../../lib/agent/label";
import { labelOf } from "../../lib/agent/inline-type";
import { source } from "../../lib/agent/live-source";

export function RunPlayer(): string {
  return `${labelOf("stop")} ${typeof source} ${half.length} ${Object.keys(loaded).length} ${typeof Docs} ${pair.length}`;
}
