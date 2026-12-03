"use client";

// The control for rules 8 and 9: an island spec 02 section 4.2 lists, with motion from the tokens
// in each form the code uses — a Tailwind class naming the token, a style property reading a
// custom property, and animate( options read from src/lib/motion/tokens.ts. This file must
// produce no report.
import type { ReactNode } from "react";
import { tokens } from "../../lib/motion/tokens";

export function RunStateLabel({ el }: { el: HTMLElement }): ReactNode {
  el.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: tokens.duration.fast,
    easing: tokens.ease.standard,
  });
  return (
    <span
      className="duration-(--duration-fast) ease-(--ease-standard) delay-(--delay-after-fast)"
      style={{ transition: "opacity var(--duration-fast) var(--ease-standard)" }}
    >
      ready
    </span>
  );
}
