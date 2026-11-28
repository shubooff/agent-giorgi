"use client";

import type { ReactNode } from "react";

// Spec 07 section 3.7, and ruling P16: coral is one colour with two meanings, and the two are told
// apart by three things, never by hue — motion, a text label, and an icon beside the words. A hand
// means "needs a human", a triangle means "this failed". Removing the colour is not a fix for
// "coral alone": the icon and the words are what is added, and the coral stays.
//
// Both are 12px, drawn in the token colour the line already carries (`currentColor`), and
// `aria-hidden`: the words carry the meaning.
const HAND =
  "M3.5 6.5V3a.9.9 0 0 1 1.8 0v2.5V2a.9.9 0 0 1 1.8 0v3.5V2.8a.9.9 0 0 1 1.8 0V8a3 3 0 0 1-3 3H5.6a2.5 2.5 0 0 1-2-1L1.8 7.5a.9.9 0 0 1 1.4-1.1z";
const TRIANGLE = "M6 1.5 11 10.5H1zM6 5v2.5M6 9v.1";

export type StatusIconKind = "hand" | "triangle";

const PATHS: Readonly<Record<StatusIconKind, string>> = Object.freeze({
  hand: HAND,
  triangle: TRIANGLE,
});

/** The icon a status carries, or nothing where it carries none. */
export function iconFor(status: string): StatusIconKind | null {
  if (status === "awaiting-approval" || status === "AWAITING_APPROVAL") return "hand";
  if (status === "error" || status === "failed" || status === "ungrounded") return "triangle";
  if (status === "fail" || status === "FAILED" || status === "ERROR") return "triangle";
  return null;
}

export function StatusIcon({ kind }: { kind: StatusIconKind }): ReactNode {
  return (
    <svg className="ag-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path d={PATHS[kind]} />
    </svg>
  );
}
