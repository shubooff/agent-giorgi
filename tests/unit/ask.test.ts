import { describe, expect, it } from "vitest";
import type { Command } from "@/lib/schema";
import {
  commandChips,
  focusesAsk,
  isCommandText,
  matchCommand,
  readSubmission,
  runInProgress,
  type SlashKey,
  typedName,
  withSlash,
} from "@/lib/ui/ask";
import { config } from "./helpers/schema-fixtures";
import realConfig from "../../agent.config";

// Spec 03 section 3: the ask box's pure rules — what a submission is, which command a text runs,
// which command chips it shows, and which keys focus the box.

const commands: readonly Command[] = realConfig.commands;
const names = (list: readonly Command[]): string[] => list.map((command) => command.name);

describe("commands as typed", () => {
  it("a command is text that starts with a slash, leading spaces aside", () => {
    expect(isCommandText("/help")).toBe(true);
    expect(isCommandText("  /help")).toBe(true);
    expect(isCommandText("help /")).toBe(false);
    expect(isCommandText("")).toBe(false);
  });

  it("the typed name is the first word, lower case, without its slash", () => {
    expect(typedName("/WhoAmI now please")).toBe("whoami");
    expect(typedName("  /stack")).toBe("stack");
    expect(typedName("/")).toBe("");
  });
});

describe("matchCommand (spec 03 section 3.3)", () => {
  it("an exact name runs its command, whatever the case and whatever follows a space", () => {
    for (const command of commands) {
      expect(matchCommand(`/${command.name}`, commands)).toEqual({ kind: "run", command });
      expect(matchCommand(`/${command.name.toUpperCase()} extra`, commands)).toEqual({
        kind: "run",
        command,
      });
    }
  });

  it("a unique prefix runs its command: /wh runs /whoami", () => {
    const match = matchCommand("/wh", commands);
    expect(match.kind === "run" ? match.command.name : null).toBe("whoami");
    const h = matchCommand("/h", commands);
    expect(h.kind === "run" ? h.command.name : null).toBe("help");
    const re = matchCommand("/re", commands);
    expect(re.kind === "run" ? re.command.name : null).toBe("replay");
  });

  it("a prefix several commands share, a bare slash, and one none starts with are unknown", () => {
    // /r is /rules and /replay.
    expect(matchCommand("/r", commands)).toEqual({ kind: "unknown" });
    expect(matchCommand("/", commands)).toEqual({ kind: "unknown" });
    expect(matchCommand("/x", commands)).toEqual({ kind: "unknown" });
    expect(matchCommand("/whoamix", commands)).toEqual({ kind: "unknown" });
  });

  it("works on any config's list, not only the real one", () => {
    const match = matchCommand("/ru", config.commands);
    expect(match.kind === "run" ? match.command.name : null).toBe("rules");
  });
});

describe("commandChips", () => {
  it("a bare slash shows every command, in the config's order", () => {
    expect(names(commandChips("/", commands))).toEqual(names(commands));
  });

  it("a prefix filters them; one that none starts with shows none", () => {
    expect(names(commandChips("/r", commands))).toEqual(["rules", "replay"]);
    expect(names(commandChips("/WH", commands))).toEqual(["whoami"]);
    expect(commandChips("/x", commands)).toEqual([]);
  });
});

describe("readSubmission (spec 03 section 3.2)", () => {
  it("an empty or whitespace-only box submits nothing", () => {
    expect(readSubmission("", commands)).toEqual({ kind: "empty" });
    expect(readSubmission("   \t", commands)).toEqual({ kind: "empty" });
  });

  it("a slash runs the command matching, anything else is a question", () => {
    expect(readSubmission(" /help ", commands)).toMatchObject({
      kind: "command",
      match: { kind: "run" },
    });
    expect(readSubmission("/x", commands)).toEqual({
      kind: "command",
      match: { kind: "unknown" },
    });
    expect(readSubmission("  what does he build? ", commands)).toEqual({
      kind: "question",
      prompt: "what does he build?",
    });
  });
});

describe("runInProgress", () => {
  it("is true while a run plays or waits for approval", () => {
    expect(runInProgress("running")).toBe(true);
    expect(runInProgress("awaiting-approval")).toBe(true);
    expect(runInProgress("idle")).toBe(false);
    expect(runInProgress("finished")).toBe(false);
    expect(runInProgress("error")).toBe(false);
  });
});

describe("focusesAsk (spec 03 section 3.4)", () => {
  const key = (fields: Partial<SlashKey> = {}): SlashKey => ({
    key: "/",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    defaultPrevented: false,
    isComposing: false,
    ...fields,
  });

  it("a slash outside a text field focuses the box; Shift is not read (D-047)", () => {
    // `/` is Shift+7 on a German layout: the key is `/` whatever Shift did.
    expect(focusesAsk({ ...key(), shiftKey: true } as SlashKey, false)).toBe(true);
  });

  it("never from a text field, with Control, Meta or Alt, while composing, or once claimed", () => {
    expect(focusesAsk(key(), true)).toBe(false);
    expect(focusesAsk(key({ ctrlKey: true }), false)).toBe(false);
    expect(focusesAsk(key({ metaKey: true }), false)).toBe(false);
    expect(focusesAsk(key({ altKey: true }), false)).toBe(false);
    expect(focusesAsk(key({ isComposing: true }), false)).toBe(false);
    expect(focusesAsk(key({ defaultPrevented: true }), false)).toBe(false);
    expect(focusesAsk(key({ key: "?" }), false)).toBe(false);
  });

  it("the slash arrives at the box's start unless its text is already a command", () => {
    expect(withSlash("")).toBe("/");
    expect(withSlash("help")).toBe("/help");
    expect(withSlash("/he")).toBe("/he");
  });
});
