import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BootScript } from "@/components/shell/BootScript";
import {
  ASSEMBLY_ELEMENTS,
  BOOT_FRAME,
  BOOT_KEY,
  CLAIM_WORDS,
  assemblyMs,
  barScale,
  bootLines,
  bootScript,
  claims,
  holdEndsAt,
  lineAt,
} from "@/lib/boot";
import { registry } from "@/lib/content/registry";
import { STATE_NAMES } from "@/lib/replay/fixture-states";
import { tokens } from "@/lib/motion/tokens";
import { releaseOf } from "@/lib/release";

// Spec 02 section 12: every boot line is a true thing known at build time, a count or a name from
// the config, the registry or the version module, and never a claim.

const { config } = registry;
const untagged = releaseOf(null, config.repository);

function line(label: string): string | undefined {
  return bootLines(registry, untagged).find((row) => row.label === label)?.value;
}

describe("the boot lines", () => {
  it("are the ten rows of spec 02 section 12, in order", () => {
    const words = config.ui.boot;
    expect(
      bootLines(registry, untagged).map((row) => (row.indent ? "  " : "") + row.label),
    ).toEqual([
      words.identity,
      words.content,
      words.tools,
      `  ${config.tools
        .slice(0, 3)
        .map((tool) => tool.name)
        .join(" · ")}`,
      `  ${config.tools
        .slice(3)
        .map((tool) => tool.name)
        .join(" · ")}`,
      words.gate,
      words.mcp,
      words.model,
      words.limits,
      words.release,
    ]);
  });

  it("read their values from the config and the registry", () => {
    const samples = registry.items.filter((item) => item.sample).length;
    expect(line("identity")).toBe(config.identity.uri);
    expect(line("content")).toBe(`${registry.items.length} items · ${samples} sample`);
    expect(line("tools")).toBe(String(config.tools.length));
    expect(line("input gate")).toBe(`${config.gate.checks.length} checks`);
    expect(line("mcp /api/mcp")).toBe(`${registry.mcpTools.length} tools exposed`);
    expect(line("model")).toBe(config.model.id);
    expect(line("limits")).toBe(
      `${config.model.maxPromptChars.toLocaleString("en-US")} chars · ${config.model.maxSteps} steps · ${config.model.maxOutputTokens.toLocaleString("en-US")} tokens`,
    );
  });

  it("say untagged without a release tag, and the tag with one", () => {
    expect(line("release")).toBe(config.ui.top.untagged);
    const tagged = bootLines(registry, releaseOf("v1.2.0", config.repository));
    expect(tagged.at(-1)?.value).toBe("v1.2.0");
  });

  it("colour each value by the board part its line names, and nothing else (D-054)", () => {
    const words = config.ui.boot;
    const rows = bootLines(registry, untagged);
    expect(rows.map((row) => [row.indent ? "more" : row.label, row.signal])).toEqual([
      [words.identity, "agent"],
      [words.content, "context"],
      [words.tools, "tool"],
      ["more", null],
      ["more", null],
      [words.gate, "eval"],
      [words.mcp, "tool"],
      [words.model, "agent"],
      [words.limits, "agent"],
      [words.release, null],
    ]);
  });

  it("never claim anything: no ok, ready, armed, signed, tagged or listening", () => {
    for (const row of bootLines(registry, untagged)) {
      expect(claims(`${row.label} ${row.value}`)).toEqual([]);
    }
    expect(claims("release · tagged")).toEqual(["tagged"]);
    expect(claims("untagged")).toEqual([]);
    expect(CLAIM_WORDS).toHaveLength(6);
  });
});

describe("the boot's timing", () => {
  it("comes from the motion tokens", () => {
    expect(lineAt(0)).toBe(tokens.duration["boot-lead"]);
    expect(lineAt(3) - lineAt(2)).toBe(tokens.duration["boot-line"]);
    expect(holdEndsAt(10)).toBe(lineAt(9) + tokens.duration["boot-hold"]);
    expect(assemblyMs(ASSEMBLY_ELEMENTS)).toBe(
      (ASSEMBLY_ELEMENTS - 1) * tokens.duration["assemble-stagger"] + tokens.duration.assemble,
    );
    expect(barScale(5, 10)).toBe(0.5);
    expect(barScale(12, 10)).toBe(1);
    expect(BOOT_FRAME).toEqual({ lines: 6, bar: 0.75 });
  });
});

// The head script runs in the browser before the first paint; here it runs against a stand-in
// document with only what it touches.
function runScript(
  states: readonly string[] | null,
  page: { path?: string; search?: string; reduced?: boolean; seen?: boolean; storage?: boolean },
): { boot: string | null; timers: number[]; fire: () => string | null; set: (v: string) => void } {
  const attributes = new Map<string, string>();
  const timers: Array<{ ms: number; fn: () => void }> = [];
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      getAttribute: (name: string) => attributes.get(name) ?? null,
      removeAttribute: (name: string) => attributes.delete(name),
    },
  };
  const location = { pathname: page.path ?? "/", search: page.search ?? "" };
  const matchMedia = () => ({ matches: page.reduced === true });
  const sessionStorage = {
    getItem: (key: string) => {
      if (page.storage === false) throw new Error("refused");
      return key === BOOT_KEY && page.seen === true ? "1" : null;
    },
  };
  const setTimeout = (fn: () => void, ms: number) => timers.push({ fn, ms });
  new Function(
    "document",
    "location",
    "matchMedia",
    "sessionStorage",
    "setTimeout",
    "URLSearchParams",
    bootScript(states),
  )(document, location, matchMedia, sessionStorage, setTimeout, URLSearchParams);
  return {
    boot: attributes.get("data-boot") ?? null,
    timers: timers.map((timer) => timer.ms),
    fire: () => {
      for (const timer of timers) timer.fn();
      return attributes.get("data-boot") ?? null;
    },
    set: (value) => {
      attributes.set("data-boot", value);
    },
  };
}

describe("the head script", () => {
  it("sets data-boot on a first visit to /, and lets the board go if the island never takes over", () => {
    const page = runScript(null, {});
    expect(page.boot).toBe("");
    expect(page.timers).toEqual([holdEndsAt(10) + tokens.duration["boot-line"]]);
    expect(page.fire()).toBeNull();
    const taken = runScript(null, {});
    taken.set("play");
    expect(taken.fire()).toBe("play");
  });

  it("does nothing once the key is set, under reduced motion, or on another route", () => {
    expect(runScript(null, { seen: true }).boot).toBeNull();
    expect(runScript(null, { reduced: true }).boot).toBeNull();
    expect(runScript(null, { path: "/resume" }).boot).toBeNull();
  });

  it("plays every time when storage is refused", () => {
    expect(runScript(null, { storage: false }).boot).toBe("");
  });

  it("has no state route without the flag: a query string changes nothing", () => {
    expect(runScript(null, { search: "?state=boot" }).boot).toBe("");
    expect(runScript(null, { search: "?state=idle", seen: true }).boot).toBeNull();
    expect(bootScript(null)).not.toContain("state");
  });

  it("with the flag, holds the frame for a state that boots and skips it for every other", () => {
    expect(runScript(["boot"], { search: "?state=boot", seen: true, reduced: true }).boot).toBe(
      "hold",
    );
    expect(runScript(["boot"], { search: "?state=idle" }).boot).toBeNull();
    expect(runScript(["boot"], { search: "?state=nonsense" }).boot).toBeNull();
    expect(runScript(["boot"], {}).boot).toBe("");
  });

  // Rule 17: the layout renders the script as the element's string child, not raw HTML. React
  // writes that child unescaped but rewrites a `<script` or `</script` inside it (to `<\u0073cript`),
  // which would change the code and fail hydration, so the script must never hold one, with or
  // without the state names.
  it("holds no <script or </script, so React writes it into the page unchanged", () => {
    for (const states of [null, [...STATE_NAMES]]) {
      expect(bootScript(states)).not.toMatch(/<\/?script/i);
    }
    expect(renderToStaticMarkup(createElement(BootScript))).toBe(
      `<script>${bootScript(null)}</script>`,
    );
  });
});
