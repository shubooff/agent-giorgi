import type { ReactNode } from "react";
import { AskRegion } from "@/components/ask/AskRegion";
import { Drawer } from "@/components/drawer/Drawer";
import { registry } from "@/lib/content/registry";
import { initialState } from "@/lib/run/state";
import { AgentCard } from "./AgentCard";
import { ContextColumn } from "./ContextColumn";
import { GateCard } from "./GateCard";
import { TimelineCard } from "./TimelineCard";
import { ToolColumn } from "./ToolColumn";

// Spec 02 section 1: the board, server-rendered at rest. The wires layer and the ticket layer are
// empty here and drawn after hydration (Wires, U-10); the live region is spec 03 section 7.2's.
// The page's one <h1> is the owner's name, visually hidden because no board draws one.
export function Board(): ReactNode {
  return (
    <main className="board" data-region="board" data-run={initialState().status}>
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
      <div className="sr-only" data-part="live-region" aria-live="polite" />
    </main>
  );
}
