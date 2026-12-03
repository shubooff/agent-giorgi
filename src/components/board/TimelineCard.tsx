import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { formatMs } from "@/lib/run/selectors";

// Spec 02 section 1, spec 07 section 3.6: the run timeline with no run — its head, the empty-state
// sentence and the axis at zero. RunTimeline (U-6) draws the lanes from lanes(events).
export function TimelineCard(): ReactNode {
  const { timeline } = registry.config.ui;
  return (
    <section className="node run" data-region="timeline" aria-label={timeline.title}>
      <div className="run__h">
        <h2 className="type-mono-badge">{timeline.title}</h2>
        <span className="run__meta type-mono-badge" data-part="run-meta">
          {timeline.idle}
        </span>
      </div>
      <figure className="run__lanes">
        <div className="run__empty">{timeline.empty}</div>
      </figure>
      <div className="run__axis" aria-hidden="true">
        <span />
        <div>
          <span>{formatMs(0)}</span>
          <span />
          <span />
        </div>
      </div>
    </section>
  );
}
