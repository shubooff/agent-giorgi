import {
  ASSEMBLY_ELEMENTS,
  BOOT_FRAME,
  BOOT_KEY,
  assemblyMs,
  holdEndsAt,
  lineAt,
} from "@/lib/boot";
import { tokens } from "@/lib/motion/tokens";
import type { RunState } from "@/lib/run/state";
import type { UiFields } from "@/lib/ui/store";

// The boot overlay's sequence (spec 02 section 12), kept out of the island so the unit tests can
// drive its phases, timers and the <html> attribute without a DOM (tests/unit/boot-sequence.test.ts).
// `BootOverlay` describes the phases.

export type Phase = "off" | "play" | "fade" | "hold" | "still";

export type View = { readonly phase: Phase; readonly shown: number };

export const OFF: View = { phase: "off", shown: 0 };

// Whether a key is set never decides a replay, and a refused storage only means the boot plays
// again next time: cosmetic, never an error (spec 02 section 12).
function markSeen(): void {
  try {
    sessionStorage.setItem(BOOT_KEY, "1");
  } catch {
    // Storage refused.
  }
}

function reducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function setBoot(value: string | null): void {
  const root = document.documentElement;
  if (value === null) root.removeAttribute("data-boot");
  else root.setAttribute("data-boot", value);
}

export type Deps = {
  readonly lines: number;
  readonly setUi: (fields: Partial<UiFields>) => void;
  readonly getUi: () => UiFields;
  readonly getRun: () => RunState;
  // Stops the live question in flight, a request still waiting for the server included (D-077
  // item 3, finding 2 of the review of batch b-25): a replay that starts calls it first, so an
  // accepted live run never plays over the boot. `RunPlayer`'s `useStopLive()`.
  readonly stopLive: () => void;
};

// The sequence, outside React: its phase, its timers and the <html> attribute. The island renders
// its view through `useSyncExternalStore`, whose server snapshot is `off`, so the hydrated page
// matches the server's HTML and the effects below only start, replay or skip it.
export function createSequence(deps: Deps): {
  readonly subscribe: (listener: () => void) => () => void;
  readonly view: () => View;
  readonly mount: () => () => void;
  readonly replay: () => void;
  readonly skip: (event: Event) => void;
} {
  let view: View = OFF;
  let timers: number[] = [];
  // The oldest key or click that skips the sequence, by `event.timeStamp`. A replay starts it at
  // the replay, so the click or key that asked for one never also skips it. The first boot takes
  // every key since the page began: the head script showed the overlay before the first paint, and
  // a key pressed before the island hydrated makes React hydrate inside that key's own dispatch, so
  // the island mounts after the key was pressed (#217).
  let skipsFrom = Number.NEGATIVE_INFINITY;
  // Whether the last cleanup cut a playing sequence short. React's development Strict Mode runs the
  // mount effect, its cleanup and the effect again on the same instance, so on this sequence: the
  // second mount then plays the boot again rather than reading the cleared attribute as a seen boot.
  let cut = false;
  // Whether a played sequence has started and not yet reached its end, which is the removal of the
  // attribute after the assembly. The overlay is `off` from `boot-fade` on while the assembly still
  // runs, so the overlay's phase cannot say this (review of batch b-16, finding 1).
  let running = false;
  // A cut during `play` sets the once-per-tab key a microtask later, and the same instance's next
  // mount cancels it. Strict Mode's cleanup and second mount run in one synchronous pass, so its
  // synthetic cut never sets the key before the boot has played; a real cut has no such mount and
  // sets it (review of batch b-16, finding 5). The attribute and `bootSeen` still change at once,
  // so a new island that mounts in the same commit shows the board (finding 1).
  let seenPending = false;
  const listeners = new Set<() => void>();

  const show = (next: View): void => {
    view = next;
    for (const listener of listeners) listener();
  };
  const clear = (): void => {
    for (const id of timers) window.clearTimeout(id);
    timers = [];
  };
  const after = (ms: number, fn: () => void): void => {
    timers.push(window.setTimeout(fn, ms));
  };

  // After the assembly, on desktop and tablet, the drawer opens on the Answer tab's welcome pane
  // (spec 02 section 12), unless it is already open or a run has started meanwhile.
  const welcome = (): void => {
    if (!matchMedia("(min-width: 768px)").matches) return;
    if (deps.getUi().drawerOpen || deps.getRun().status !== "idle") return;
    deps.setUi({ drawerOpen: true, tab: "answer" });
  };

  const finish = (): void => {
    if (view.phase !== "play") return;
    clear();
    markSeen();
    deps.setUi({ bootSeen: true });
    show({ phase: "fade", shown: deps.lines });
    setBoot("assemble");
    after(tokens.duration["boot-fade"], () => {
      show(OFF);
    });
    after(assemblyMs(ASSEMBLY_ELEMENTS), () => {
      running = false;
      setBoot(null);
      welcome();
    });
  };

  const play = (from: number): void => {
    clear();
    skipsFrom = from;
    running = true;
    deps.setUi({ bootSeen: false });
    setBoot("play");
    show({ phase: "play", shown: 0 });
    for (let index = 0; index < deps.lines; index += 1) {
      after(lineAt(index), () => {
        show({ phase: "play", shown: index + 1 });
      });
    }
    after(holdEndsAt(deps.lines), finish);
  };

  // The island leaves before the sequence ends (a remount of its subtree, an error boundary): <html>
  // is left as the end of the sequence leaves it, the attribute gone, the key set and the boot seen,
  // so CSS never holds or hides the board without the island (#192). "Before the end" is any time
  // from the first frame until the assembly's last timer, whatever the overlay shows (review of
  // batch b-16, finding 1). The drawer's welcome follows a whole assembly only, so a cut one does
  // not open it. A still replay only marks the boot seen; the held frame is the state route's and
  // stays.
  const unmount = (): void => {
    clear();
    const { phase } = view;
    if (running) {
      running = false;
      setBoot(null);
      cut = phase === "play";
      if (cut) {
        seenPending = true;
        queueMicrotask(() => {
          if (!seenPending) return;
          seenPending = false;
          markSeen();
        });
      } else markSeen();
    } else if (phase !== "still") return;
    deps.setUi({ bootSeen: true });
    show(OFF);
  };

  const still = (): void => {
    clear();
    skipsFrom = performance.now();
    deps.setUi({ bootSeen: false });
    show({ phase: "still", shown: deps.lines });
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    view: () => view,
    // The page as the head script left it, or a sequence the last cleanup cut short (`cut`).
    mount: () => {
      const state = document.documentElement.getAttribute("data-boot");
      const resume = cut;
      cut = false;
      seenPending = false;
      if (state === "hold") show({ phase: "hold", shown: BOOT_FRAME.lines });
      else if (state === "" || state === "play" || resume) play(Number.NEGATIVE_INFINITY);
      else deps.setUi({ bootSeen: true });
      return unmount;
    },
    // The mark or `/replay`. Ignored while a sequence shows, and while a run is in progress (spec
    // 02 section 12); otherwise it first stops a live question still waiting for the server. A played replay closes the drawer, as the board assembles from nothing; the
    // still list under reduced motion leaves the board, the drawer included, as it was (review of
    // batch b-9, finding 3).
    replay: () => {
      if (view.phase !== "off") return;
      const status = deps.getRun().status;
      if (status === "running" || status === "awaiting-approval") return;
      deps.stopLive();
      if (reducedMotion()) {
        still();
        return;
      }
      deps.setUi({ drawerOpen: false });
      play(performance.now());
    },
    skip: (event) => {
      if (event.timeStamp < skipsFrom) return;
      if (view.phase === "play") finish();
      else if (view.phase === "still") {
        deps.setUi({ bootSeen: true });
        show(OFF);
      }
    },
  };
}
