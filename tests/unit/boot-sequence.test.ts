import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSequence } from "@/components/shell/boot-sequence";
import { ASSEMBLY_ELEMENTS, BOOT_KEY, assemblyMs, holdEndsAt, lineAt } from "@/lib/boot";
import { tokens } from "@/lib/motion/tokens";
import { initialState } from "@/lib/run/state";
import { type UiFields, initialUi } from "@/lib/ui/store";

// Spec 02 section 12 and #192: the boot overlay's sequence, driven without a DOM. The globals it
// touches (<html>'s attribute, sessionStorage, matchMedia, the timers) are stubbed with only what
// it reads, and the timers are Vitest's fake ones.

const LINES = 10;

let attribute: string | null;
let storage: Map<string, string>;
let ui: UiFields;

function stubPage(boot: string | null): void {
  attribute = boot;
  storage = new Map();
  ui = initialUi();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", {
    documentElement: {
      getAttribute: (name: string) => (name === "data-boot" ? attribute : null),
      setAttribute: (name: string, value: string) => {
        if (name === "data-boot") attribute = value;
      },
      removeAttribute: (name: string) => {
        if (name === "data-boot") attribute = null;
      },
    },
  });
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value);
    },
  });
  // A desktop width, so the welcome would open, and no reduced motion.
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width") }));
}

function sequence(): ReturnType<typeof createSequence> {
  return createSequence({
    lines: LINES,
    setUi: (fields) => {
      ui = { ...ui, ...fields };
    },
    getUi: () => ui,
    getRun: initialState,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the boot sequence", () => {
  it("plays to its end on a first visit: assemble, then nothing, the key set and the welcome open", () => {
    stubPage("");
    const boot = sequence();
    boot.mount();
    expect(attribute).toBe("play");
    expect(boot.view().phase).toBe("play");
    vi.advanceTimersByTime(holdEndsAt(LINES));
    expect(attribute).toBe("assemble");
    expect(storage.get(BOOT_KEY)).toBe("1");
    vi.advanceTimersByTime(assemblyMs(ASSEMBLY_ELEMENTS));
    expect(attribute).toBeNull();
    expect(boot.view().phase).toBe("off");
    expect(ui.bootSeen).toBe(true);
    expect(ui.drawerOpen).toBe(true);
  });
});

// #192: a cleanup before the sequence ends leaves <html> where the board shows, with the boot
// marked seen, as the end of the sequence would.
describe("an unmount before the sequence ends", () => {
  it("during play clears data-boot, sets the key and marks the boot seen", async () => {
    stubPage("");
    const boot = sequence();
    const cleanup = boot.mount();
    vi.advanceTimersByTime(lineAt(3));
    expect(boot.view()).toEqual({ phase: "play", shown: 4 });
    cleanup();
    expect(attribute).toBeNull();
    expect(ui.bootSeen).toBe(true);
    // The key follows a microtask later, unless the same instance mounts again first (finding 5).
    await Promise.resolve();
    expect(storage.get(BOOT_KEY)).toBe("1");
    expect(ui.bootSeen).toBe(true);
    expect(boot.view().phase).toBe("off");
    // No timer is left to move the attribute again or to open the drawer.
    vi.advanceTimersByTime(holdEndsAt(LINES) + assemblyMs(ASSEMBLY_ELEMENTS));
    expect(attribute).toBeNull();
    expect(ui.drawerOpen).toBe(false);
  });

  it("during the assembly clears data-boot and leaves the boot seen", () => {
    stubPage("");
    const boot = sequence();
    const cleanup = boot.mount();
    vi.advanceTimersByTime(holdEndsAt(LINES) + tokens.duration["boot-fade"] / 2);
    expect(attribute).toBe("assemble");
    expect(boot.view().phase).toBe("fade");
    cleanup();
    expect(attribute).toBeNull();
    expect(storage.get(BOOT_KEY)).toBe("1");
    expect(ui.bootSeen).toBe(true);
    expect(boot.view().phase).toBe("off");
    vi.advanceTimersByTime(assemblyMs(ASSEMBLY_ELEMENTS));
    expect(attribute).toBeNull();
    expect(ui.drawerOpen).toBe(false);
  });

  // Review of batch b-16, finding 1: the cleanup asks whether the sequence has reached its end,
  // not which phase the overlay shows. The overlay is `off` from `boot-fade` on, but the assembly
  // runs until `assemblyMs`; a cut anywhere before that leaves no `data-boot` behind.
  const FADE = tokens.duration["boot-fade"];
  const ASSEMBLY = assemblyMs(ASSEMBLY_ELEMENTS);
  const HOLD = holdEndsAt(LINES);
  const cuts: readonly (readonly [string, number])[] = [
    ["at the first frame", 0],
    ["as the first line shows", lineAt(0)],
    ["as the last line shows", lineAt(LINES - 1)],
    ["just before the hold ends", HOLD - 1],
    ["as the fade starts", HOLD],
    ["just before the overlay is off", HOLD + FADE - 1],
    ["as the overlay is off", HOLD + FADE],
    ["650 ms into the assembly", HOLD + 650],
    ["just before the assembly ends", HOLD + ASSEMBLY - 1],
  ];
  it.each(cuts)("cut %s (%i ms) leaves no data-boot and the boot seen", async (_, at) => {
    stubPage("");
    const boot = sequence();
    const cleanup = boot.mount();
    vi.advanceTimersByTime(at);
    expect(attribute).not.toBeNull();
    cleanup();
    await Promise.resolve();
    expect(attribute).toBeNull();
    expect(storage.get(BOOT_KEY)).toBe("1");
    expect(ui.bootSeen).toBe(true);
    expect(boot.view().phase).toBe("off");
    vi.advanceTimersByTime(10_000);
    expect(attribute).toBeNull();
    expect(ui.drawerOpen).toBe(false);
    // A new island afterwards shows the board.
    const next = sequence();
    next.mount();
    expect(next.view().phase).toBe("off");
    expect(attribute).toBeNull();
  });

  it("after the sequence has ended changes nothing", () => {
    stubPage("");
    const boot = sequence();
    const cleanup = boot.mount();
    vi.advanceTimersByTime(HOLD + ASSEMBLY);
    expect(attribute).toBeNull();
    expect(ui.drawerOpen).toBe(true);
    cleanup();
    expect(attribute).toBeNull();
    expect(ui.drawerOpen).toBe(true);
    expect(ui.bootSeen).toBe(true);
  });

  it("during a still replay marks the boot seen and leaves <html> alone", () => {
    stubPage(null);
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const boot = sequence();
    const cleanup = boot.mount();
    boot.replay();
    expect(boot.view().phase).toBe("still");
    expect(ui.bootSeen).toBe(false);
    cleanup();
    expect(ui.bootSeen).toBe(true);
    expect(boot.view().phase).toBe("off");
    expect(attribute).toBeNull();
  });

  it("leaves the state route's held frame as it is", () => {
    stubPage("hold");
    const boot = sequence();
    const cleanup = boot.mount();
    cleanup();
    expect(attribute).toBe("hold");
    expect(storage.has(BOOT_KEY)).toBe(false);
    // React's development double mount shows the frame again.
    boot.mount();
    expect(boot.view().phase).toBe("hold");
  });

  it("lets a new island that mounts afterwards show the board, not the boot", () => {
    stubPage("");
    const first = sequence();
    const cleanup = first.mount();
    vi.advanceTimersByTime(lineAt(2));
    cleanup();
    const second = sequence();
    second.mount();
    expect(second.view().phase).toBe("off");
    expect(attribute).toBeNull();
    expect(ui.bootSeen).toBe(true);
  });
});

// React's Strict Mode in development runs an effect, its cleanup and the effect again on the same
// instance, so the same sequence object. The boot still plays, once and to its end.
describe("a development double mount", () => {
  it("plays the boot from the start, to its end", () => {
    stubPage("");
    const boot = sequence();
    const cleanup = boot.mount();
    cleanup();
    boot.mount();
    expect(attribute).toBe("play");
    expect(boot.view()).toEqual({ phase: "play", shown: 0 });
    expect(ui.bootSeen).toBe(false);
    vi.advanceTimersByTime(lineAt(LINES - 1));
    expect(boot.view()).toEqual({ phase: "play", shown: LINES });
    vi.advanceTimersByTime(holdEndsAt(LINES) - lineAt(LINES - 1));
    expect(attribute).toBe("assemble");
    vi.advanceTimersByTime(assemblyMs(ASSEMBLY_ELEMENTS));
    expect(attribute).toBeNull();
    expect(storage.get(BOOT_KEY)).toBe("1");
    expect(ui.bootSeen).toBe(true);
    expect(ui.drawerOpen).toBe(true);
  });

  // Review of batch b-16, finding 5: the synthetic cleanup between the two mounts is no cut, so it
  // leaves the once-per-tab key unset; a reload during that boot plays it again. The key is set
  // when the boot ends, as in production.
  it("leaves the key unset until the boot ends", async () => {
    stubPage("");
    const boot = sequence();
    const cleanup = boot.mount();
    cleanup();
    boot.mount();
    await Promise.resolve();
    await Promise.resolve();
    expect(storage.has(BOOT_KEY)).toBe(false);
    vi.advanceTimersByTime(holdEndsAt(LINES) - 1);
    await Promise.resolve();
    expect(storage.has(BOOT_KEY)).toBe(false);
    expect(attribute).toBe("play");
    vi.advanceTimersByTime(1);
    expect(storage.get(BOOT_KEY)).toBe("1");
    expect(attribute).toBe("assemble");
  });

  it("still sets the key at a real cut after the double mount", async () => {
    stubPage("");
    const boot = sequence();
    boot.mount()();
    const cleanup = boot.mount();
    vi.advanceTimersByTime(lineAt(2));
    cleanup();
    await Promise.resolve();
    expect(storage.get(BOOT_KEY)).toBe("1");
    expect(attribute).toBeNull();
    expect(ui.bootSeen).toBe(true);
  });

  it("on a page whose key is set shows the board both times", () => {
    stubPage(null);
    const boot = sequence();
    const cleanup = boot.mount();
    cleanup();
    boot.mount();
    expect(boot.view().phase).toBe("off");
    expect(attribute).toBeNull();
    expect(ui.bootSeen).toBe(true);
  });
});
