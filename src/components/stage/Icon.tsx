import type { ReactNode } from "react";

// The design system's icon paths, in its own 12×12 box and its own stroke. The triangle is the
// failure mark: ruling P16 says a failure is coral **with** its icon and its message, and that
// removing the colour is not a fix for "coral alone" — the icon and the words are added to it.
const PATHS = {
  warning: "M6 1.5 11 10.5H1zM6 5v2.5M6 9v.1",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }): ReactNode {
  return (
    <svg className="ag-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
