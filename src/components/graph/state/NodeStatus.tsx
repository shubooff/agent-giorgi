"use client";

import { type ReactNode, useRef } from "react";
import { useNodeStatus, useNodeTelemetry } from "@/lib/graph/store";
import { NODE_SELECTOR, TOOL_SELECTOR, useAncestorAttribute } from "./node-attribute";
import { iconFor, StatusIcon } from "./StatusIcon";

/**
 * One node's `data-status` and its telemetry line, from that node's own slice of the store and
 * nothing else (spec 02 section 4.3). It renders the line itself, because the line's words change
 * with the run; the status goes on the node element above it.
 *
 * The server rendered this same element with the node's caption in it, which is what a node says
 * before a run has touched it — never a fabricated number (rule 3). The caption comes back whenever
 * the store has no telemetry for the node, so a restart returns the node to rest.
 */
export function NodeStatus({
  slug,
  caption,
  onTool = false,
}: {
  slug: string;
  caption: string;
  onTool?: boolean;
}): ReactNode {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const status = useNodeStatus(slug);
  const telemetry = useNodeTelemetry(slug);

  useAncestorAttribute(ref, NODE_SELECTOR, "data-status", status);
  // A tool's IN / OUT strip is outside the node element and takes its colour from the wrapper, so
  // the wrapper carries the same status. The node element is still the one `data-node-id` names.
  useAncestorAttribute(ref, onTool ? TOOL_SELECTOR : NODE_SELECTOR, "data-status", status);

  // Ruling P16: a coral state is coral **and** an icon **and** the words. The icon is beside the
  // line it belongs to, drawn in the colour that line already carries.
  const icon = iconFor(status);

  return (
    <p ref={ref} className="ag-node__telemetry" data-part="telemetry" data-telemetry>
      {icon === null ? null : <StatusIcon kind={icon} />}
      <span>{telemetry ?? caption}</span>
    </p>
  );
}
