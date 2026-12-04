import type { ReactNode } from "react";
import { AskRegion } from "@/components/ask/AskRegion";
import { Drawer } from "@/components/drawer/Drawer";
import { registry } from "@/lib/content/registry";
import { loopWords } from "@/lib/run/announce";
import { AgentCard } from "./AgentCard";
import { ContextColumn } from "./ContextColumn";
import { GateCard } from "./GateCard";
import { LiveRegion } from "./LiveRegion";
import { RunAttributes } from "./RunAttributes";
import { TimelineCard } from "./TimelineCard";
import { ToolColumn } from "./ToolColumn";

// Spec 02 section 1: the board, server-rendered at rest. The wires layer and the ticket layer are
// empty here and drawn after hydration (Wires, U-10); the live region is spec 03 section 7.2's,
// an island that renders empty here and fills from the run's events (LiveRegion, U-8).
// The page's one <h1> is the owner's name, visually hidden because no board draws one. The <main>
// itself is RunAttributes's, the island that writes `data-run` (U-4).
export function Board(): ReactNode {
  const { ui } = registry.config;
  return (
    <RunAttributes>
      <h1 className="sr-only">{registry.config.identity.name}</h1>
      <svg className="wires" aria-hidden="true" />
      <ContextColumn />
      <div className="mid">
        <AskRegion />
        <GateCard />
        <AgentCard />
        <TimelineCard />
      </div>
      <ToolColumn />
      <Drawer />
      <div className="tickets" aria-hidden="true" />
      <LiveRegion words={{ loop: loopWords(ui.agent.loop), approval: ui.live.approval }} />
    </RunAttributes>
  );
}
