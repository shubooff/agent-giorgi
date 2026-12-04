import type { ReactNode } from "react";
import { AskRegion } from "@/components/ask/AskRegion";
import { Drawer } from "@/components/drawer/Drawer";
import { TEST_CONTACT_TARGET } from "@/lib/contact/endpoint";
import { registry } from "@/lib/content/registry";
import { loopWords } from "@/lib/run/announce";
import { AgentCard } from "./AgentCard";
import { ContextColumn } from "./ContextColumn";
import { GateCard } from "./GateCard";
import { LiveRegion } from "./LiveRegion";
import { RunAttributes } from "./RunAttributes";
import { TimelineCard } from "./TimelineCard";
import { ToolColumn } from "./ToolColumn";
import { Wires } from "./Wires";

// Spec 02 section 1: the board, server-rendered at rest. The wires layer and the ticket layer are
// empty here and drawn after hydration (Wires, U-10, spec 02 section 11); `stateRoute` says whether
// the build has the state route, which holds the tickets still (spec 03 section 9.2). The live region is spec 03 section 7.2's,
// an island that renders empty here and fills from the run's events (LiveRegion, U-8).
// The page's one <h1> is the owner's name, visually hidden because no board draws one. The <main>
// itself is RunAttributes's, the island that writes `data-run` (U-4).
export function Board(props: { stateRoute: boolean }): ReactNode {
  const { ui, contextCards, tools } = registry.config;
  return (
    <RunAttributes>
      <h1 className="sr-only">{registry.config.identity.name}</h1>
      <Wires
        contextKeys={contextCards.map((card) => card.id)}
        tools={tools.map((tool) => tool.name)}
        words={ui.tickets}
        stateRoute={props.stateRoute}
      />
      <ContextColumn />
      <div className="mid">
        <AskRegion />
        <GateCard />
        <AgentCard />
        <TimelineCard />
      </div>
      <ToolColumn />
      {/* Until S-5 the draft card sends to the mock; a flagged build passes the browser tests'
        target, which posts to an intercepted `/api/contact` only under `?contact=endpoint` (spec 03
        section 8.4, D-057, D-059 item 2). S-5 passes `CONTACT_PATH` here in every build. */}
      <Drawer contactTarget={props.stateRoute ? TEST_CONTACT_TARGET : null} />
      <LiveRegion words={{ loop: loopWords(ui.agent.loop), approval: ui.live.approval }} />
    </RunAttributes>
  );
}
