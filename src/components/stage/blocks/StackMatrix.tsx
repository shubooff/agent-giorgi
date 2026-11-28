import type { ReactNode } from "react";
import type { StackMatrixBlock } from "@/lib/schema";
import { SampleTag } from "./SampleTag";

/**
 * `stack-matrix` (spec 03 §4). A `<table>` with a row group per category, in the order the block's
 * own `categories` list gives, and `depth` as a labelled cell — never a bar whose length would
 * imply a measurement nobody took (rule 3). A category with no rows is omitted.
 */
export function StackMatrix({ block }: { block: StackMatrixBlock }): ReactNode {
  const groups = block.categories
    .map((category) => ({
      category,
      rows: block.rows.filter((row) => row.category === category),
    }))
    .filter((group) => group.rows.length > 0);

  return (
    <div className="ag-card" data-region="block-stack">
      <SampleTag sample={block.sample} />
      <h3 className="ag-title">Stack</h3>
      {/* The category is a group header row rather than a fourth column: in the 520px stage a
          four-column table leaves the "why" column too narrow to read, and a header row says the
          same thing with the same grouping. */}
      <table className="ag-table ag-stack">
        <thead>
          <tr>
            <th scope="col">Choice</th>
            <th scope="col">Depth</th>
            <th scope="col">Why</th>
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.category}>
            <tr>
              <th scope="colgroup" colSpan={3} className="ag-stack__group">
                {group.category}
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.id}>
                <td>
                  {row.name}
                  <br />
                  <span className="ag-mono-telemetry">since {row.since}</span>
                </td>
                <td>
                  <span className="ag-mono-badge">{row.depth}</span>
                </td>
                <td>{row.note}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
