"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { tokens } from "@/lib/motion/tokens";

// The MCP tab's Copy button (spec 03 section 5.4, D-052). It writes the install command with the
// Clipboard API inside a `try` and says `Copied` for `fast` plus a hold, but only once the write has
// resolved: where the API is missing (an insecure origin) or refused (a denied permission, a page
// without focus) nothing is claimed and nothing throws. The command beside it is selectable text
// either way. The confirmation is the button's own label, not a live region: the page has one, in
// the Trace tab's run log (U-8), and this adds none.
const SHOWN_MS = tokens.duration.fast + tokens.duration.hold;

export function CopyButton(props: {
  readonly text: string;
  readonly label: string;
  readonly done: string;
}): ReactNode {
  const [copied, setCopied] = useState(false);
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
