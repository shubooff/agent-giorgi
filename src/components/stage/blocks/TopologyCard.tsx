import type { ReactNode } from "react";
import type { TopologyCardBlock } from "@/lib/schema";
import { SampleTag } from "./SampleTag";

/**
 * `topology-card` (spec 03 §4). The cluster's label and caption, the items it returned with each
 * item's kind, and the measured `durationMs` — which the caller recorded, not this component.
 *
 * An empty cluster produces no block at all (spec 01 §4), so this never renders an empty list.
 */
export function TopologyCard({ block }: { block: TopologyCardBlock }): ReactNode {
  return (
    <div className="ag-card" data-region="block-topology">
      <SampleTag sample={block.sample} />
      <h3 className="ag-title">{block.cluster.label}</h3>
      {/* The cluster's id, not its `memory://` URI: rule 15 keeps every URI literal in the config
          and the registry, and a block reads neither (D-003). */}
      <span className="ag-mono-uri">{block.cluster.id}</span>
      <p className="ag-body ag-muted">{block.cluster.caption}</p>
      <div className="ag-topo">
        {block.items.map((item) => (
          <div className="ag-topo__row" key={item.id}>
            <span className="ag-mono-badge ag-topo__kind">{item.kind}</span>
            <span className="ag-label">{item.title}</span>
            <span className="ag-cite ag-topo__id">{item.id}</span>
          </div>
        ))}
      </div>
      <span className="ag-mono-telemetry" data-part="telemetry">
        {`${block.items.length} items · ${block.durationMs}ms`}
      </span>
    </div>
  );
}
