import { tokens } from "@/lib/motion/tokens";
import { ContextCardIdSchema, type AgentEvent, type AgentEventType } from "@/lib/schema";

// The pacer of spec 02 section 10. It sits between every event source and `apply` and decides
// **when** an event is applied, never what it says: every `atMs`, duration and count on screen stays
// the recorded one (rule 3).
//
//   wait before event n = max(cost(event n−1), min(atMs[n] − atMs[n−1], gapCapMs), hold(event n−1))
//                         / speed
//
// The cost is a property of the event just applied: the choreography it starts must finish before
// the next event lands, so a run reads as a sequence of finished movements. The recorded gap is the
// other bound, capped (D-005, D-053), so a run never goes faster than it reads and never slower than
// it was recorded beyond the cap. The hold is the least time an event stays on stage where the
// model's work could be too quick to see (D-053 item 3). Ported from `archive/batch-m1`
// `src/lib/replay/pacer.ts`, with the graph's packet and camera costs replaced by v18's tickets.

// D-053 item 3 (was 1200, D-005).
export const GAP_CAP_MS = 1600;

// D-053 item 3: the least time each of these events stays on stage before the next one is
// released. Every other event holds nothing, because a hold over a tiny recorded gap only freezes
// the stage clock. Pacing values, like the cap, not choreography: nothing animates over them.
export const HOLDS = {
  "run-start": 600,
  "step-start": 1000,
  "eval-result": 400,
} as const satisfies Readonly<Partial<Record<AgentEventType, number>>>;

type Duration = keyof typeof tokens.duration;

// The wires a ticket travels (spec 02 section 11.1). Which of them is drawn depends on the width.
type Wire = "guard" | "context" | "tool" | "answer";

export type Layout = "desktop" | "tablet" | "phone";

type Cost = {
  // Motion that plays at every width: a status change, the scan line, the drawer.
  readonly motion: readonly Duration[];
  // A ticket on a wire. Where the wire is not drawn the whole ticket, staggers included, is
  // replaced by `hold`, the wait v18 uses when a wire is absent (spec 02 section 10.2).
  readonly ticket?: {
    readonly wire: Wire;
    readonly duration: Duration;
    // One of these per context wire after the first: the dots are staggered.
    readonly perExtraContextWire?: Duration;
  };
  // The cost of a second and later event of the same type in one run, where it differs: only
  // `block`, whose first card rides the answer ticket and whose later cards land one stagger apart.
  readonly later?: readonly Duration[];
};

// Spec 02 section 10.2, written once. Each cost is a sum of motion tokens, so retuning a token
// retunes the pacing; the tests read the same tokens and never a literal.
export const COSTS = {
  "run-start": { motion: ["dim"] },
  "gate-result": { motion: ["gate-scan"], ticket: { wire: "guard", duration: "ticket-short" } },
  "context-ready": {
    motion: [],
    ticket: { wire: "context", duration: "ticket-short", perExtraContextWire: "stagger" },
  },
  "step-start": { motion: ["status"] },
  "tool-call": { motion: [], ticket: { wire: "tool", duration: "ticket-call" } },
  "tool-result": { motion: [], ticket: { wire: "tool", duration: "ticket-result" } },
  "tool-error": { motion: ["status"] },
  "step-finish": { motion: ["status"] },
  "approval-request": { motion: ["status"] },
  // Approved, the call's ticket flies after the status change (spec 02 section 11.2, D-055), so the
  // outcome waits for it to land (D-057). A denial starts no ticket and nothing follows it.
  "approval-response": { motion: ["status"], ticket: { wire: "tool", duration: "ticket-call" } },
  "text-delta": { motion: [] },
  block: {
    motion: ["card-land"],
    ticket: { wire: "answer", duration: "ticket-answer" },
    later: ["stagger"],
  },
  "eval-result": { motion: ["status"] },
  "run-finish": { motion: ["drawer"] },
  "run-error": { motion: ["status"] },
} as const satisfies Readonly<Record<AgentEventType, Cost>>;

// Spec 02 section 3: every wire on a desktop; no context wires on a tablet; none on a phone.
const WIRES: Readonly<Record<Layout, readonly Wire[]>> = {
  desktop: ["guard", "context", "tool", "answer"],
  tablet: ["guard", "tool", "answer"],
  phone: [],
};

// One wire per context card. The count is read from the schema the config's cards are checked
// against (exactly one card per id), not typed.
const CONTEXT_WIRES = ContextCardIdSchema.options.length;

// Each event type's cost, the first time and later in one run, and its hold (D-053).
export type CostTable = Readonly<
  Record<AgentEventType, { first: number; later: number; hold: number }>
>;

function sum(durations: readonly Duration[]): number {
  return durations.reduce((total, name) => total + tokens.duration[name], 0);
}

function costOf(cost: Cost, layout: Layout): number {
  const { ticket } = cost;
  if (ticket === undefined) return sum(cost.motion);
  const travels = WIRES[layout].includes(ticket.wire)
    ? tokens.duration[ticket.duration] +
      (ticket.perExtraContextWire === undefined
        ? 0
        : (CONTEXT_WIRES - 1) * tokens.duration[ticket.perExtraContextWire])
    : tokens.duration.hold;
  return sum(cost.motion) + travels;
}

function holdOf(type: string): number {
  return (HOLDS as Readonly<Record<string, number>>)[type] ?? 0;
}

// The table is chosen when a run starts, from the width and the motion preference; a change of
// width during a run does not change it. Under reduced motion every cost and every hold is 0 and a
// run takes its recorded time with capped gaps.
export function costTable(options: { layout: Layout; reducedMotion: boolean }): CostTable {
  const entries = Object.entries(COSTS).map(([type, cost]: [string, Cost]) => {
    if (options.reducedMotion) return [type, { first: 0, later: 0, hold: 0 }];
    const first = costOf(cost, options.layout);
    return [
      type,
      { first, later: cost.later === undefined ? first : sum(cost.later), hold: holdOf(type) },
    ];
  });
  return Object.fromEntries(entries) as CostTable;
}

export const ZERO_COSTS: CostTable = costTable({ layout: "desktop", reducedMotion: true });

// One scheduled release (D-056): the last released event's `atMs`, the next event's, and the real
// milliseconds the pacer waits between them. The stage clock runs the timeline from one to the
// other over the wait, and never past the next (D-053 item 2).
export type Release = {
  readonly fromMs: number;
  readonly toMs: number;
  readonly waitMs: number;
};

export type PacerOptions = {
  readonly costs?: CostTable;
  readonly gapCapMs?: number;
  // A factor on the whole wait, never on the trace: 2 plays twice as fast and every number on
  // screen stays the recorded one.
  readonly speed?: number;
  // Told of every wait the pacer decides, the first event's excepted, as it decides it: before the
  // wait starts, with the event before it already applied.
  readonly onSchedule?: (release: Release) => void;
};

export type Pacer = {
  // The real milliseconds to wait before applying this event. The first event waits nothing.
  readonly next: (event: AgentEvent) => number;
  // Forget the previous event, for a new run.
  readonly reset: () => void;
};

export function createPacer(options: PacerOptions = {}): Pacer {
  const costs = options.costs ?? costTable({ layout: "desktop", reducedMotion: false });
  const gapCapMs = options.gapCapMs ?? GAP_CAP_MS;
  const speed = options.speed ?? 1;
  if (!(speed > 0) || !Number.isFinite(speed)) {
    throw new RangeError(`createPacer: speed must be a positive number, got ${String(speed)}`);
  }
  if (!(gapCapMs >= 0)) {
    throw new RangeError(`createPacer: gapCapMs must not be negative, got ${String(gapCapMs)}`);
  }

  let previous: { event: AgentEvent; cost: number; hold: number } | null = null;
  const seen = new Set<AgentEventType>();

  return {
    next: (event: AgentEvent): number => {
      // The cost belongs to this event, but is paid before the next one: it is the choreography
      // this event starts. An event the reducer will drop still pays it; the pacer is upstream of
      // the reducer and does not know.
      const entry = costs[event.type];
      const cost = seen.has(event.type) ? entry.later : entry.first;
      seen.add(event.type);
      const last = previous;
      previous = { event, cost, hold: entry.hold };
      if (last === null) return 0;
      const recorded = Math.max(0, Math.min(event.atMs - last.event.atMs, gapCapMs));
      const wait = Math.max(last.cost, recorded, last.hold) / speed;
      options.onSchedule?.({ fromMs: last.event.atMs, toMs: event.atMs, waitMs: wait });
      return wait;
    },
    reset: (): void => {
      previous = null;
      seen.clear();
    },
  };
}

// The state route's pacing (spec 03 section 9.2): no costs, no holds and no gaps, so a state is
// reached in milliseconds and renders the same every time.
export function createInstantPacer(): Pacer {
  return createPacer({ costs: ZERO_COSTS, gapCapMs: 0 });
}

// The CSS breakpoints of spec 02 section 3, read once when a run starts (section 3.5). Outside a
// browser there is no viewport and the desktop table applies.
export function viewportPacing(): { layout: Layout; reducedMotion: boolean } {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return { layout: "desktop", reducedMotion: false };
  }
  const matches = (query: string): boolean => window.matchMedia(query).matches;
  const layout: Layout = matches("(max-width: 767px)")
    ? "phone"
    : matches("(max-width: 1023px)")
      ? "tablet"
      : "desktop";
  return { layout, reducedMotion: matches("(prefers-reduced-motion: reduce)") };
}
