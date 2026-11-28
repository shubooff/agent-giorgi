import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { layout, type LayoutNode } from "@/lib/graph/layout";
import { worldCss } from "./fit";
import { AgentNode } from "./nodes/AgentNode";
import { CheckNode } from "./nodes/CheckNode";
import { ItemChip } from "./nodes/ItemChip";
import { LeafNode } from "./nodes/LeafNode";
import { ToolNode } from "./nodes/ToolNode";
import { WorldLayer } from "./WorldLayer";

/**
 * The world, rendered on the server from `layout.ts` and the configuration (rule 9). Every node,
 * every edge path, every zone bracket and every packet track is in the first HTML; the only client
 * code here is `WorldLayer`'s one transform, and with JavaScript off the stylesheet's width-step
 * default stands in for it (spec 02 section 5).
 *
 * Four layers inside the moved and scaled one, in paint order:
 *
 * 1. `.world-edges` — one SVG holding the zone brackets and every edge path. `aria-hidden`: the
 *    edges are decoration, and the run's order is the timeline's to carry (spec 03, R-6).
 * 2. `.world-zones` — the zone labels, positioned absolutely because an SVG `<text>` would scale
 *    its own glyphs separately from the rest of the layer.
 * 3. `.world-packets` — one dot per edge that carries a packet, parked at `offset-distance: 0`
 *    and invisible. **This is the seam G-6 uses**: a packet is already attached to its edge by
 *    `data-edge-id` and by an `offset-path` the server wrote, so the choreography has only to
 *    animate `offset-distance` when that edge's counter moves.
 * 4. `.world-nodes` — one `.node-at` wrapper per node, placed by `--x` and `--y`, holding the node.
 *
 * The dot grid and the crosshairs are the page frame's, not the world's (G-7): a hairline inside a
 * layer scaled to 0.4 would disappear, and the world moves under them.
 */
export function GraphView(): ReactNode {
  const world = layout(registry.config, registry.items);
  const toolCount = world.nodes.filter((node) => node.kind === "tool").length;

  return (
    <>
      <style precedence="graph" href="world-geometry">
        {worldCss(world)}
      </style>
      <WorldLayer world={world}>
        <svg
          className="world-edges"
          viewBox={`0 0 ${String(world.world.w)} ${String(world.world.h)}`}
          aria-hidden="true"
          focusable="false"
        >
          {world.zones.map((zone) => (
            <path key={zone.key} className="ag-zone" data-zone={zone.key} d={zone.d} />
          ))}
          {world.edges.map((edge) => (
            <path
              key={edge.id}
              className="ag-edge"
              data-edge-id={edge.id}
              data-kind={edge.kind}
              d={edge.d}
            />
          ))}
        </svg>

        <div className="world-zones" aria-hidden="true">
          {world.zones.map((zone) => (
            <span
              key={zone.key}
              className="ag-zone-label"
              data-zone={zone.key}
              style={{ left: `${String(zone.labelX)}px`, top: `${String(zone.labelY)}px` }}
            >
              {zone.label}
            </span>
          ))}
        </div>

        <div className="world-packets" aria-hidden="true">
          {world.edges
            .filter((edge) => edge.live)
            .map((edge) => (
              <span
                key={edge.id}
                className="ag-packet"
                data-edge-id={edge.id}
                data-kind={edge.kind}
              />
            ))}
        </div>

        <div className="world-nodes">
          {world.nodes.map((node) => (
            <div
              key={node.id}
              className="node-at"
              style={{ "--x": node.x, "--y": node.y } as React.CSSProperties}
            >
              <NodeOf node={node} toolCount={toolCount} />
            </div>
          ))}
        </div>
      </WorldLayer>
    </>
  );
}

function NodeOf({ node, toolCount }: { node: LayoutNode; toolCount: number }): ReactNode {
  switch (node.kind) {
    case "agent":
      return <AgentNode node={node} config={registry.config} toolCount={toolCount} />;
    case "tool":
      return <ToolNode node={node} />;
    case "chip":
      return <ItemChip node={node} />;
    case "check":
      return <CheckNode node={node} />;
    // The answer output is a slice of the run state, not a node with calls (spec 02 section 4.1).
    case "output":
      return <LeafNode node={node} line="output" />;
    // The content registry and the machine protocols are world furniture: no run touches them,
    // and their boxes are two lines tall, so they carry a title and a URI and nothing else.
    case "registry":
    case "protocol":
      return <LeafNode node={node} line="none" />;
    default:
      return <LeafNode node={node} />;
  }
}
