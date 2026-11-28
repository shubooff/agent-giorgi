"use client";

import { useEffect, useState } from "react";
import type { GraphLayout } from "@/lib/graph/layout";
import { idleFit, type WorldTransform } from "./fit";

// **The camera seam.** One hook, three numbers: where the world layer is translated to and how far
// it is zoomed. Everything that draws the world reads it through `WorldLayer` and knows nothing
// else, so the camera task replaces the body of this file — the single shift and zoom-out when the
// stage opens, manual pan and zoom, and the minimap — without touching the view.
//
// Today it returns the idle frame of `fit.ts`: the agent pinned to the middle of the free area,
// zoomed out just far enough to hold every node. That frame does not change during a run.
//
// It returns `null` until it has measured, and `null` means "leave the stylesheet's width-step
// default alone", which is what makes the first paint right with JavaScript off and stops a
// hydration mismatch (spec 02 section 5).
//
// This is the one client module under src/components/graph/ that measures anything.
export function useWorldTransform(
  world: GraphLayout,
  element: HTMLElement | null,
): WorldTransform | null {
  const [at, setAt] = useState<WorldTransform | null>(null);

  useEffect(() => {
    if (element === null) return;
    const canvas = element.parentElement;
    if (canvas === null) return;

    const measure = (): void => {
      const box = canvas.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      setAt(idleFit(world, { w: box.width, h: box.height }));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
    };
  }, [world, element]);

  return at;
}
