import type { Release } from "./pacer";

// Stage time (D-053, D-056): how fast a run plays is presentation, and every number on screen stays
// a recorded one or one between two released events. This module is the arithmetic, pure so the
// unit tests read the same functions the page runs: the stage clock between two events, and the
// typing that reveals the model's own text. The page's frame loops are `stage-store.ts`'s.

// The stage clock, one of two kinds:
// - `toward`, on replay: from the last released event's `atMs` to the next one's, linearly over the
//   pacer's wait, and never past the next (D-053 item 2). `startedAt` is the moment the wait began,
//   on the same clock as the `now` the reader passes (`performance.now()` on the page).
// - `follow`, live: the real time since the last released event, added to its `atMs`, never past
//   `ceilingMs`, the `atMs` of an event received and not yet released, when there is one (rule 3:
//   never shown past an event not yet released). The live adapter (S-1) schedules it; nothing in
//   this task does.
export type StageClock =
  | {
      readonly kind: "toward";
      readonly fromMs: number;
      readonly toMs: number;
      readonly waitMs: number;
      readonly startedAt: number;
    }
  | {
      readonly kind: "follow";
      readonly fromMs: number;
      readonly ceilingMs: number | null;
      readonly startedAt: number;
    };

// The clock for one of the pacer's releases, or none: a wait of nothing, or a next event no later
// than the last, has no time between them to show.
export function towardClock(release: Release, startedAt: number): StageClock | null {
  if (!(release.waitMs > 0) || !(release.toMs > release.fromMs)) return null;
  return { kind: "toward", ...release, startedAt };
}

// The run time the clock shows at `now`, in the trace's milliseconds.
export function stageMsAt(clock: StageClock, now: number): number {
  const elapsed = Math.max(0, now - clock.startedAt);
  if (clock.kind === "toward") {
    const progress = Math.min(1, elapsed / clock.waitMs);
    return clock.fromMs + (clock.toMs - clock.fromMs) * progress;
  }
  const shown = clock.fromMs + elapsed;
  return clock.ceilingMs === null
    ? shown
    : Math.min(shown, Math.max(clock.fromMs, clock.ceilingMs));
}

// Whether a `toward` clock has reached its next event, after which nothing moves until the event is
// released; a `follow` clock never settles by itself.
export function settledAt(clock: StageClock, now: number): boolean {
  return clock.kind === "toward" && now - clock.startedAt >= clock.waitMs;
}

// The display time the timeline is drawn at, given the clock's run time and the last released
// event's `atMs` (`nowMs`). The clock only ever moves the timeline forward from that event, so a
// stale clock (one from before the last release, or from an earlier run) shows nothing: the
// timeline is then drawn at `nowMs`, as with no clock.
export function displayMs(nowMs: number, clock: StageClock | null, stageMs: number | null): number {
  if (clock === null || stageMs === null) return nowMs;
  if (nowMs < clock.fromMs) return nowMs;
  const ceiling =
    clock.kind === "toward" ? clock.toMs : (clock.ceilingMs ?? Number.POSITIVE_INFINITY);
  if (nowMs > ceiling) return nowMs;
  return Math.min(ceiling, Math.max(nowMs, stageMs));
}

// Typing (D-053 item 4): how much of a text is shown. A text that extends the shown one continues
// where it was; a text that does not keeps only the part it shares with what was shown, so nothing
// shown is ever a character the text does not have.
export type Typing = { readonly text: string; readonly shown: number };

export function retarget(typing: Typing, text: string): Typing {
  const limit = Math.min(typing.shown, text.length);
  let common = 0;
  while (common < limit && typing.text.charCodeAt(common) === text.charCodeAt(common)) common += 1;
  return { text, shown: common };
}

// After `elapsedMs` at one character every `msPerChar`, from `from` characters shown.
export function advance(
  typing: Typing,
  from: number,
  elapsedMs: number,
  msPerChar: number,
): Typing {
  const added = msPerChar > 0 ? Math.floor(Math.max(0, elapsedMs) / msPerChar) : typing.text.length;
  return { text: typing.text, shown: Math.min(typing.text.length, from + added) };
}

export function shownText(typing: Typing): string {
  return typing.text.slice(0, typing.shown);
}
