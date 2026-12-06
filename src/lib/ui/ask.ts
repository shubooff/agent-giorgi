import type { LivePlay } from "@/lib/agent/live-source";
import type { Command, RunStatus, Ui } from "@/lib/schema";

// The ask box's pure rules (spec 03 section 3), kept out of the island so the unit tests read them:
// what a submission is, which command a text runs, and which command chips it shows. Nothing here
// reads a store or the page.

// A command is text that starts with `/`, leading spaces aside (spec 03 section 3.2).
export function isCommandText(text: string): boolean {
  return text.trimStart().startsWith("/");
}

// The command's name as typed: the first word, lower case, without its slash. Anything after a
// space is ignored (spec 03 section 3.3). Empty for a bare `/`.
export function typedName(text: string): string {
  const word = text.trimStart().split(/\s/, 1)[0] ?? "";
  return word.replace(/^\//, "").toLowerCase();
}

// The command chips a text shows: every command whose name starts with what was typed, in the
// config's order. A bare `/` shows them all.
export function commandChips(text: string, commands: readonly Command[]): readonly Command[] {
  const name = typedName(text);
  return commands.filter((command) => command.name.startsWith(name));
}

export type CommandMatch =
  | { readonly kind: "run"; readonly command: Command }
  | { readonly kind: "unknown" };

// An exact name runs its command; otherwise a prefix that only one command starts with does
// (`/wh` runs `/whoami`). A prefix several commands share, a bare `/`, or one none starts with
// runs nothing (spec 03 section 3.3).
export function matchCommand(text: string, commands: readonly Command[]): CommandMatch {
  const name = typedName(text);
  const exact = commands.find((command) => command.name === name);
  if (exact !== undefined) return { kind: "run", command: exact };
  const prefixed = commands.filter((command) => command.name.startsWith(name));
  const only = prefixed[0];
  if (name.length > 0 && prefixed.length === 1 && only !== undefined) {
    return { kind: "run", command: only };
  }
  return { kind: "unknown" };
}

export type Submission =
  | { readonly kind: "empty" }
  | { readonly kind: "command"; readonly match: CommandMatch }
  | { readonly kind: "question"; readonly prompt: string };

// What pressing Enter or `Ask` does with the box's text (spec 03 section 3.2): an empty or
// whitespace-only box submits nothing; a command is matched; anything else is a question, which
// with live mode off runs nothing at all (D-031) and with live mode on is posted, trimmed (Y-2).
export function readSubmission(text: string, commands: readonly Command[]): Submission {
  const prompt = text.trim();
  if (prompt.length === 0) return { kind: "empty" };
  if (isCommandText(prompt)) return { kind: "command", match: matchCommand(prompt, commands) };
  return { kind: "question", prompt };
}

// A run is in progress while it plays or waits for the visitor's approval. `/replay` waits for it
// to end (spec 02 section 12), and the gate shows the ask box's state only outside it (spec 02
// section 7.3, D-047).
export function runInProgress(status: RunStatus): boolean {
  return status === "running" || status === "awaiting-approval";
}

// The keys of spec 03 section 3.4 that focus the ask box from elsewhere: `/`, typed with no
// Control, Meta or Alt held. Shift is allowed, because on many layouts (German among them) `/` is
// Shift+7 (D-047). Never from a text field, which takes its own slash, and never once another
// handler has claimed the key (`defaultPrevented`). The boot overlay's skip claims none (D-048 item
// 5): the first key both ends the boot and does its own work, so a `/` that skips the boot also
// focuses the box.
export type SlashKey = {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly defaultPrevented: boolean;
  readonly isComposing: boolean;
};

export function focusesAsk(event: SlashKey, inTextField: boolean): boolean {
  if (event.key !== "/" || event.defaultPrevented || event.isComposing || inTextField) return false;
  return !event.ctrlKey && !event.metaKey && !event.altKey;
}

// The box's value once `/` has focused it: the slash arrives at its start, unless the text already
// starts with one (spec 03 section 3.4).
export function withSlash(value: string): string {
  return isCommandText(value) ? value : `/${value}`;
}

// Whether live mode is on for the ask box (spec 03 section 3.2): the config's `livePrompts`, or, in
// a build made with `NEXT_PUBLIC_E2E=1` only, `?live=on` in the page's address (spec 03 section
// 9.2), so the browser suite and a local session can ask live questions without the committed
// config saying so. `testSwitch` is false in every other build, and the address is then not read
// (rule 19).
export function liveModeOn(livePrompts: boolean, testSwitch: boolean, search: string): boolean {
  if (livePrompts) return true;
  if (!testSwitch) return false;
  return new URLSearchParams(search).get("live") === "on";
}

// What the box says under itself (spec 03 section 3.2): a sentence of the config's, filled only
// with figures a response gave. Every notice goes when the box changes; `lasts` says what else ends
// it: `box` nothing else; `run` a newer run (the dropped lines belong to the run that just played);
// `question` the end of the live question in flight (`busy`, which is no longer true then).
export type AskNotice = { readonly text: string; readonly lasts: "box" | "run" | "question" };

export type AskWords = Pick<Ui["ask"], "liveOff" | "live">;

// The minutes a `Retry-After` of this many seconds means, rounded up, never under one: the box
// never says to try again sooner than the server allows.
export function retryMinutes(seconds: number): number {
  return Math.max(1, Math.ceil(seconds / 60));
}

// The config's words, then what the response said of itself: its HTTP status and the field a
// refusal named, as `contact.noReason` is followed by the status (spec 03 section 8.3).
function withStatus(words: string, status: number | null, field: string | undefined): string {
  const said = [status === null ? null : `HTTP ${status}`, field ?? null].filter(
    (part) => part !== null,
  );
  return said.length === 0 ? `${words}.` : `${words} (${said.join(", ")}).`;
}

// The notice for what asking a live question came to, or null when there is nothing to say: a run
// that played with every line an event, or a question a recorded start cancelled. A refusal is
// read by the `error` the server named, so the words are the config's and the cause is the
// server's; a status the page could not read a reason from is shown as the status.
export function liveNotice(play: LivePlay, words: AskWords): AskNotice | null {
  const live = words.live;
  const notice = (text: string): AskNotice => ({ text, lasts: "box" });
  switch (play.kind) {
    case "cancelled":
      return null;
    case "busy":
      return { text: live.busy, lasts: "question" };
    case "played":
      return play.dropped > 0
        ? { text: live.dropped.replace("{count}", String(play.dropped)), lasts: "run" }
        : null;
    case "refused": {
      const { refusal, status, retryAfterSec } = play;
      if (refusal === null) {
        return notice(
          status === null ? live.unreachable : withStatus(live.unreadable, status, undefined),
        );
      }
      switch (refusal.error) {
        case "live-off":
          return notice(words.liveOff);
        case "resting":
          return notice(live.resting);
        case "rate-limited":
          return notice(
            retryAfterSec === null
              ? live.rateLimitedLater
              : live.rateLimited.replace("{minutes}", String(retryMinutes(retryAfterSec))),
          );
        case "bad-json":
        case "bad-request":
          return notice(withStatus(live.refused, status, refusal.field));
      }
    }
  }
}

// The notice for a live question once it has settled, given what the box holds then (finding 3 of
// the review of batch b-25). A refusal answers the question that was asked, so it is shown only
// while the box still holds that question, its spaces aside: a box the visitor has edited or filled
// with another question since would read it as that one's. The busy and dropped-lines notices say
// nothing about the box's text and are kept.
export function settledNotice(
  play: LivePlay,
  words: AskWords,
  prompt: string,
  box: string,
): AskNotice | null {
  const next = liveNotice(play, words);
  if (next === null || next.lasts !== "box") return next;
  return box.trim() === prompt ? next : null;
}
