import type { ReactNode } from "react";
import type { SequenceDiagramBlock } from "@/lib/schema";
import { SampleTag } from "./SampleTag";

// Geometry, in the SVG's own user units. The lane width is spec 11 §7's 118: four lanes in the
// 520px stage are wider than it, which is why the wrapper scrolls rather than the diagram shrinking.
const LANE_W = 118;
const HEAD_Y = 12;
const LANE_TOP = 20;
const FIRST_STEP_Y = 50;
const STEP_GAP = 42;
const BOTTOM_PAD = 20;
const ARROW_HEAD = 6;

/**
 * `sequence-diagram` (spec 11 §7). Hairline lanes and arrows, drawn from the block's own `lanes`
 * and `steps`, which came from the ADR. Nothing here is computed from anything else, and the
 * diagram cannot show a participant the corpus does not hold.
 */
export function SequenceDiagram({ block }: { block: SequenceDiagramBlock }): ReactNode {
  const width = block.lanes.length * LANE_W;
  const height = FIRST_STEP_Y + block.steps.length * STEP_GAP + BOTTOM_PAD;
  const laneX = (index: number): number => index * LANE_W + LANE_W / 2;

  return (
    <div className="ag-card" data-region="block-sequence">
      <SampleTag sample={block.sample} />
      <h3 className="ag-title">{block.title}</h3>
      <div className="ag-seq__scroll">
        <svg
          className="ag-seq"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          role="img"
          aria-label={`${block.title}: ${block.steps
            .map((step) => `${block.lanes[step.from]} to ${block.lanes[step.to]}, ${step.label}`)
            .join("; ")}`}
        >
          {block.lanes.map((lane, index) => (
            <g key={lane}>
              <text className="ag-seq__lanehead" x={laneX(index)} y={HEAD_Y} textAnchor="middle">
                {lane}
              </text>
              <line
                className="ag-seq__lane"
                x1={laneX(index)}
                y1={LANE_TOP}
                x2={laneX(index)}
                y2={height - 8}
              />
            </g>
          ))}
          {block.steps.map((step, index) => {
            const y = FIRST_STEP_Y + index * STEP_GAP;
            const from = laneX(step.from);
            const to = laneX(step.to);
            const direction = to > from ? 1 : -1;
            return (
              <g key={`${step.from}-${step.to}-${step.label}`}>
                <line
                  className="ag-seq__arrow"
                  x1={from}
                  y1={y}
                  x2={to - direction * (ARROW_HEAD - 1)}
                  y2={y}
                />
                <path
                  className="ag-seq__head"
                  d={`M ${to} ${y} l ${-direction * ARROW_HEAD} -3.5 l 0 7 z`}
                />
                <text x={(from + to) / 2} y={y - 7} textAnchor="middle">
                  {step.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
