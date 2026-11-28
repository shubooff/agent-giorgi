"use client";

import type { ReactNode } from "react";
import { startRun } from "./run-adapter";

export type Chip = {
  readonly id: string;
  readonly label: string;
};

/**
 * One real `<button data-chip-id>` per featured query, in config order and so in tab order
 * (spec 02 section 9). A click calls `startRun(id)` and nothing else: which trace that id plays,
 * and what happens while it plays, belong to R-1 behind `run-adapter.ts`.
 *
 * The chips stay enabled for the whole of a run and a second click restarts it (ruling P4,
 * 2026-11-28, which supersedes spec 02 section 9's "the chips are disabled" — the spec is
 * corrected in this pull request).
 */
export function QueryChips({ chips }: { chips: readonly Chip[] }): ReactNode {
  return (
    <div className="ag-chips">
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          className="ag-chip"
          data-chip-id={chip.id}
          onClick={() => startRun(chip.id)}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}
