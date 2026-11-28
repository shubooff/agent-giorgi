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
  options: { readonly sheet: boolean; readonly reducedMotion: boolean },
): StageAnimation | null {
  const transform = stageTransform(position, options.sheet);
  if (options.reducedMotion) {
    element.style.transform = transform;
    return null;
  }
  const playback = animate(element, { transform }, { type: "spring", ...tokens.spring.stage });
  return { finished: playback.finished, stop: () => playback.stop() };
}
