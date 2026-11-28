"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { APP_ROOT_ID } from "@/components/shell/app-root";
import { MODES, moveTab, type Mode } from "./modes";

/**
 * The three-tab mode switcher (spec 02 section 8, spec 07 sections 3.8 and 5). It renders on the
 * server too, so the tablist is in the first HTML and the selected tab is readable with no
 * JavaScript; hydration adds the arrow keys and writes `data-mode` on the app root.
 *
 * Activation follows focus: an arrow key selects the tab it moves to, because each mode's panel is
 * already in the page and switching costs no fetch (spec 02 section 8).
 *
 * TODO(#27, #39): give each tab `aria-controls` once the trace panel (R-5) and the MCP panel (P-4)
 * exist. Pointing it at an id that is not in the page is an accessibility defect of its own, so it
 * is left off until there is something to point at.
 */
export function ModeSwitcher({ initialMode }: { initialMode: Mode }): ReactNode {
  const [mode, setMode] = useState<Mode>(initialMode);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    document.getElementById(APP_ROOT_ID)?.setAttribute("data-mode", mode);
  }, [mode]);

  // The handler is on each tab rather than on the tablist, because the tablist itself is not
  // focusable in the ARIA pattern and so never receives a key event of its own.
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const next = moveTab(event.key, index, MODES.length);
    if (next === null) return;
    const target = MODES[next];
    if (target === undefined) return;
    event.preventDefault();
    setMode(target.id);
    tabs.current[next]?.focus();
  }

  return (
    <div className="ag-tabs" role="tablist" aria-label="View">
      {MODES.map((candidate, index) => {
        const selected = candidate.id === mode;
        return (
          <button
            key={candidate.id}
            type="button"
            className="ag-tab"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            data-mode={candidate.id}
            ref={(element) => {
              tabs.current[index] = element;
            }}
            onClick={() => setMode(candidate.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {candidate.label}
          </button>
        );
      })}
    </div>
  );
}
