import { tokens } from "@/lib/motion/tokens";

// An answer card's landing (spec 03 section 6, spec 07 section 4.1), kept out of the island so the
// unit tests read it. The card lands once, when its block arrives: AnswerPane runs it with the Web
// Animations API on the card it has just mounted, so showing the pane again replays nothing, as a
// CSS animation on the card would (review of batch b-8, finding 2; D-046).

// v19's `land`: from below and transparent to rest.
export const CARD_LAND: readonly Keyframe[] = [
  { opacity: 0, transform: "translateY(6px)" },
  { opacity: 1, transform: "none" },
];

export const CARD_LAND_TIMING = {
  id: "card-land",
  duration: tokens.duration["card-land"],
  easing: tokens.easing.standard,
  fill: "backwards",
} as const satisfies KeyframeAnimationOptions;

// When each card of one list lands, from the times they mounted, in mount order: the nth one `n`
// staggers after the list began.
export function landTimes(mounts: readonly number[], stagger: number): readonly number[] {
  return mounts.map((mounted, index) => mounted + index * stagger);
}
