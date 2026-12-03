import type { Command, RunStatus } from "@/lib/schema";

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
// with live mode off runs nothing at all (D-031).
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
