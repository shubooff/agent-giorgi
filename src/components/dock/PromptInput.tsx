"use client";

import { useEffect, useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { isCommandK, isTypingTarget } from "./shortcut";

export const PROMPT_INPUT_ID = "prompt";
const NOTE_ID = `${PROMPT_INPUT_ID}-note`;

/**
 * The dock's prompt field (spec 02 section 9, spec 07 section 3.9).
 *
 * While live prompts are off (D-013) it is the design system's own disabled-but-focusable shape:
 * a `textbox` with `aria-disabled`, which a native `<input disabled>` could not be, because a
 * disabled input takes no focus and `⌘K` would then have nowhere to land. The reason sits beside
 * it as visible text rather than a tooltip, so it is readable without a pointer.
 *
 * `⌘K` and `Ctrl+K` focus it from anywhere on the page; `Esc` inside it blurs it. The listener is
 * on `window`, added in an effect and removed on cleanup, and it does nothing when the event's
 * target is already a field.
 *
 * TODO(#46): L-2 switches the live branch below from a field with no submit to one that posts to
 * `/api/agent` (spec 04). Nothing of that path exists yet, so the branch renders the field and
 * claims nothing about what pressing Enter would do.
 */
export function PromptInput({
  livePrompts,
  placeholder,
  note,
}: {
  livePrompts: boolean;
  placeholder: string;
  note: string;
}): ReactNode {
  const field = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent): void {
      if (!isCommandK(event)) return;
      // Already typing somewhere: the shortcut is the page's, not this field's.
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      field.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function onEscape(event: KeyboardEvent<HTMLElement>): void {
    if (event.key !== "Escape") return;
    event.currentTarget.blur();
  }

  if (livePrompts) {
    return (
      <input
        ref={(element) => {
          field.current = element;
        }}
        id={PROMPT_INPUT_ID}
        className="ag-input"
        type="text"
        placeholder={placeholder}
        aria-label={placeholder}
        onKeyDown={onEscape}
      />
    );
  }

  return (
    <div
      ref={(element) => {
        field.current = element;
      }}
      id={PROMPT_INPUT_ID}
      className="ag-input"
      role="textbox"
      tabIndex={0}
      aria-disabled="true"
      aria-label={placeholder}
      aria-describedby={NOTE_ID}
      onKeyDown={onEscape}
    >
      <span>{placeholder}</span>
      {/* The note is this element's description, and it sits inside it because that is the pinned
          preview's markup (design/source/design-system/components/CommandDock/preview.html). A
          `textbox`'s value is its text content, so without `aria-hidden` a screen reader read the
          note once as part of the field's value and again as its description. `aria-describedby`
          still resolves through a hidden subtree, so the description survives. `aria-readonly` was
          here too and is dropped: `aria-disabled` already says the field takes no input, and the
          preview carries neither. */}
      <span className="ag-input__note" id={NOTE_ID} aria-hidden="true">
        {note}
      </span>
    </div>
  );
}
