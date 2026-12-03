import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { ToolCardState } from "./ToolCardState";

// Spec 02 section 1, spec 07 section 3.7: the six tool cards in the config's order. A `later` tool
// is disabled and says so (D-029); draft_contact carries the human-in-the-loop accent. The
// skeleton bars replace the caption while a call runs. ToolCardState writes `data-s` and the
// status's line; the server renders each at rest.
export function ToolColumn(): ReactNode {
  const { config } = registry;
  return (
    <section className="tools" data-region="tools" aria-label={config.ui.tools.label}>
      <div className="col-h type-mono-badge">
        <h2>{config.ui.tools.title}</h2>
        <span>{config.ui.tools.note}</span>
      </div>
      {config.tools.map((tool) => (
        <ToolCardState key={tool.name} tool={tool} mcpTag={config.ui.mcp.tag} />
      ))}
    </section>
  );
}
