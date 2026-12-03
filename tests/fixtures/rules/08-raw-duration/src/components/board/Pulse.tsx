// Deliberately wrong (rule 8): every way a literal duration or easing reaches a component — a
// Tailwind class, a style property, an animate( option, an SVG animation element and a frame loop.
// Never imported by the application.
import type { ReactNode } from "react";

export function Pulse({ el }: { el: HTMLElement }): ReactNode {
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
  requestAnimationFrame(() => undefined);
  return (
    <svg
      className="duration-300 ease-[cubic-bezier(0.2,0,0,1)]"
      style={{ transition: "opacity 150ms" }}
    >
      <circle r={2}>
        <animate attributeName="r" from="2" to="4" />
      </circle>
    </svg>
  );
}
