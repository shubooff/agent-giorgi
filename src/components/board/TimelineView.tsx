import type { CSSProperties, ReactNode } from "react";
import type { TimelineDrawing } from "@/lib/run/timeline";
import type { AgentConfig } from "@/lib/schema";

// The run timeline's markup for one drawing (spec 02 §8, spec 07 §3.6). No hooks and no directive:
// the RunTimeline island renders it from the run store, and `/e2e/states` renders it from
// `lanes()` over a played fixture (D-042 item 1), so a run looks the same in both places. Every
// position is a percentage of the axis from the drawing, so nothing is measured; the look of each
// segment kind, an open segment and an error is CSS (timeline.css), keyed on `data-seg`,
// `data-open` and `data-error`.

function at(fraction: number): CSSProperties {
  return { "--f": fraction } as CSSProperties;
}

// `--w` repeats the width so the CSS can keep a short bar's padding inside it: a bar is exactly as
// wide as its measured duration, never widened by its own padding.
function bar(left: number, width: number): CSSProperties {
  return { left: `${left}%`, width: `${width}%`, "--w": `${width}%` } as CSSProperties;
}

export function TimelineView(props: {
  readonly ui: AgentConfig["ui"]["timeline"];
  readonly view: TimelineDrawing;
}): ReactNode {
  const { ui, view } = props;
  return (
    <section className="node run" data-region="timeline" aria-label={ui.title}>
      <div className="run__h">
        <h2 className="type-mono-badge">{ui.title}</h2>
        <span className="run__meta type-mono-badge" data-part="run-meta">
          {view.meta}
        </span>
      </div>
      <figure
        className="run__lanes"
        aria-label={view.empty ? undefined : view.meta}
        data-open={view.live ? "" : undefined}
      >
        {view.empty ? (
          <div className="run__empty">{ui.empty}</div>
        ) : (
          <>
            {view.rows.map((row) => (
              <div className="run__row" key={row.key} data-lane={row.key}>
                <div className="run__l">{row.label}</div>
                <div className="run__t">
                  {row.segments.map((segment) => (
                    <div
                      className="seg"
                      key={`${segment.kind}-${segment.left}`}
                      role="img"
                      data-seg={segment.kind}
                      data-open={segment.open ? "" : undefined}
                      data-error={segment.error ? "" : undefined}
                      title={segment.name}
                      aria-label={segment.name}
                      style={bar(segment.left, segment.width)}
                    >
                      {segment.text}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <div className="run__row" data-lane="events">
              <div className="run__l">{view.eventsLabel}</div>
              <div className="run__t run__t--ev" aria-hidden="true">
                {view.ticks.map((tick) => (
                  <div
                    className={`tick tick--${tick.signal}`}
                    key={tick.seq}
                    data-open={tick.open ? "" : undefined}
                    title={tick.title}
                    style={{ left: `${tick.left}%` }}
                  />
                ))}
              </div>
            </div>
            <div className="run__grid" aria-hidden="true" style={at(0.25)} />
            <div className="run__grid" aria-hidden="true" style={at(0.5)} />
            <div className="run__grid" aria-hidden="true" style={at(0.75)} />
            <div className="run__now" aria-hidden="true" style={at(view.now)} />
          </>
        )}
      </figure>
      <div className="run__axis" aria-hidden="true">
        <span />
        <div>
          <span>{view.axis[0]}</span>
          <span>{view.axis[1]}</span>
          <span>{view.axis[2]}</span>
        </div>
      </div>
    </section>
  );
}
