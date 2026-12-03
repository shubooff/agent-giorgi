import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";

// Spec 03 section 5.4: the MCP tab's head and one exposure row per configured tool. The install
// snippet and the recorded MCP call arrive with U-12.
export function McpPanel(): ReactNode {
  const { config } = registry;
  const { mcp } = config.ui;
  return (
    <>
      <div className="ans-k type-mono-badge">{mcp.kicker}</div>
      <h2 className="ans-t type-display">{mcp.title}</h2>
      <p className="ans-line type-body-answer">{mcp.line}</p>
      <div className="mrows">
        {config.tools.map((tool) => [
          <span key={`${tool.name}-name`}>{tool.name}</span>,
          <span key={`${tool.name}-what`}>{tool.caption}</span>,
          <span key={`${tool.name}-mcp`}>{mcp.exposure[tool.mcp]}</span>,
        ])}
      </div>
    </>
  );
}
