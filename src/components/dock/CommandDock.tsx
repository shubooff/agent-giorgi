import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { PromptInput } from "./PromptInput";
import { QueryChips } from "./QueryChips";

// The words the design system's CommandDock preview uses. They are interface copy, not telemetry.
const PLACEHOLDER = "Ask about Giorgi's work";
const LIVE_PROMPTS_OFF = "Live prompts are off. Pick a recorded run.";

/**
 * The command dock (spec 02 section 9, spec 07 section 3.9): a server shell over one client
 * input and the client chips. Both render on the server too, so the chips are real buttons in
 * the first HTML and are reachable by keyboard before any JavaScript runs.
 */
export function CommandDock(): ReactNode {
  const { featuredQueries, features } = registry.config;
  const chips = featuredQueries.map((query) => ({ id: query.id, label: query.chip }));

  return (
    <div className="ag-dock" data-region="dock">
      <PromptInput
        livePrompts={features.livePrompts}
        placeholder={PLACEHOLDER}
        note={LIVE_PROMPTS_OFF}
      />
      <QueryChips chips={chips} />
    </div>
  );
}
