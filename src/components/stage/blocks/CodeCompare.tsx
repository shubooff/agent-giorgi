import type { ReactNode } from "react";
import type { CodeCompareBlock, CodeCompareSide } from "@/lib/schema";
import { SampleTag } from "./SampleTag";

/**
 * `code-compare` (spec 11 §7). The two handlers the ADR's own variants carry, side by side — the
 * same two strings the ADR card's variants describe, so the block and the card cannot disagree.
 *
 * One column in the 520px stage and two where there is room, by a container query on the card: the
 * block does not know where it is.
 */
export function CodeCompare({ block }: { block: CodeCompareBlock }): ReactNode {
  return (
    <div className="ag-card ag-code-compare" data-region="block-code">
      <SampleTag sample={block.sample} />
      <h3 className="ag-title">{block.title}</h3>
      <span className="ag-mono-telemetry">{block.language}</span>
      <div className="ag-codecols">
        <Side side={block.naive} />
        <Side side={block.enterprise} />
      </div>
    </div>
  );
}

function Side({ side }: { side: CodeCompareSide }): ReactNode {
  // The `<pre>` scrolls sideways, so it has to be reachable by keyboard and have a name: axe's
  // `scrollable-region-focusable` is a serious violation otherwise, and a reader who cannot scroll
  // it cannot read the second half of a line.
  return (
    <div className="ag-codecol">
      <span className="ag-mono-badge ag-muted">{side.label}</span>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region must
          be reachable by keyboard, which is axe's `scrollable-region-focusable`: a reader who
          cannot scroll it cannot read the second half of a line. The named region is what gives it
          an accessible name. */}
      <pre className="ag-code" tabIndex={0} role="region" aria-label={`${side.label} handler`}>
        <code>{side.code}</code>
      </pre>
    </div>
  );
}
