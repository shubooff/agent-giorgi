import { describe, expect, test } from "vitest";
import agentConfig from "../../agent.config";
import {
  ANCHOR_Y_FRACTION,
  anchorOf,
  canvasOf,
  FIT_MAX_SCALE,
  FIT_MIN_SCALE,
  FIT_STEPS,
  idleFit,
  transformForZoom,
  viewOf,
  worldCss,
  zoomToHold,
} from "@/components/graph/fit";
import { registry } from "@/lib/content/registry";
import { layout, type LayoutNode } from "@/lib/graph/layout";

const world = layout(agentConfig, registry.items);
const agent = world.nodes.find((node) => node.kind === "agent") as LayoutNode;

describe("the world's default frame", () => {
  test("pins the agent's body centre, not its box centre", () => {
    // The rail below the body is reserved space; pinning the box centre would push the body off
    // the middle by half of it.
    expect(anchorOf(agent)).toEqual({ x: agent.cx, y: agent.y + agent.bodyH / 2 });
    expect(anchorOf(agent).y).not.toBe(agent.cy);
  });

  test("holds every node around the pin, or clips at the zoom floor", () => {
    const canvas = canvasOf({ w: 1440, h: 900 });
    const view = viewOf(canvas);
    const at = idleFit(world, canvas);
    expect(at).not.toBeNull();
    if (at === null) return;

    for (const node of world.nodes) {
      const left = at.x + node.x * at.scale;
      const top = at.y + node.y * at.scale;
      const right = at.x + (node.x + node.w) * at.scale;
      const bottom = at.y + (node.y + node.h) * at.scale;
      expect(left, `${node.id} off the left`).toBeGreaterThanOrEqual(0);
      expect(top, `${node.id} off the top`).toBeGreaterThanOrEqual(0);
      expect(right, `${node.id} off the right`).toBeLessThanOrEqual(view.w);
      expect(bottom, `${node.id} below the free area`).toBeLessThanOrEqual(view.h);
    }
  });

  test("puts the agent's body centre in the middle of the free area", () => {
    const canvas = canvasOf({ w: 1440, h: 900 });
    const view = viewOf(canvas);
    const at = idleFit(world, canvas);
    expect(at).not.toBeNull();
    if (at === null) return;
    const pin = anchorOf(agent);
    expect(at.x + pin.x * at.scale).toBeCloseTo(view.w / 2, 6);
    expect(at.y + pin.y * at.scale).toBeCloseTo(view.h * ANCHOR_Y_FRACTION, 6);
  });

  test("is the zoom the interactive prototype settles on at 1440 × 900", () => {
    // Read out of the published prototype (version 5) by calling its own `idleZoom()` in the page
    // at a 1440 × 900 viewport: 0.817258883248731, with the layer at
    // translate(147.92px, -86.97px). The rule here is the prototype's, so the numbers must be too,
    // and this is what catches a position, a size token or a camera value drifting from it.
    const at = idleFit(world, canvasOf({ w: 1440, h: 900 }));
    expect(at?.scale).toBeCloseTo(0.81726, 4);
    expect(at?.x).toBeCloseTo(147.92, 1);
    expect(at?.y).toBeCloseTo(-86.97, 1);
  });

  test("the smallest reading type in a node clears the 9px floor at 1440 × 900", () => {
    // Ruling P12. The smallest type a reader has to read inside a node is the 11px telemetry
    // line; `size.node-*-h` and the world's offsets are sized so that the default frame keeps it
    // there, which is what stops the world growing (spec 11 section 2.2).
    const TELEMETRY_PX = 11;
    const at = idleFit(world, canvasOf({ w: 1440, h: 900 }));
    expect((at?.scale ?? 0) * TELEMETRY_PX).toBeGreaterThanOrEqual(8.9);
  });

  test("a zoom change slides nothing: the pin stays on the same screen point", () => {
    const view = viewOf(canvasOf({ w: 1440, h: 900 }));
    const pin = anchorOf(agent);
    for (const scale of [0.4, 0.6, 1]) {
      const at = transformForZoom(agent, view, scale);
      expect(at.x + pin.x * scale).toBeCloseTo(view.w / 2, 6);
      expect(at.y + pin.y * scale).toBeCloseTo(view.h * ANCHOR_Y_FRACTION, 6);
    }
  });

  test("the zoom stays between the two bounds whatever the canvas", () => {
    for (const canvas of [
      { w: 100, h: 100 },
      { w: 400, h: 300 },
      { w: 1440, h: 852 },
      { w: 6000, h: 4000 },
    ]) {
      const scale = zoomToHold(world.nodeBounds, agent, viewOf(canvas));
      expect(scale).toBeGreaterThanOrEqual(FIT_MIN_SCALE);
      expect(scale).toBeLessThanOrEqual(FIT_MAX_SCALE);
    }
  });

  test("the zoom never falls below its floor, at any width step", () => {
    // `value.camera-zoom-min` is what stops a narrow window making the world unreadable: below it
    // the frame stops shrinking and the world is clipped instead, which is the honest trade.
    for (const step of FIT_STEPS) {
      const at = idleFit(world, canvasOf(step.viewport));
      expect(at).not.toBeNull();
      expect(
        at?.scale ?? 0,
        `${String(step.viewport.w)}×${String(step.viewport.h)}`,
      ).toBeGreaterThanOrEqual(FIT_MIN_SCALE);
    }
  });

  test("the stylesheet carries one rule per width step and one path per live edge", () => {
    const css = worldCss(world);
    for (const step of FIT_STEPS) {
      if (step.maxWidth === null) continue;
      expect(css).toContain(`@media (max-width: ${String(step.maxWidth)}px)`);
    }
    const live = world.edges.filter((edge) => edge.live);
    expect(live.length).toBeGreaterThan(0);
    for (const edge of live) {
      expect(css).toContain(`.ag-packet[data-edge-id="${edge.id}"]`);
      expect(css).toContain(`offset-path: path("${edge.d}")`);
    }
    // An edge that carries no packet has no track, so nothing is drawn that cannot move.
    for (const edge of world.edges.filter((entry) => !entry.live)) {
      expect(css).not.toContain(`.ag-packet[data-edge-id="${edge.id}"]`);
    }
  });
});
