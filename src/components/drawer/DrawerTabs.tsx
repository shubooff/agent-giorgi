"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";
import type { DrawerTab } from "@/lib/schema";
import {
  useAnswerTransition,
  useDrawerStatusParts,
  useRunSnapshot,
  useRunTransition,
  useTraceCount,
} from "@/lib/run/store";
import {
  type DrawerMove,
  drawerHeight,
  drawerOnCards,
  drawerOnRun,
  tabForKey,
} from "@/lib/ui/drawer";
import { useSetUi, useUi, useUiSnapshot } from "@/lib/ui/store";

// Spec 03 section 5.1: the drawer's island. It renders the whole drawer — the tablist, the status
// line, the toggle and the four panels, whose contents arrive from the server as `panels` — so every
// attribute it changes is on its own elements (D-042).
//
// Which tab is selected and whether the drawer is open are UI state (spec 02 section 9.2); the
// status line and the trace count are the run's, through the run store's selectors. The drawer opens
// and closes by `transform` alone (drawer.css): this island sets `data-drawer` and the measured open
// height, `--drawer-h`, and never animates. On a phone the CSS keeps it in the page flow and always
// expanded, so opening and closing there change nothing that shows; the handlers that would act on
// what the visitor cannot see (Esc, a click outside) check the toggle, which a phone hides, rather
// than read the viewport (spec 02 section 3.5).

type TabLabel = { readonly tab: DrawerTab; readonly label: string };

const TEXT_FIELD = "input, textarea, select, [contenteditable='true']";
// v18's rule for a click on the board outside the drawer: one on a control does not close it.
const CONTROL = "button, input, textarea, select, a, form, [role='tab']";

export function DrawerTabs(props: {
  readonly label: string;
  readonly tabsLabel: string;
  readonly tabs: readonly TabLabel[];
  // The status line before any run (spec 02 section 7.6 owns the words after).
  readonly status: string;
  readonly toggle: string;
  readonly panels: Readonly<Record<DrawerTab, ReactNode>>;
}): ReactNode {
  const open = useUi((state) => state.drawerOpen);
  const tab = useUi((state) => state.tab);
  const setUi = useSetUi();
  const getUi = useUiSnapshot();
  const getRun = useRunSnapshot();
  const parts = useDrawerStatusParts();
  const traceCount = useTraceCount();

  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<Partial<Record<DrawerTab, HTMLButtonElement | null>>>({});
  const paneRefs = useRef<Partial<Record<DrawerTab, HTMLDivElement | null>>>({});
  // The element that had focus when the visitor opened the drawer (spec 03 section 5.1). Cleared on
  // every close and on a run-driven open, so a close after the run opened the drawer falls back to the
  // selected tab instead of an opener from an earlier open (review of batch b-8, finding 5).
  const openerRef = useRef<Element | null>(null);

  const order = props.tabs.map((entry) => entry.tab);

  // Desktop and tablet only: a phone hides the toggle (`display: none`), and its drawer has no
  // closed state. Read from the toggle's computed style, not `checkVisibility()`, which Safari has
  // only from 17.4 while Next 16's default targets include 16.4 (review of batch b-8, finding 1).
  const closes = (): boolean => {
    const toggle = toggleRef.current;
    return toggle !== null && getComputedStyle(toggle).display !== "none";
  };

  const openByVisitor = (next: DrawerTab): void => {
    if (!getUi().drawerOpen) openerRef.current = document.activeElement;
    setUi({ drawerOpen: true, tab: next });
    tabRefs.current[next]?.focus();
  };

  const closeByVisitor = (): void => {
    const section = sectionRef.current;
    const focusInside = section !== null && section.contains(document.activeElement);
    const opener = openerRef.current;
    openerRef.current = null;
    setUi({ drawerOpen: false });
    if (!focusInside) return;
    const body = bodyRef.current;
    if (opener instanceof HTMLElement && opener.isConnected && !body?.contains(opener)) {
      opener.focus();
    } else {
      tabRefs.current[getUi().tab]?.focus();
    }
  };

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const next = tabForKey(order, getUi().tab, event.key);
    if (next === null) return;
    event.preventDefault();
    openByVisitor(next);
  };

  const onToggle = (): void => {
    if (getUi().drawerOpen) closeByVisitor();
    else openByVisitor(getUi().tab);
  };

  // A run that opens or closes the drawer forgets the visitor's opener; one that only switches the
  // tab of a drawer the visitor opened keeps it.
  const moveByRun = (move: DrawerMove): void => {
    if (move.drawerOpen !== getUi().drawerOpen) openerRef.current = null;
    setUi(move);
  };

  // Run transitions (spec 03 section 5.1, spec 07 section 4.1): a run-start closes it, the first card
  // and the finish open it; focus stays where it is.
  useRunTransition((next, previous) => {
    const move = drawerOnRun(next, previous);
    if (move !== null) moveByRun(move);
  });

  useAnswerTransition((next, previous) => {
    if (next.runId === null || next.runId !== getRun().runId) return;
    const before = previous.runId === next.runId ? previous.cards.length : 0;
    const move = drawerOnCards(before, next.cards.length, getUi().drawerOpen);
    if (move !== null) moveByRun(move);
  });

  // Esc closes the open drawer on desktop and tablet (spec 03 section 3.4): not from a text field,
  // whose Esc is the ask box's, and not while an approval is pending.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (!getUi().drawerOpen || !closes()) return;
      if (event.target instanceof Element && event.target.closest(TEXT_FIELD) !== null) return;
      if (getRun().approval?.state === "pending") return;
      closeByVisitor();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  });

  // A click on the board outside the drawer that is not on a control closes it (v18).
  useEffect(() => {
    const onClick = (event: MouseEvent): void => {
      const section = sectionRef.current;
      const board = section?.parentElement ?? null;
      const target = event.target;
      if (section === null || board === null || !(target instanceof Element)) return;
      if (!getUi().drawerOpen || !closes()) return;
      if (!board.contains(target) || section.contains(target)) return;
      if (target.closest(CONTROL) !== null) return;
      openerRef.current = null;
      setUi({ drawerOpen: false });
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
    };
  });

  // The open height fits the selected panel (spec 03 section 5.1), measured whenever the panel, the
  // bar or the board changes size. It is kept while closed, so opening only moves the drawer. The
  // island writes `--drawer-h` on its own section and React renders no style there.
  useEffect(() => {
    const section = sectionRef.current;
    const head = headRef.current;
    const body = bodyRef.current;
    const pane = paneRefs.current[tab];
    const board = section?.parentElement ?? null;
    if (section === null || head === null || body === null || pane == null || board === null) {
      return;
    }
    const measure = (): void => {
      const padding = getComputedStyle(body);
      const content =
        pane.getBoundingClientRect().height +
        parseFloat(padding.paddingTop) +
        parseFloat(padding.paddingBottom);
      const style = getComputedStyle(section);
      // Fixed to the viewport on a tablet that scrolls: the cap is the viewport less the top bar.
      const over =
        style.position === "fixed"
          ? window.innerHeight - parseFloat(style.getPropertyValue("--size-top-h"))
          : board.clientHeight;
      const value = `${drawerHeight(head.offsetHeight, content, over)}px`;
      if (section.style.getPropertyValue("--drawer-h") === value) return;
      // The closed drawer's transform holds `--drawer-h`, so a new height would slide it over the
      // drawer's duration as if it were opening. A closed drawer takes the new height with its
      // transition off for that one style change; the open one has no transform to move.
      const closed = section.dataset.drawer !== "open";
      if (closed) section.style.transition = "none";
      section.style.setProperty("--drawer-h", value);
      if (closed) {
        section.getBoundingClientRect();
        section.style.removeProperty("transition");
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(pane);
    observer.observe(head);
    observer.observe(board);
    return () => {
      observer.disconnect();
    };
  }, [tab]);

  return (
    <section
      className="drawer"
      data-region="drawer"
      data-drawer={open ? "open" : "closed"}
      aria-label={props.label}
      ref={sectionRef}
    >
      <div className="drawer__h" ref={headRef}>
        <div className="dtabs" role="tablist" aria-label={props.tabsLabel}>
          {props.tabs.map((entry) => (
            <button
              className="dtab type-mono-badge"
              type="button"
              role="tab"
              key={entry.tab}
              id={`tab-${entry.tab}`}
              data-tab={entry.tab}
              aria-selected={entry.tab === tab}
              aria-controls={`panel-${entry.tab}`}
              tabIndex={entry.tab === tab ? 0 : -1}
              ref={(element) => {
                tabRefs.current[entry.tab] = element;
              }}
              onClick={() => {
                openByVisitor(entry.tab);
              }}
              onKeyDown={onTabKey}
            >
              {entry.label}
              {entry.tab === "trace" ? (
                <>
                  {" "}
                  · <span>{traceCount}</span>
                </>
              ) : null}
            </button>
          ))}
        </div>
        <span className="dstat type-mono-badge" data-part="drawer-status">
          {parts === null
            ? props.status
            : parts.map((part, index) =>
                part.tone === null ? (
                  part.text
                ) : (
                  // The parts are a fixed sequence for one status, so the index is a stable key.
                  // oxlint-disable-next-line react/no-array-index-key
                  <span className={part.tone} key={index}>
                    {part.text}
                  </span>
                ),
              )}
        </span>
        <button
          className="dtog"
          type="button"
          aria-label={props.toggle}
          aria-expanded={open}
          ref={toggleRef}
          onClick={onToggle}
        >
          ▴
        </button>
      </div>
      <div className="drawer__b" ref={bodyRef}>
        {props.tabs.map((entry) => (
          <div
            className="pane"
            key={entry.tab}
            id={`panel-${entry.tab}`}
            role="tabpanel"
            aria-labelledby={`tab-${entry.tab}`}
            hidden={entry.tab !== tab}
            ref={(element) => {
              paneRefs.current[entry.tab] = element;
            }}
          >
            <h2 className="pane__h type-mono-badge">{entry.label}</h2>
            {props.panels[entry.tab]}
          </div>
        ))}
      </div>
    </section>
  );
}
