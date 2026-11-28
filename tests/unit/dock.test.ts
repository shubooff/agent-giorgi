import { afterEach, describe, expect, it, vi } from "vitest";
import agentConfig from "../../agent.config";
import { setRunStarter, startRun } from "../../src/components/dock/run-adapter";
import { isCommandK, type ShortcutKey } from "../../src/components/dock/shortcut";

function key(partial: Partial<ShortcutKey>): ShortcutKey {
  return { key: "k", metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...partial };
}

describe("isCommandK — the dock's shortcut (spec 02 section 9)", () => {
  it("fires on Cmd+K and on Ctrl+K", () => {
    expect(isCommandK(key({ metaKey: true }))).toBe(true);
    expect(isCommandK(key({ ctrlKey: true }))).toBe(true);
  });

  it("fires on an upper-case K, which is what the browser reports with Shift off on some layouts", () => {
    expect(isCommandK(key({ key: "K", metaKey: true }))).toBe(true);
  });

  it("does not fire on a bare k, so typing the letter is never swallowed", () => {
    expect(isCommandK(key({}))).toBe(false);
  });

  it("does not fire on another key held with the modifier", () => {
    expect(isCommandK(key({ key: "j", metaKey: true }))).toBe(false);
    expect(isCommandK(key({ key: "Escape", ctrlKey: true }))).toBe(false);
  });

  it("does not fire when Alt or Shift is also held, which is a different shortcut", () => {
    expect(isCommandK(key({ metaKey: true, altKey: true }))).toBe(false);
    expect(isCommandK(key({ metaKey: true, shiftKey: true }))).toBe(false);
  });

  it("does not fire when both Cmd and Ctrl are held", () => {
    expect(isCommandK(key({ metaKey: true, ctrlKey: true }))).toBe(false);
  });
});

describe("the run adapter — the seam a chip calls (R-1, #23)", () => {
  afterEach(() => setRunStarter(null));

  it("does nothing and throws nothing while no player is registered", () => {
    expect(() => startRun("adr-tradeoffs")).not.toThrow();
  });

  it("passes the query id straight through once a player registers", () => {
    const player = vi.fn();
    setRunStarter(player);
    startRun("stack-depth");
    startRun("contact-giorgi");
    expect(player.mock.calls).toEqual([["stack-depth"], ["contact-giorgi"]]);
  });

  it("takes no 'already running' guard, so a second click on one chip restarts it (ruling P4)", () => {
    const player = vi.fn();
    setRunStarter(player);
    startRun("adr-tradeoffs");
    startRun("adr-tradeoffs");
    expect(player).toHaveBeenCalledTimes(2);
  });

  it("stops calling a player that unregistered", () => {
    const player = vi.fn();
    setRunStarter(player);
    setRunStarter(null);
    startRun("adr-tradeoffs");
    expect(player).not.toHaveBeenCalled();
  });
});

describe("the chips the dock renders", () => {
  it("is one chip per featured query, in config order, with the config's own ids and words", () => {
    expect(agentConfig.featuredQueries.map((query) => [query.id, query.chip])).toEqual([
      ["adr-tradeoffs", "ADR trade-offs"],
      ["stack-depth", "Stack and depth"],
      ["agent-harness", "Agent harnesses"],
      ["contact-giorgi", "Contact Giorgi"],
    ]);
  });

  it("ships with live prompts off, so the dock's input is the disabled one (D-013)", () => {
    expect(agentConfig.features.livePrompts).toBe(false);
  });
});
