"use client";

import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { APP_ROOT_ID } from "@/components/shell/app-root";
import {
  useEvalChecks,
  useEvents,
  useOutput,
  usePendingApproval,
  useRunMeta,
  useVerdict,
} from "@/lib/graph/store";
import { tokens } from "@/lib/motion/tokens";
import type { UiBlock } from "@/lib/schema";
import { runFinishTelemetry, verdictTelemetry } from "@/lib/telemetry/events";
import { BlockView } from "./blocks/BlockView";
import { RunWaterfall } from "./blocks/RunWaterfall";
import { Icon } from "./Icon";
import { APPROVE_BUTTON_ID } from "./ids";
import { springStage } from "./spring";
import { useNarrative } from "./stage-store";
import { useMobileSheet, useReducedMotion } from "./use-stage";

export const STAGE_HEADING_ID = "stage-heading";

const CLOSE_LABEL = "Close artifact stage";
const IDLE_HEADING = "Artifact stage";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * R-2 (#24): the artifact stage of spec 03 section 3 and spec 07 section 3.10.
 *
 * It is in the HTML from the first paint, parked and `visibility: hidden`, so its content needs no
 * hydration to exist. It opens **when the output becomes active** — the first `block` event — and
 * not at `run-finish`, because a contact run puts its form on the stage while the run is still
 * awaiting a decision (spec 03 section 5).
 *
 * On desktop it is a `complementary` landmark: not a modal, it never traps focus, and `Tab` leaves
 * it normally. On a phone it is a modal `dialog` and does trap focus, because it covers the page.
 * `Esc` closes it and returns focus to whatever opened it, **except while an approval is pending**,
 * when it does nothing at all (R14) — `DENY` is the way out, and an `Esc` that silently denied
 * would send a decision the visitor did not make.
 *
 * It does nothing to the graph: `data-stage` is written here, on the stage root and on the app
 * root, and the camera session reads it (D-026).
 */
export function ArtifactStage(): ReactNode {
  const output = useOutput();
  const meta = useRunMeta();
  const checks = useEvalChecks();
  const verdict = useVerdict();
  const pending = usePendingApproval();
  const narrative = useNarrative();
  const blocks = useBlocks();
  const sheet = useMobileSheet();
  const reducedMotion = useReducedMotion();

  const root = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const trigger = useRef<Element | null>(null);
  // Which run the visitor closed the stage for. `open` is derived from it rather than being a state
  // the effects write, so a run that reaches its first block opens the stage during that render and
  // a new run reopens it without anything having to reset a flag.
  const [closedFor, setClosedFor] = useState<string | null>(null);

  const open = output.status !== "idle" && closedFor !== meta.runId;

  // The trigger is whatever had focus when the output became active — the chip, or the prompt
  // input. It is recorded rather than passed in, because the stage is opened by a run and not by a
  // control of its own (spec 03 section 3). This effect must stay above the one that moves focus.
  useEffect(() => {
    if (!open) return;
    if (trigger.current === null && document.activeElement !== document.body) {
      trigger.current = document.activeElement;
    }
  }, [open]);

  // One move, two things told about it (ruling P10): `data-stage` flips on both roots and the
  // spring starts, with `STAGE_MOVE_EVENT` on the app root so the camera can start the same spring
  // on the graph in the same frame. The stage never animates the graph itself.
  useEffect(() => {
    const element = root.current;
    if (element === null) return;
    const appRoot = document.getElementById(APP_ROOT_ID);
    appRoot?.setAttribute("data-stage", open ? "open" : "closed");
    const animation = springStage(element, open ? "open" : "closed", {
      sheet,
      reducedMotion,
      notify: appRoot,
    });
    return () => {
      animation?.stop();
    };
  }, [open, sheet, reducedMotion]);

  // Focus moves to the heading on open, and to the approval's primary button while one is pending
  // (spec 07 section 3.10). The pending case wins. The button is found by id rather than by a ref,
  // so the contact card stays a leaf that knows nothing about the stage.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      const approve = pending === null ? null : document.getElementById(APPROVE_BUTTON_ID);
      (approve ?? heading.current)?.focus({ preventScroll: true });
    }, tokens.duration.fast);
    return () => {
      clearTimeout(timer);
    };
  }, [open, pending]);

  const close = useCallback(() => {
    if (pending !== null) return;
    setClosedFor(meta.runId);
    const previous = trigger.current;
    trigger.current = null;
    if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
  }, [pending, meta.runId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || pending !== null) return;
      event.preventDefault();
      close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, pending, close]);

  useFocusTrap(root, open && sheet);

  const telemetry =
    meta.usage === null || meta.totalMs === null
      ? null
      : runFinishTelemetry(meta.usage, meta.totalMs);

  return (
    <aside
      ref={root}
      className="stage ag-stage"
      data-region="stage"
      data-stage={open ? "open" : "closed"}
      aria-label={IDLE_HEADING}
      {...(sheet && open ? ({ role: "dialog", "aria-modal": true } as const) : {})}
    >
      <div className="ag-stage__head">
        <div className="ag-stage__title-row">
          <h2 className="ag-title" id={STAGE_HEADING_ID} ref={heading} tabIndex={-1}>
            {meta.prompt ?? IDLE_HEADING}
          </h2>
          <button
            type="button"
            className="ag-stage__close"
            aria-label={CLOSE_LABEL}
            onClick={close}
          >
            <CloseIcon />
          </button>
        </div>
        {meta.queryId === null ? null : <span className="ag-tag">{meta.queryId}</span>}
        {/* Ruling P16: a failure keeps its coral and gains the triangle and the words. */}
        {checks === null || verdict === null ? null : (
          <p className="ag-stage__verdict" data-part="verdict-line" data-verdict={verdict}>
            {verdict === "verified" ? null : <Icon name="warning" />}
            {verdictTelemetry(checks, verdict)}
          </p>
        )}
      </div>

      <div className="ag-stage__body">
        {narrative === "" ? null : <p className="ag-body ag-stage__prose">{narrative}</p>}
        {blocks.map((block) => (
          <BlockView key={block.id} block={block} />
        ))}
        <RunWaterfall />
      </div>

      <div className="ag-stage__foot" data-part="telemetry">
        {telemetry}
      </div>
    </aside>
  );
}

function CloseIcon(): ReactNode {
  return (
    <svg className="ag-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5" />
    </svg>
  );
}

// The blocks are the run's own `block` events, in arrival order (spec 03 section 3). A later block
// with the same id replaces the earlier one, which is how the contact card moves through its states
// without the stage keeping a copy of it (spec 03 section 5).
function useBlocks(): readonly UiBlock[] {
  const events = useEvents();
  const byId = new Map<string, UiBlock>();
  for (const event of events) {
    if (event.type === "block") byId.set(event.block.id, event.block);
  }
  return [...byId.values()];
}

// The phone sheet covers the page, so it is the one state in which the stage is a modal and keeps
// focus inside itself. `Tab` and `Shift+Tab` cycle; nothing else changes.
function useFocusTrap(root: RefObject<HTMLElement | null>, trap: boolean): void {
  useEffect(() => {
    if (!trap) return;
    const element = root.current;
    if (element === null) return;

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Tab") return;
      const focusable = [...element.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (first === undefined || last === undefined) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [root, trap]);
}
