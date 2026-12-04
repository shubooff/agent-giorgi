import type { ReactNode } from "react";
import { siteOrigin } from "@/env";
import { mcpRows, mcpSnippet } from "@/lib/content/mcp-snippet";
import { registry } from "@/lib/content/registry";
import { currentBuild } from "@/lib/release";
import { CopyButton } from "./CopyButton";
import { McpReplay } from "./McpReplay";

// Spec 03 section 5.4 and spec 05 section 6, server-rendered: the MCP tab's head, the install
// command, one exposure row per configured tool and the recorded call (D-052). Everything but the
// Copy button and the recorded call is in the HTML without JavaScript (rule 9).
//
// The command is printed only where the build knows the site's origin; without it the tab says so
// rather than print a host it does not have (rule 3). Until the server's route is in the tree (W-1)
// the tab says the command does not work yet. The rows read `exposed` from the registry's served
// list, so they cannot claim a tool the server does not serve.
export function McpPanel(): ReactNode {
  const { config, mcpTools, featured } = registry;
  const { mcp } = config.ui;
  const origin = siteOrigin();
  const snippet = origin === null ? null : mcpSnippet(config.mcp.name, origin);
  const replay = featured.find((query) => query.source === "mcp");
  return (
    <>
      <div className="ans-k type-mono-badge">{mcp.kicker}</div>
      <h2 className="ans-t type-display">{mcp.title}</h2>
      <p className="ans-line type-body-answer">{mcp.line}</p>
      {snippet === null ? (
        <p className="ans-line type-body-answer">{mcp.noOrigin}</p>
      ) : (
        <div className="snip">
          <code className="type-mono-code">{snippet}</code>
          <CopyButton text={snippet} label={mcp.copy} done={mcp.copied} />
        </div>
      )}
      {currentBuild().mcpRoute ? null : <p className="mcp-note type-caption">{mcp.notServed}</p>}
      <div className="mrows">
        {mcpRows(config.tools, mcpTools).map((row) => [
          <span key={`${row.name}-name`}>{row.name}</span>,
          <span key={`${row.name}-what`}>{row.returns}</span>,
          <span key={`${row.name}-mcp`}>{mcp.exposure[row.exposure]}</span>,
        ])}
      </div>
      {replay === undefined ? null : <McpReplay queryId={replay.id} words={mcp} />}
    </>
  );
}
