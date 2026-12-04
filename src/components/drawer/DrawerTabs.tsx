"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";
import type { DrawerTab } from "@/lib/schema";
import {
  useDrawerStatusParts,
  useRunSnapshot,
  useRunTransition,
  useTraceCount,
} from "@/lib/run/store";
import {
  type DrawerMove,
  drawerHeight,
  drawerOnAnswer,
  drawerOnRun,
  tabForKey,
} from "@/lib/ui/drawer";
import { useAnswerArrivals, useSetUi, useUi, useUiSnapshot } from "@/lib/ui/store";
import { usePlayQuery } from "@/components/replay/RunPlayer";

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
//
// The chips inside the panels (the welcome pane's start chips, the follow-ups and the suggestions
// under a refusal or an error) arrive from the server or from the answer's views without handlers;
// one delegated click on the panels plays the query a chip names (spec 03 section 4, U-9). The ask
// box's `/stack` and `/rules` reach the drawer as a `drawerRequest` in the UI store, which opens it
// as the visitor's own open (spec 03 section 3.3).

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
  const drawerRequest = useUi((state) => state.drawerRequest);
  const onArrival = useAnswerArrivals();
  const playQuery = usePlayQuery();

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
  // The last drawer request acted on, and the anchor it still has to focus once its tab's panel
  // shows. The tab is kept with the anchor: the request's own render still has the previous tab, so
  // the anchor waits for the render that selects its tab (review of batch b-9, finding 1).
  const handledRequest = useRef(0);
  const pendingAnchor = useRef<{ readonly tab: DrawerTab; readonly anchor: string } | null>(null);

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
    pendingAnchor.current = null;
    openByVisitor(next);
  };

  const onToggle = (): void => {
    pendingAnchor.current = null;
    if (getUi().drawerOpen) closeByVisitor();
    else openByVisitor(getUi().tab);
  };

  // A run that opens or closes the drawer forgets the visitor's opener; one that only switches the
  // tab of a drawer the visitor opened keeps it.
  const moveByRun = (move: DrawerMove): void => {
    if (move.drawerOpen !== getUi().drawerOpen) openerRef.current = null;
    setUi(move);
  };

  // Run transitions (spec 03 section 5.1, spec 07 section 4.1): a run-start closes it, the answer's
  // arrival and the finish open it; focus stays where it is.
  //
  // A new run replaces what the panels show, so focus inside them (a follow-up or start chip that
  // started the run) would fall to the page with the element it was on. It moves to the selected tab
  // first (D-047), also for a query that cannot be loaded, which leaves the drawer open (D-049).
  useRunTransition((next, previous) => {
    if (next.runId !== previous.runId && bodyRef.current?.contains(document.activeElement)) {
      tabRefs.current[getUi().tab]?.focus();
    }
    const move = drawerOnRun(next, previous);
    if (move !== null) moveByRun(move);
  });

  // `/stack` and `/rules` (spec 03 section 3.3): each new request opens the drawer on its tab as the
  // visitor's own open, so focus moves to the tab and an Esc or a close returns it to the ask box.
  // The effect runs after every render and acts once per request number.
  useEffect(() => {
    if (drawerRequest === null || drawerRequest.n === handledRequest.current) return;
    handledRequest.current = drawerRequest.n;
    pendingAnchor.current =
      drawerRequest.anchor === null
        ? null
        : { tab: drawerRequest.tab, anchor: drawerRequest.anchor };
    openByVisitor(drawerRequest.tab);
  });

  // The request's anchor takes focus, scrolled into view, once its own tab is selected and its
  // panel is no longer hidden. An anchor the panel does not have leaves focus on the tab; `/rules`
  // has one, the Colophon's house-rules heading (U-12). A tab the visitor picks drops it
  // (`onTabKey`, a click).
  useEffect(() => {
    const pending = pendingAnchor.current;
    if (pending === null || pending.tab !== tab) return;
    const pane = paneRefs.current[tab];
    if (pane == null || pane.hidden) return;
    pendingAnchor.current = null;
    const target = pane.querySelector<HTMLElement>(`#${CSS.escape(pending.anchor)}`);
    if (target === null) return;
    if (!target.hasAttribute("tabindex") && target.tabIndex < 0) target.tabIndex = -1;
    target.focus();
    target.scrollIntoView({ block: "nearest" });
  });

  // A chip in a panel plays its query (spec 03 section 4). The clicks reach the body from the chips'
  // own buttons, which carry the keyboard; the body itself is no control.
  useEffect(() => {
    const body = bodyRef.current;
    if (body === null) return;
    const onClick = (event: MouseEvent): void => {
      if (!(event.target instanceof Element)) return;
      const id = event.target.closest<HTMLElement>("[data-chip-id]")?.dataset.chipId;
      if (id !== undefined) playQuery(id);
    };
    body.addEventListener("click", onClick);
    return () => {
      body.removeEventListener("click", onClick);
    };
  });

  // The answer reaches the drawer (spec 07 section 4.1, the first `block`): the wires raise it when
  // the answer ticket lands, so the ticket flies to a closed drawer and is never under it, or at the
  // run's first card where no ticket flies. An arrival from a run the page has left opens nothing.
  useEffect(() =>
    onArrival((arrival) => {
      if (arrival.runId !== getRun().runId) return;
      const move = drawerOnAnswer(getUi().drawerOpen);
      if (move !== null) moveByRun(move);
    }),
  );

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
                pendingAnchor.current = null;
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
