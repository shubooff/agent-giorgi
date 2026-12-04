"use client";

import type { ReactNode } from "react";
import { usePlayQuery } from "@/components/replay/RunPlayer";
import { mcpCallText } from "@/lib/content/mcp-snippet";
import { useMcpCall } from "@/lib/run/store";
import type { AgentConfig } from "@/lib/schema";

// The MCP tab's "Replay an MCP call" and the recorded call under it (spec 03 section 5.4, spec 05
// section 6, D-052). The button plays the featured MCP query through the page's one player, as a
// chip does, so the run is a replay and the badge says so (rule 4); nothing here knows that. The
// block below shows the current run's call while that run came over MCP, from the reducer's call
// state alone (rule 2), and is hidden otherwise.
export function McpReplay(props: {
  readonly queryId: string;
  readonly words: AgentConfig["ui"]["mcp"];
}): ReactNode {
  const play = usePlayQuery();
  const call = useMcpCall();
  return (
    <>
      <div className="btns">
        <button className="btn type-label" type="button" onClick={() => play(props.queryId)}>
          {props.words.replay}
        </button>
      </div>
      <pre className="json type-mono-json" id="mcp-out" hidden={call === null}>
        {call === null ? null : mcpCallText(call, props.words)}
      </pre>
    </>
  );
}
