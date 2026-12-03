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

// When each card of one list lands, from the times they mounted, in mount order (D-046): the first
// as it mounts, each later one at its mount or one stagger after the card before it landed, whichever
// is later. A burst mounted together lands one stagger apart; a card of a later block waits at most
// one stagger, not its place times the stagger.
export function landTimes(mounts: readonly number[], stagger: number): readonly number[] {
  const lands: number[] = [];
  for (const mounted of mounts) {
    const previous = lands.at(-1);
    lands.push(previous === undefined ? mounted : Math.max(mounted, previous + stagger));
  }
  return lands;
}
