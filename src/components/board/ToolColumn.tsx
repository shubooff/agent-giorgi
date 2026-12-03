import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { toolCard } from "@/lib/run/selectors";
import { initialState } from "@/lib/run/state";

// Spec 02 section 1, spec 07 section 3.7: the six tool cards in the config's order. A `later` tool
// is disabled and says so (D-029); draft_contact carries the human-in-the-loop accent. The
// skeleton bars replace the caption while a call runs; ToolCardState (U-5) writes `data-s`.
export function ToolColumn(): ReactNode {
  const { config } = registry;
  const state = initialState();
  return (
    <section className="tools" data-region="tools" aria-label={config.ui.tools.label}>
      <div className="col-h type-mono-badge">
        <span>{config.ui.tools.title}</span>
        <span>{config.ui.tools.note}</span>
      </div>
      {config.tools.map((tool) => {
        const view = toolCard(state, tool.name, config);
        const later = tool.status === "later";
        const kind = later ? " tool--later" : tool.mcp === "never" ? " tool--hitl" : "";
        return (
          <button
            className={`node tool${kind}`}
            type="button"
            key={tool.name}
            data-tool={tool.name}
            data-s={view.s}
            aria-disabled={later ? true : undefined}
          >
            <span className="tool__h">
              <code className="type-mono-tool">{tool.name}</code>
              {tool.mcp === "exposed" ? (
                <span className="mcp-tag type-mono-tag-mcp">{config.ui.mcp.tag}</span>
              ) : null}
              <i />
            </span>
            <b className="type-label-tool">{tool.title}</b>
            <span className="tool__line type-caption">{tool.caption}</span>
            <span className="sk" aria-hidden="true">
              <i />
              <i />
            </span>
          </button>
        );
      })}
    </section>
  );
}
