import type { Box, GraphLayout, LayoutNode } from "@/lib/graph/layout";
import { tokens } from "@/lib/motion/tokens";

// The world layer's transform, and the arithmetic that produces one. Pure: no DOM, no React, so
// the server can compute the first-paint defaults and a unit test can check the maths.
//
// **This is the seam the camera task replaces.** A transform is three numbers — a translation and
// a zoom — and nothing downstream assumes where they came from.
//
// The rule is **agent-anchored**, not a fit of the whole world: the agent's body centre is pinned
// to the middle of the free canvas area above the dock, and the zoom is the largest one that still
// holds every node around that pin. Everything else about the camera is derived from that one
// number, so a zoom change never slides the view, and the frame does not move during a run.

export type WorldTransform = {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
};

/** The size of the area a frame is fitted into: the canvas, less the band the dock sits over. */
export type View = { readonly w: number; readonly h: number };

// The dock is `size.dock-w` wide and sits `space.5` above the bottom edge; nothing of the world
// should come to rest under it, so a frame is fitted into the canvas less this band (spec 11
// section 4.2). Every number below is a token: the camera's padding and its two zoom bounds are
// `motion.value.camera-*`, which is where the design system puts a number that is neither a size
// nor a duration.
export const DOCK_BAND = tokens.size["dock-band-h"];

// A canvas shorter than this is a phone in landscape, where the world is not shown at all; the
// floor keeps the arithmetic finite rather than claiming a usable frame.
export const MIN_VIEW_H = 200;

export const FIT_PADDING = tokens.value["camera-padding"];
export const FIT_MIN_SCALE = tokens.value["camera-zoom-min"];
export const FIT_MAX_SCALE = tokens.value["camera-zoom-max"];

// Where the agent's body centre is pinned inside the free area: half way down it.
export const ANCHOR_Y_FRACTION = 0.5;

/** The frame area inside a canvas of this size. */
export function viewOf(canvas: View): View {
  return { w: Math.max(1, canvas.w), h: Math.max(MIN_VIEW_H, canvas.h - DOCK_BAND) };
}

/** The canvas inside a viewport of this size: the shell is the viewport less the top strip. */
export function canvasOf(viewport: View): View {
  return { w: viewport.w, h: viewport.h - tokens.size["strip-h"] };
}

function clampScale(scale: number): number {
  return Math.max(FIT_MIN_SCALE, Math.min(FIT_MAX_SCALE, scale));
}

// The agent's **body** centre, not its box centre: the rail below the body is reserved space, and
// pinning the box centre would push the body off the middle by half the rail.
export function anchorOf(agent: LayoutNode): { x: number; y: number } {
  return { x: agent.cx, y: agent.y + agent.bodyH / 2 };
}

/** The largest zoom that still holds `box` around the pinned agent. */
export function zoomToHold(box: Box, agent: LayoutNode, view: View): number {
  const pin = anchorOf(agent);
  const half = Math.max(Math.abs(box.x0 - pin.x), Math.abs(box.x1 - pin.x));
  const up = Math.max(1, pin.y - box.y0);
  const down = Math.max(1, box.y1 - pin.y);
  return clampScale(
    Math.min(
      (view.w / 2 - FIT_PADDING) / Math.max(1, half),
      (view.h * ANCHOR_Y_FRACTION - FIT_PADDING) / up,
      (view.h * (1 - ANCHOR_Y_FRACTION) - FIT_PADDING) / down,
    ),
  );
}

/** The transform that pins the agent at this zoom. Every automatic frame is one of these. */
export function transformForZoom(agent: LayoutNode, view: View, scale: number): WorldTransform {
  const pin = anchorOf(agent);
  return {
    x: view.w / 2 - pin.x * scale,
    y: view.h * ANCHOR_Y_FRACTION - pin.y * scale,
    scale,
  };
}

function agentOf(world: GraphLayout): LayoutNode | undefined {
  return world.nodes.find((node) => node.kind === "agent");
}

/**
 * The default frame: the agent pinned, zoomed out just far enough to hold every node. It is the
 * idle frame and it is what a run keeps — the camera task adds the shift when the stage opens,
 * manual pan and zoom, and the minimap on top of it.
 */
export function idleFit(world: GraphLayout, canvas: View): WorldTransform | null {
  const agent = agentOf(world);
  if (agent === undefined) return null;
  const view = viewOf(canvas);
  return transformForZoom(agent, view, zoomToHold(world.nodeBounds, agent, view));
}

// The first paint has no measurement, so the stylesheet carries one transform per width step and
// the observer refines it once (spec 02 section 5). A step's viewport is an assumption about the
// height — a width alone cannot give a frame — so these are the common shapes at each width, and
// the observer corrects whatever the real one is within a frame of hydration.
export const FIT_STEPS: readonly {
  readonly maxWidth: number | null;
  readonly viewport: View;
}[] = Object.freeze([
  { maxWidth: null, viewport: { w: 1680, h: 1050 } },
  { maxWidth: 1599, viewport: { w: 1440, h: 900 } },
  { maxWidth: 1399, viewport: { w: 1280, h: 800 } },
  { maxWidth: 1099, viewport: { w: 1024, h: 768 } },
  { maxWidth: 899, viewport: { w: 820, h: 1180 } },
]);

export function transformCss(at: WorldTransform): string {
  return `translate(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px) scale(${at.scale.toFixed(5)})`;
}

// One rule per width step, plus one `offset-path` per edge that carries a packet. The paths are the
// layout's own `d` strings: `offset-path: path(…)` takes its lengths in pixels and cannot be
// assembled from a `var()`, so the server writes them (spec 02 section 5).
export function worldCss(world: GraphLayout): string {
  const rules: string[] = [];
  for (const step of FIT_STEPS) {
    const at = idleFit(world, canvasOf(step.viewport));
    if (at === null) continue;
    const rule = `.world { transform: ${transformCss(at)}; }`;
    rules.push(
      step.maxWidth === null ? rule : `@media (max-width: ${step.maxWidth}px) { ${rule} }`,
    );
  }
  for (const edge of world.edges) {
    if (!edge.live) continue;
    rules.push(`.ag-packet[data-edge-id="${edge.id}"] { offset-path: path("${edge.d}"); }`);
  }
  return rules.join("\n");
}
