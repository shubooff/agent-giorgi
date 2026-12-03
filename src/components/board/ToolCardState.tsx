"use client";

import type { ReactNode } from "react";
import type { ToolConfig } from "@/lib/schema";
import { useToolCard } from "@/lib/run/store";
import { usePlayQuery } from "@/components/replay/RunPlayer";
import { ToolCardView } from "./card-views";

// Spec 02 sections 4.2 and 7.4: one tool card's island, its `data-s` and, where the status has
// one, its line. At rest it renders what the server rendered: `idle`, or `later` for a tool that is
// not live yet (D-029), which never changes. A click, Enter or Space plays the featured query the
// config attaches to the tool (spec 03 section 4, D-047); a `later` tool has none.
export function ToolCardState(props: {
  readonly tool: ToolConfig;
  readonly mcpTag: string;
}): ReactNode {
  const view = useToolCard(props.tool.name);
  const playQuery = usePlayQuery();
  const { query } = props.tool;
  const onPlay =
    query === null || props.tool.status === "later"
      ? undefined
      : () => {
          playQuery(query);
        };
  return <ToolCardView tool={props.tool} mcpTag={props.mcpTag} view={view} onPlay={onPlay} />;
}
