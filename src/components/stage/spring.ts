"use client";

import { animate } from "motion";
import { tokens } from "@/lib/motion/tokens";

// The one `motion` spring in the project (D-010, spec 07 section 4.5). Its parameters are the
// generated `motion.spring.stage` tokens and nothing else, and the only property it animates is
// `transform`.
//
// `motion` compiles a spring into a `linear()` easing with a computed duration and runs it through
// the Web Animations API, so the animation is in `document.getAnimations()` and spec 09's collector
// can see it. That duration matches no token on purpose, which is why spec 07 exempts this one
// animation by name and the check asserts the end state and the settling time instead of an easing
// string.

export type StagePosition = "open" | "closed";

/**
 * The seam the camera hooks (ruling P10): **the stage and the graph's shift are one move**, driven
 * by the same spring and started together, so they settle together.
 *
 * The stage does not animate the graph and the camera does not reach into the stage's animation.
 * Two public things make the move observable instead, and both are available before the stage's own
 * animation has a frame:
 *
 * 1. `data-stage` flips on the app root and on the stage root, in the same commit.
 * 2. `STAGE_MOVE_EVENT` is dispatched on the app root at the moment the spring starts, carrying the
 *    position it is moving to and whether reduced motion is on. A listener that starts its own
 *    `animate(..., STAGE_SPRING)` in that handler runs on the same frame as this one.
 *
 * `STAGE_SPRING` is the configuration both sides pass, so neither holds a copy of the numbers.
 */
export const STAGE_MOVE_EVENT = "ag:stage-move";

export type StageMoveDetail = {
  readonly position: StagePosition;
  readonly reducedMotion: boolean;
};

export const STAGE_SPRING = Object.freeze({
  type: "spring",
  ...tokens.spring.stage,
} as const);

/** `open` is the drawer in place; `closed` is one full width (or height) off the edge. */
export function stageTransform(position: StagePosition, sheet: boolean): string {
  if (position === "open") return "translate(0px, 0px)";
  return sheet ? "translate(0px, 100%)" : "translate(100%, 0px)";
}

export type StageAnimation = { readonly finished: Promise<unknown>; readonly stop: () => void };

/**
 * Moves the stage to `position`. Under reduced motion the transform is set directly and no
 * animation object is created at all, which is what spec 07 section 4.3 asks for: a zeroed
 * duration would still put an animation in the collector.
 */
export function springStage(
  element: HTMLElement,
  position: StagePosition,
  options: {
    readonly sheet: boolean;
    readonly reducedMotion: boolean;
    readonly notify: EventTarget | null;
  },
): StageAnimation | null {
  const transform = stageTransform(position, options.sheet);
  const detail: StageMoveDetail = { position, reducedMotion: options.reducedMotion };
  options.notify?.dispatchEvent(new CustomEvent(STAGE_MOVE_EVENT, { detail }));
  if (options.reducedMotion) {
    element.style.transform = transform;
    return null;
  }
  const playback = animate(element, { transform }, STAGE_SPRING);
  return { finished: playback.finished, stop: () => playback.stop() };
}
