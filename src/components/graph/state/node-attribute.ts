"use client";

import { type RefObject, useEffect } from "react";

/**
 * Writes one attribute on an ancestor of a client part.
 *
 * A node is server-rendered and stays a Server Component; only the small parts that subscribe to a
 * store slice are client ones, and they sit inside the node rather than wrapping it. A child
 * cannot set an ancestor's attribute declaratively, so it reaches it through its own ref — by
 * `closest`, not by a document query, so a node rendered twice on a page (the component sheet at
 * `/e2e/states`) never has one part writing another node's attribute.
 *
 * The server already rendered the resting value, so with JavaScript off the page is still correct
 * and nothing here runs (spec 02 section 6).
 */
export function useAncestorAttribute(
  ref: RefObject<Element | null>,
  selector: string,
  name: string,
  value: string,
): void {
  useEffect(() => {
    const target = ref.current?.closest(selector);
    if (target === null || target === undefined) return;
    target.setAttribute(name, value);
  }, [ref, selector, name, value]);
}

export const NODE_SELECTOR = "[data-node-id]";

/** The tool's wrapper, which the design system reads the status from for its IN / OUT strip. */
export const TOOL_SELECTOR = ".ag-tool";
