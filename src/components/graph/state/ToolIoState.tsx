"use client";

import { type ReactNode, useMemo } from "react";
import { useEvents } from "@/lib/graph/store";
import { summariseInput } from "@/lib/telemetry/events";

// Nothing has been sent or returned yet. An em dash, not an empty line and not a guessed
// signature: the strip's space is always reserved, so it has to say something, and what it says is
// that there is no value (rule 3).
export const IO_EMPTY = "—";

// `.ag-io__line` is a flex row so the key can sit beside the value, and a flex container cannot
// ellipsise its own text; the value therefore goes in `.ag-io__val`, which can.

/**
 * A tool's `IN` and `OUT` lines, from this run's own call to that tool: `IN` is the `tool-call`'s
 * `input`, summarised by `src/lib/telemetry/`; `OUT` is the `tool-result`'s own `summary`, or the
 * `tool-error`'s message. Both are event fields.
 *
 * It reads `useEvents()` rather than the call record, because the call record keeps the tool's name
 * and its timings but not what was sent or came back — those live on the events. The array's
 * identity changes once per accepted event, so the rows are built in `useMemo` and the four strips
 * re-read only when the run moves.
 */
export function ToolIoState({ slug }: { slug: string }): ReactNode {
  const events = useEvents();

  const lines = useMemo(() => {
    let input: string | null = null;
    let output: string | null = null;
    for (const event of events) {
      if (!("nodeSlug" in event) || event.nodeSlug !== slug) continue;
      if (event.type === "tool-call") {
        input = summariseInput(event.input);
        output = null;
      }
      if (event.type === "tool-result") output = event.summary;
      if (event.type === "tool-error") output = event.message;
    }
    return { input, output };
  }, [events, slug]);

  return (
    <>
      <span
        className="ag-io__line"
        data-io="in"
        {...(lines.input === null ? {} : { "data-filled": "" })}
      >
        <span className="ag-io__key">IN</span>
        <span className="ag-io__val">{lines.input ?? IO_EMPTY}</span>
      </span>
      <span
        className="ag-io__line"
        data-io="out"
        {...(lines.output === null ? {} : { "data-filled": "" })}
      >
        <span className="ag-io__key">OUT</span>
        <span className="ag-io__val">{lines.output ?? IO_EMPTY}</span>
      </span>
    </>
  );
}
