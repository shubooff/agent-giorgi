"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { tokens } from "@/lib/motion/tokens";
import { useAnnounce } from "@/lib/ui/store";

// The MCP tab's Copy button (spec 03 section 5.4, D-052). It writes the install command with the
// Clipboard API inside a `try` and says `Copied` for `fast` plus a hold, but only once the write has
// resolved: where the API is missing (an insecure origin) or refused (a denied permission, a page
// without focus) nothing is claimed and nothing throws. The command beside it is selectable text
// either way. The label is the visible confirmation, and a resolved copy is also announced through
// the UI store's `announce()`: a new name on the focused control is not a status message a screen
// reader has to read (WCAG 4.1.3). This adds no live region: the page has one, `LiveRegion` on the
// board (src/components/board/LiveRegion.tsx, spec 03 section 7.2).
const SHOWN_MS = tokens.duration.fast + tokens.duration.hold;

export function CopyButton(props: {
  readonly text: string;
  readonly label: string;
  readonly done: string;
}): ReactNode {
  const [copied, setCopied] = useState(false);
  const announce = useAnnounce();
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const copy = async (): Promise<void> => {
    if (!("clipboard" in navigator)) return;
    try {
      await navigator.clipboard.writeText(props.text);
    } catch {
      return;
    }
    if (timer.current !== null) window.clearTimeout(timer.current);
    setCopied(true);
    announce(props.done);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setCopied(false);
    }, SHOWN_MS);
  };

  return (
    <button
      className="btn type-label"
      type="button"
      data-copied={copied ? "" : undefined}
      onClick={() => void copy()}
    >
      {copied ? props.done : props.label}
    </button>
  );
}
