import { tokens } from "@/lib/motion/tokens";
import type { Registry } from "@/lib/content/build";
import type { Release } from "@/lib/release";

// The boot sequence of spec 02 section 12: its lines, its timing and the inline head script that
// holds the board before the first paint. Pure, so the unit tests read the same values the page
// shows; the island (`BootOverlay`) and the layout's script use them, and nothing here touches the
// DOM.

// The one sessionStorage key: the boot has played in this tab.
export const BOOT_KEY = "ag-boot";

// The board part a line names, whose signal its value takes (D-054): the agent's amber, the
// context's cyan, the tools' violet, the gate's evaluator green. `null` keeps `text-primary`.
export type BootSignal = "agent" | "context" | "tool" | "eval";

// One row of the overlay. A labelled row is `› label ........ value`; a continuation row (the
// tool names under `tools`) is indented and has no value.
export type BootLine = {
  readonly label: string;
  readonly value: string;
  readonly indent: boolean;
  readonly signal: BootSignal | null;
};

const SEP = " · ";

// The words a boot line may never contain, because nothing is checked while it plays (spec 02
// sections 12 and 13.6). Whole words: `untagged` is the release line's value without a tag.
export const CLAIM_WORDS = ["ok", "ready", "armed", "signed", "tagged", "listening"] as const;

export function claims(text: string): readonly string[] {
  const words = text.toLowerCase().split(/[^a-z]+/);
  return CLAIM_WORDS.filter((claim) => words.includes(claim));
}

// The lines, in spec 02 section 12's order. Every value is a count or a name known at build time:
// from the config, the registry or the version module (rule 3). Each takes the signal of the board
// part it names (D-054); the colour previews the part that lights a moment later, and stands for no
// verdict (spec 02 section 13.6).
export function bootLines(registry: Registry, release: Release): readonly BootLine[] {
  const { config } = registry;
  const words = config.ui.boot;
  const count = (n: number): string => n.toLocaleString("en-US");
  const samples = registry.items.filter((item) => item.sample).length;
  const names = config.tools.map((tool) => tool.name);
  const half = Math.ceil(names.length / 2);
  const row = (label: string, value: string, signal: BootSignal | null): BootLine => ({
    label,
    value,
    indent: false,
    signal,
  });
  // The tool names stay muted (D-054 item 1): only a value takes a signal.
  const more = (label: string): BootLine => ({ label, value: "", indent: true, signal: null });
  return [
    row(words.identity, config.identity.uri, "agent"),
    row(
      words.content,
      `${count(registry.items.length)} ${words.items}${SEP}${count(samples)} ${words.sample}`,
      "context",
    ),
    row(words.tools, count(names.length), "tool"),
    more(names.slice(0, half).join(SEP)),
    more(names.slice(half).join(SEP)),
    row(words.gate, `${count(config.gate.checks.length)} ${words.checks}`, "eval"),
    row(words.mcp, `${count(registry.mcpTools.length)} ${words.exposed}`, "tool"),
    row(words.model, config.model.id, "agent"),
    row(
      words.limits,
      [
        `${count(config.model.maxPromptChars)} ${words.chars}`,
        `${count(config.model.maxSteps)} ${words.steps}`,
        `${count(config.model.maxOutputTokens)} ${words.tokens}`,
      ].join(SEP),
      "agent",
    ),
    row(words.release, release.tag ?? config.ui.top.untagged, null),
  ];
}

// The frame the `boot` state holds (spec 03 section 9.2): v18's, after its sixth row with the bar
// at 75%. A design frame, not a moment of the sequence: the sequence's bar after six of ten rows is
// at 60%.
export const BOOT_FRAME = { lines: 6, bar: 0.75 } as const;

// When the nth row appears, in milliseconds from the start: `boot-lead`, then one row every
// `boot-line` (spec 07 section 4.1, Boot 1).
export function lineAt(index: number): number {
  return tokens.duration["boot-lead"] + index * tokens.duration["boot-line"];
}

// When the overlay starts to fade on its own: `boot-hold` after the last row (Boot 2).
export function holdEndsAt(rows: number): number {
  return lineAt(Math.max(rows - 1, 0)) + tokens.duration["boot-hold"];
}

// The bar after `shown` of `rows` rows, as the scale of its fill (Boot 1c).
export function barScale(shown: number, rows: number): number {
  return rows === 0 ? 1 : Math.min(shown, rows) / rows;
}

// How long the board's assembly takes once the overlay leaves: the last of `elements` starts
// `(elements - 1) × assemble-stagger` in and takes `assemble` (Assemble 1).
export function assemblyMs(elements: number): number {
  return Math.max(elements - 1, 0) * tokens.duration["assemble-stagger"] + tokens.duration.assemble;
}

// The elements that assemble, in DOM order: the context column's head and its seven cards, the ask
// box, the gate, the agent card and the timeline, the tool column's head and its six cards. The
// indexes are set in boot.css; this count times the assembly.
export const ASSEMBLY_ELEMENTS = 19;

// The inline script in the document head (spec 02 section 12). It runs before the first paint and
// only sets `data-boot` on <html>; CSS then shows the overlay and holds the board's regions at
// their start state. Without JavaScript it never runs, so the page is complete (spec 02 section
// 4.3).
//
// - Only on `/`: the root layout holds it, and no other route has a board to hold.
// - Not under reduced motion, and not once the key is set. A browser that refuses storage plays the
//   boot every time.
// - `bootStates` is null in a build without the test flag, and the script then has no state-route
//   branch at all. With the flag, a `?state=` page boots only when its preset says so, and holds
//   the frame (`hold`) whatever the key and the motion preference (spec 03 section 9.2).
// - If the island has not taken over (`play`) when the sequence would have ended, the script lets
//   the board go, so a page whose script bundle never arrives is not left behind the overlay.
export function bootScript(bootStates: readonly string[] | null): string {
  const failsafe = holdEndsAt(10) + tokens.duration["boot-line"];
  const route =
    bootStates === null
      ? ""
      : `var q=new URLSearchParams(location.search).get("state");` +
        `if(q!==null){if(${JSON.stringify(bootStates)}.indexOf(q)>=0)d.setAttribute("data-boot","hold");return}`;
  return (
    `(function(){var d=document.documentElement;if(location.pathname!=="/")return;${route}` +
    `if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;` +
    `var seen=false;try{seen=sessionStorage.getItem(${JSON.stringify(BOOT_KEY)})==="1"}catch(e){}` +
    `if(seen)return;d.setAttribute("data-boot","");` +
    `setTimeout(function(){if(d.getAttribute("data-boot")==="")d.removeAttribute("data-boot")},${failsafe})})()`
  );
}
