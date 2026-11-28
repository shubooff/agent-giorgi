"use client";

import { type ReactNode, useState } from "react";
import type { GraphLayout } from "@/lib/graph/layout";
import { useWorldTransform } from "./camera";
import { transformCss } from "./fit";

/**
 * The one moved and scaled layer (D-020). Its children — the edge and zone SVG, the packets and
 * every node — are server-rendered and come through as they are, so the whole world is in the first
 * HTML; this component contributes the transform and nothing else.
 *
 * With JavaScript off, or before the first measurement, there is no inline transform and the
 * stylesheet's width-step default stands (spec 02 section 5). That is also why the transform is not
 * rendered on the server: a measured value would differ from the server's guess and React would
 * report a hydration mismatch on a perfectly correct page.
 */
export function WorldLayer({
  world,
  children,
}: {
  world: GraphLayout;
  children: ReactNode;
}): ReactNode {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const at = useWorldTransform(world, element);

  return (
    <div
      ref={setElement}
      className="world"
      data-part="world"
      style={{
        width: `${world.world.w}px`,
        height: `${world.world.h}px`,
        ...(at === null ? {} : { transform: transformCss(at) }),
      }}
    >
      {children}
    </div>
  );
}
