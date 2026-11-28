// The three view modes of spec 02 section 8. The ids are `data-mode`'s values (spec 02 section 2);
// the labels are the design system's words (design/source/design-system/components/TopStrip).
export const MODES = [
  { id: "human", label: "Human UI" },
  { id: "trace", label: "Agent trace" },
  { id: "mcp", label: "MCP" },
] as const;

export type Mode = (typeof MODES)[number]["id"];

/**
 * The `tablist` keyboard pattern of spec 07 section 5: left and right arrows move between tabs,
 * `Home` and `End` jump to the ends. Returns the index to move to, or `null` when the key is not
 * one the tablist handles — so the caller knows whether to call `preventDefault`.
 *
 * Pure, so `tests/unit/mode-switcher.test.ts` covers the wrap-around without a DOM.
 */
export function moveTab(key: string, current: number, count: number): number | null {
  if (count < 1) return null;
  const from = current < 0 || current >= count ? 0 : current;
  switch (key) {
    case "ArrowRight":
      return (from + 1) % count;
    case "ArrowLeft":
      return (from - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
