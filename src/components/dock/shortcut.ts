// `Cmd+K` on a Mac, `Ctrl+K` elsewhere (spec 02 section 9, spec 07 section 5). Pure, so
// `tests/unit/dock.test.ts` covers it without a DOM.

/** The parts of a `KeyboardEvent` the shortcut looks at. */
export type ShortcutKey = {
  readonly key: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
};

export function isCommandK(event: ShortcutKey): boolean {
  // `event.key` is lower case unless Shift is held, and a modified K must not fire on `⌘⇧K`.
  if (event.key.toLowerCase() !== "k") return false;
  if (event.altKey || event.shiftKey) return false;
  // Exactly one of the two, so `⌘⌃K` — which a platform may bind to something else — does not
  // count either.
  return event.metaKey !== event.ctrlKey;
}

/**
 * Whether the shortcut should be ignored because the visitor is typing. Spec 02 section 9: the
 * listener "does nothing when the event's target is already an input".
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target instanceof HTMLElement && target.isContentEditable) return true;
  return target.getAttribute("role") === "textbox";
}
