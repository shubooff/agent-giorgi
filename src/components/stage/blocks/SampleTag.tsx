import type { ReactNode } from "react";

/**
 * The `SAMPLE` tag of D-016. It is on the block, not on each row, so one glance says the whole
 * block is sample content. `--color-text-muted` rather than `text-faint` (ruling P11): it is live
 * metadata, not disabled text.
 */
export function SampleTag({ sample }: { sample: boolean }): ReactNode {
  if (!sample) return null;
  return <span className="ag-tag">Sample</span>;
}
