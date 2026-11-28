"use client";

import { type RefObject, useEffect } from "react";

/**
 * Writes one attribute on the node element a client part lives inside.
 *
 * A node is server-rendered and stays a Server Component; only the small parts that subscribe to a
 * store slice are client ones, and they sit inside the node rather than wrapping it. A child
 * cannot set a parent's attribute declaratively, so it reaches the node through its own ref — by
 * `closest`, not by a document query, so a node rendered twice on a page (the component sheet at
 * `/e2e/states`) never has one part writing another node's attribute.
 *
 * The server already rendered the idle value, so with JavaScript off the page is still correct and
 * nothing here runs (spec 02 section 6).
 */
export function useNodeAttribute(
  ref: RefObject<Element | null>,
  name: string,
  value: string,
): void {
  useEffect(() => {
    const node = ref.current?.closest("[data-node-id]");
    if (node === null || node === undefined) return;
    node.setAttribute(name, value);
  }, [ref, name, value]);
}
