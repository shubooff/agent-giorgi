"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { tokens } from "@/lib/motion/tokens";
import { stateRouteActive } from "@/lib/replay/fixture-states";
import { useStage } from "@/lib/replay/stage-store";
import { type Layout, viewportPacing } from "@/lib/replay/pacer";
import type { AnswerState } from "@/lib/run/answer";
import type { RunState } from "@/lib/run/state";
import { useAnswerTransition, useRunTransition, useTicketEvents } from "@/lib/run/store";
import {
  answerTicket,
  type Box,
  firstCard,
  heldProgress,
  type TicketSignal,
  type TicketSpec,
  type TicketWords,
  ticketsFor,
  timeAt,
  type WireKey,
  type WirePath,
  wirePaths,
} from "@/lib/run/wires";
import type { AgentEvent, ContextCardId, RunStatus, ToolName } from "@/lib/schema";
import { useArriveAnswer } from "@/lib/ui/store";

// Spec 02 section 11: the wires, the tickets and the heartbeat, one client island. All of it is
// decoration (`aria-hidden`); the timeline and the Trace tab carry the same information as text.
// The server renders the two empty layers; after hydration a controller outside React measures the
// cards, writes the paths and starts the tickets with the Web Animations API (D-010). React holds
// none of it: a ticket is not state, and rendering one per event would re-render the board.

const SVG = "http://www.w3.org/2000/svg";

// A labelled ticket's dot travels as an element of its own in the dots layer, under every label,
// as v18 draws its dots in the SVG under the labels: an element with an `offset-path` is a stacking
// context, so a dot inside a ticket would paint over the label of a ticket added before it.
type Flight = {
  readonly spec: TicketSpec;
  readonly element: HTMLDivElement;
  readonly dot: HTMLDivElement | null;
  // The ticket's own animation of `offset-distance`, and its dot's, on the same timing.
  readonly travel: Animation;
  readonly glide: Animation | null;
  readonly fill: Animation;
  readonly lit: SVGPathElement;
  readonly lane: number | null;
  // Called when the flight ends, landed or interrupted: the answer ticket's arrival at the drawer.
  readonly done: (() => void) | null;
};

type Ghost = { readonly element: HTMLDivElement; readonly segment: SVGPathElement };

type Deps = {
  readonly contextKeys: readonly ContextCardId[];
  readonly tools: readonly ToolName[];
  readonly words: TicketWords;
  // Whether the build has the state route at all (the flag as the client sees it).
  readonly stateRoute: boolean;
};

type Controller = {
  readonly mount: (svg: SVGSVGElement, layer: HTMLDivElement) => () => void;
  readonly events: (accepted: readonly AgentEvent[], run: RunState, restarted: boolean) => void;
  readonly answer: (next: AnswerState, previous: AnswerState) => void;
  readonly status: (next: RunStatus) => void;
};

// An animation's `finished` rejects when it is cancelled; that is how a run-start ends a flight.
function settled(animation: Animation, then: () => void): void {
  animation.finished.then(then, () => undefined);
}

// `arrive` tells the drawer that the run's answer has reached it (the UI store's `answerArrival`);
// `begun` is how many runs the page's own player has begun (the stage's `runs`).
function createWires(deps: Deps, arrive: (runId: string) => void, begun: () => number): Controller {
  let svg: SVGSVGElement | null = null;
  let layer: HTMLDivElement | null = null;
  let dots: HTMLDivElement | null = null;
  let board: HTMLElement | null = null;
  let base: SVGGElement | null = null;
  let lit: SVGGElement | null = null;
  let layout: Layout = "desktop";
  let reduced = false;
  // The page was opened through the state route, which never runs the heartbeat.
  let route = false;
  // The tickets are the state route's held frame: only for the route's own fixture, never for a run
  // the visitor starts afterwards, which the page's player begins (review of batch b-11, finding 3).
  let held = false;
  let status: RunStatus = "idle";
  let beat: number | null = null;
  let order: readonly WirePath[] = [];
  const paths = new Map<WireKey, SVGPathElement>();
  const lits = new Map<WireKey, SVGPathElement>();
  const flights = new Set<Flight>();
  const ghosts = new Set<Ghost>();
  const lanes = new Set<number>();

  const moving = (): boolean => !reduced && layout !== "phone";

  function boxOf(element: Element | null, origin: DOMRect): Box | null {
    if (element === null) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    return {
      left: rect.left - origin.left,
      top: rect.top - origin.top,
      right: rect.right - origin.left,
      bottom: rect.bottom - origin.top,
    };
  }

  function card(selector: string): Element | null {
    return board?.querySelector(selector) ?? null;
  }

  function present<T>(value: T | null): value is T {
    return value !== null;
  }

  // The rendered boxes, relative to the board (spec 02 section 11.1). The cards are where CSS put
  // them; nothing here lays anything out.
  function measure(): void {
    if (board === null || base === null) return;
    const origin = board.getBoundingClientRect();
    const bar = Number.parseFloat(getComputedStyle(board).getPropertyValue("--size-bar-h"));
    const next = wirePaths(
      {
        boardHeight: board.clientHeight,
        barHeight: Number.isFinite(bar) ? bar : 0,
        context: deps.contextKeys
          .map((key) => {
            const box = boxOf(card(`[data-region="context"] [data-context="${key}"]`), origin);
            return box === null ? null : { key, box };
          })
          .filter(present),
        gate: boxOf(card('[data-region="gate"]'), origin),
        agent: boxOf(card('[data-region="agent"]'), origin),
        timeline: boxOf(card('[data-region="timeline"]'), origin),
        tools: deps.tools
          .map((tool) => {
            const box = boxOf(card(`[data-region="tools"] [data-tool="${tool}"]`), origin);
            return box === null ? null : { tool, box };
          })
          .filter(present),
      },
      layout,
    );
    const keep = new Set(next.map((path) => path.key));
    for (const [key, element] of paths) {
      if (keep.has(key)) continue;
      element.remove();
      paths.delete(key);
      lits.get(key)?.remove();
      lits.delete(key);
    }
    for (const flight of flights) {
      if (!keep.has(flight.spec.wire)) land(flight, false);
    }
    for (const { key, d } of next) {
      let element = paths.get(key);
      if (element === undefined) {
        element = document.createElementNS(SVG, "path");
        element.setAttribute("class", "wire");
        element.setAttribute("pathLength", "1");
        element.dataset.wire = key;
        base.append(element);
        paths.set(key, element);
      }
      if (element.getAttribute("d") !== d) {
        element.setAttribute("d", d);
        lits.get(key)?.setAttribute("d", d);
        for (const flight of flights) {
          if (flight.spec.wire !== key) continue;
          flight.element.style.setProperty("offset-path", `path("${d}")`);
          flight.dot?.style.setProperty("offset-path", `path("${d}")`);
        }
      }
    }
    order = next;
  }

  // Spec 07 section 4.1, "Wires draw in": when the board has assembled, each wire, the nth after
  // n × wire-stagger. Under reduced motion they are simply there.
  function drawIn(): void {
    if (!moving()) return;
    order.forEach(({ key }, index) => {
      const element = paths.get(key);
      if (element === undefined) return;
      element.style.setProperty("stroke-dasharray", "1");
      const stagger = index * tokens.duration["wire-stagger"];
      const animation = element.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
        duration: tokens.duration["wire-draw"],
        delay: stagger,
        easing: tokens.easing.standard,
        fill: "backwards",
      });
      settled(animation, () => element.style.removeProperty("stroke-dasharray"));
    });
  }

  function litFor(wire: WireKey, signal: TicketSignal): SVGPathElement | null {
    const path = paths.get(wire);
    if (path === undefined || lit === null) return null;
    let element = lits.get(wire);
    if (element === undefined) {
      element = document.createElementNS(SVG, "path");
      element.setAttribute("class", "wire wire--lit");
      element.setAttribute("pathLength", "1");
      element.dataset.lit = wire;
      lit.append(element);
      lits.set(wire, element);
    }
    element.setAttribute("d", path.getAttribute("d") ?? "");
    element.dataset.k = signal;
    return element;
  }

  // The faint trail a wire keeps after its ticket (spec 07 section 3.8), at once or over trail-fade.
  function trail(element: SVGPathElement, fade: boolean): void {
    for (const animation of element.getAnimations()) animation.cancel();
    element.style.opacity = String(tokens.value.trail);
    if (!fade) return;
    element.animate([{ opacity: 1 }, { opacity: tokens.value.trail }], {
      duration: tokens.duration["trail-fade"],
      easing: tokens.easing.standard,
    });
  }

  function freeLane(): number {
    let lane = 0;
    while (lanes.has(lane)) lane += 1;
    lanes.add(lane);
    return lane;
  }

  function dotOf(): HTMLSpanElement {
    const dot = document.createElement("span");
    dot.className = "ticket__dot";
    return dot;
  }

  // A labelled ticket's dot (see Flight).
  function dotElement(spec: TicketSpec, d: string): HTMLDivElement {
    const element = document.createElement("div");
    element.className = "ticket";
    element.dataset.dot = spec.kind;
    element.dataset.k = spec.signal;
    element.style.setProperty("offset-path", `path("${d}")`);
    element.append(dotOf());
    return element;
  }

  function ticketElement(
    spec: Pick<TicketSpec, "kind" | "wire" | "signal" | "small" | "back" | "label">,
    d: string,
    lane: number | null,
  ): HTMLDivElement {
    const element = document.createElement("div");
    element.className = "ticket";
    element.dataset.part = "ticket";
    element.dataset.ticket = spec.kind;
    element.dataset.wire = spec.wire;
    element.dataset.k = spec.signal;
    if (spec.small) element.dataset.small = "";
    element.style.setProperty("offset-path", `path("${d}")`);
    if (spec.label === null || lane === null) {
      element.append(dotOf());
      return element;
    }
    const label = document.createElement("div");
    label.className = "ticket__label";
    label.style.setProperty("--lane", String(lane));
    if (spec.back) label.dataset.back = "";
    const first = document.createElement("div");
    first.className = "ticket__1";
    if (spec.label.tag !== null) {
      const tag = document.createElement("em");
      tag.textContent = spec.label.tag;
      first.append(tag);
    }
    first.append(spec.label.title);
    label.append(first);
    if (spec.label.sub !== null) {
      const second = document.createElement("div");
      second.className = "ticket__2";
      second.textContent = spec.label.sub;
      label.append(second);
    }
    element.append(label);
    return element;
  }

  // A flight ends: the ticket goes and its wire keeps a trail, faded in unless `fade` is false.
  function land(flight: Flight, fade: boolean): void {
    if (!flights.delete(flight)) return;
    flight.element.remove();
    flight.dot?.remove();
    if (flight.lane !== null) lanes.delete(flight.lane);
    flight.fill.cancel();
    const busy = [...flights].some((other) => other.lit === flight.lit);
    if (!busy && flight.lit.isConnected) trail(flight.lit, fade);
    flight.done?.();
  }

  // Rule 8 of spec 07 section 1: an interrupted ticket fades over `fast` with `exit`, never snaps.
  // Its place and its lit wire's fill are frozen where they were.
  // Under reduced motion or on a phone nothing is rendered to fade, and nothing may animate: it goes.
  function freeze(animation: Animation): void {
    animation.pause();
    try {
      animation.commitStyles();
    } catch {
      // The element is not rendered (a phone hides the layers): there is no style to keep.
    }
    animation.cancel();
  }

  function fadeOut(element: Element, animations: readonly Animation[], then: () => void): void {
    for (const animation of animations) freeze(animation);
    if (!moving()) {
      then();
      return;
    }
    const fade = element.animate([{ opacity: 0 }], {
      duration: tokens.duration.fast,
      easing: tokens.easing.exit,
      fill: "forwards",
    });
    settled(fade, then);
  }

  // An interrupted answer ticket still arrives: a run-error, or a change to a phone or to reduced
  // motion, leaves the drawer to open as it does where no ticket flies; after a run-start the drawer
  // ignores the arrival, which names the run before it.
  function interrupt(flight: Flight): void {
    flights.delete(flight);
    if (flight.lane !== null) lanes.delete(flight.lane);
    fadeOut(flight.element, [flight.travel], () => flight.element.remove());
    const { dot, glide } = flight;
    if (dot !== null && glide !== null) fadeOut(dot, [glide], () => dot.remove());
    freeze(flight.fill);
    flight.done?.();
  }

  // `done` is called when the ticket's flight ends, or at once when no ticket flies.
  function start(spec: TicketSpec, done: (() => void) | null = null): void {
    if (!moving() || layer === null || dots === null) {
      done?.();
      return;
    }
    const d = paths.get(spec.wire)?.getAttribute("d");
    const lit = litFor(spec.wire, spec.signal);
    if (d === undefined || d === null || lit === null) {
      done?.();
      return;
    }

    // The state route (spec 03 section 9.2): what has arrived shows its trail, and a call still
    // open is held part-way, so the frame is the same every time.
    const heldCalls = [...flights].filter((flight) => flight.spec.kind === "call").length;
    if (held) {
      if (spec.kind === "result") {
        for (const flight of flights) if (flight.spec.callId === spec.callId) land(flight, false);
      }
      if (spec.kind !== "call") {
        trail(lit, false);
        done?.();
        return;
      }
    }

    const lane = spec.label === null ? null : freeLane();
    const element = ticketElement(spec, d, lane);
    const dot = lane === null ? null : dotElement(spec, d);
    if (dot === null) dots.append(element);
    else {
      dots.append(dot);
      layer.append(element);
    }
    const duration = tokens.duration[spec.duration];
    const timing = { duration, delay: spec.delay, easing: tokens.easing.packet };
    const [from, to] = spec.back ? ["100%", "0%"] : ["0%", "100%"];
    const keyframes = [
      { offsetDistance: from, opacity: 1 },
      { offsetDistance: to, opacity: 1 },
    ];
    const travel = element.animate(keyframes, timing);
    const glide = dot === null ? null : dot.animate(keyframes, timing);
    for (const animation of lit.getAnimations()) animation.cancel();
    lit.style.opacity = "1";
    const fill = lit.animate([{ strokeDashoffset: spec.back ? -1 : 1 }, { strokeDashoffset: 0 }], {
      ...timing,
      fill: "backwards",
    });
    const flight: Flight = { spec, element, dot, travel, glide, fill, lit, lane, done };
    flights.add(flight);
    if (held) {
      const at = spec.delay + duration * timeAt(tokens.easing.packet, heldProgress(heldCalls));
      for (const animation of [travel, glide, fill]) {
        if (animation === null) continue;
        animation.pause();
        animation.currentTime = at;
      }
      return;
    }
    settled(travel, () => land(flight, true));
  }

  // A run-start or a run-error (D-055): every ticket, lit wire and trail fades out over `fast`.
  function clear(): void {
    for (const flight of flights) interrupt(flight);
    for (const element of lits.values()) {
      fadeOut(element, element.getAnimations(), () => element.remove());
    }
    lits.clear();
    lanes.clear();
    for (const ghost of ghosts) {
      ghosts.delete(ghost);
      fadeOut(ghost.element, ghost.element.getAnimations(), () => ghost.element.remove());
      ghost.segment.remove();
    }
  }

  // Spec 02 section 11.3: one unlabelled dot along a random context wire, at reduced opacity.
  function pulse(): void {
    if (dots === null || lit === null) return;
    const wires = order.filter(({ key }) => key.startsWith("ctx-"));
    const wire = wires[Math.floor(Math.random() * wires.length)];
    if (wire === undefined) return;
    const element = ticketElement(
      { kind: "context", wire: wire.key, signal: "context", small: true, back: false, label: null },
      wire.d,
      null,
    );
    element.dataset.ticket = "heartbeat";
    const segment = document.createElementNS(SVG, "path");
    segment.setAttribute("class", "wire wire--ghost");
    segment.setAttribute("pathLength", "1");
    segment.setAttribute("d", wire.d);
    segment.dataset.k = "context";
    dots.append(element);
    lit.append(segment);
    const timing = { duration: tokens.duration.heartbeat, easing: tokens.easing.packet };
    const opacity = tokens.value.heartbeat;
    const travel = element.animate(
      [
        { offsetDistance: "0%", opacity },
        { offsetDistance: "100%", opacity },
      ],
      timing,
    );
    segment.animate([{ strokeDashoffset: 0.18 }, { strokeDashoffset: -0.82 }], timing);
    const ghost: Ghost = { element, segment };
    ghosts.add(ghost);
    settled(travel, () => {
      ghosts.delete(ghost);
      element.remove();
      segment.remove();
    });
  }

  // The heartbeat runs while idle, visible, on a desktop, after the boot, never under reduced
  // motion or the state route; otherwise no timer runs at all.
  function sync(): void {
    const on =
      board !== null &&
      layout === "desktop" &&
      !reduced &&
      !route &&
      status === "idle" &&
      !document.hidden &&
      !document.documentElement.hasAttribute("data-boot");
    if (on && beat === null)
      beat = window.setInterval(pulse, tokens.duration["heartbeat-interval"]);
    if (!on && beat !== null) {
      window.clearInterval(beat);
      beat = null;
    }
  }

  function readMedia(): void {
    const pacing = viewportPacing();
    layout = pacing.layout;
    reduced = pacing.reducedMotion;
    if (!moving()) clear();
  }

  return {
    mount: (svgElement, layerElement) => {
      svg = svgElement;
      layer = layerElement;
      board = svgElement.parentElement;
      route = stateRouteActive(deps.stateRoute);
      held = route && begun() === 0;
      base = document.createElementNS(SVG, "g");
      lit = document.createElementNS(SVG, "g");
      svg.append(base, lit);
      dots = document.createElement("div");
      layerElement.append(dots);
      readMedia();
      measure();
      sync();

      const observer = new ResizeObserver(() => measure());
      if (board !== null) {
        observer.observe(board);
        const watched = board.querySelectorAll(
          '[data-region="context"], [data-region="tools"], .mid > *, [data-context], [data-region="tools"] [data-tool]',
        );
        for (const element of watched) observer.observe(element);
      }
      let live = true;
      void document.fonts.ready.then(() => {
        if (live) measure();
      });
      const queries = [
        "(max-width: 767px)",
        "(max-width: 1023px)",
        "(prefers-reduced-motion: reduce)",
      ].map((query) => window.matchMedia(query));
      const onMedia = (): void => {
        readMedia();
        measure();
        sync();
      };
      for (const query of queries) query.addEventListener("change", onMedia);
      // `data-boot` moves "" → "play" → "assemble" → removed (spec 02 section 12); the wires draw
      // in when it is removed after the assembly, and are measured again at every step.
      const boot = new MutationObserver((records) => {
        const assembled = records.some(
          (record) =>
            record.oldValue === "assemble" && !document.documentElement.hasAttribute("data-boot"),
        );
        measure();
        if (assembled) drawIn();
        sync();
      });
      boot.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-boot"],
        attributeOldValue: true,
      });
      document.addEventListener("visibilitychange", sync);

      return () => {
        live = false;
        observer.disconnect();
        boot.disconnect();
        for (const query of queries) query.removeEventListener("change", onMedia);
        document.removeEventListener("visibilitychange", sync);
        if (beat !== null) window.clearInterval(beat);
        beat = null;
        for (const flight of flights) flight.travel.cancel();
        flights.clear();
        ghosts.clear();
        lanes.clear();
        paths.clear();
        lits.clear();
        base?.remove();
        lit?.remove();
        layerElement.replaceChildren();
        svg = null;
        layer = null;
        dots = null;
        board = null;
        base = null;
        lit = null;
      };
    },
    events: (accepted, run, restarted) => {
      if (restarted) {
        clear();
        held = route && begun() === 0;
      }
      for (const event of accepted) {
        // D-055, spec 02 section 11.2: a run-error, like a run-start, pauses every ticket where it
        // is and fades it, every lit wire and every trail out; no signal colour outlives the run.
        if (event.type === "run-error") clear();
        for (const spec of ticketsFor(event, run, deps.words, deps.contextKeys)) start(spec);
      }
    },
    // Spec 07 section 4.1, the first `block`: the answer ticket flies to the closed drawer, which
    // opens when it lands (DrawerTabs, on the arrival).
    answer: (next, previous) => {
      const runId = next.runId;
      if (runId === null || !firstCard(next, previous)) return;
      start(answerTicket(deps.words), () => arrive(runId));
    },
    status: (next) => {
      status = next;
      sync();
    },
  };
}

export function Wires(props: Deps): ReactNode {
  const arrive = useArriveAnswer();
  const stage = useStage();
  const [controller] = useState(() => createWires(props, arrive, () => stage.snapshot().runs));
  const svgRef = useRef<SVGSVGElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const layer = layerRef.current;
    if (svg === null || layer === null) return;
    return controller.mount(svg, layer);
  }, [controller]);

  useTicketEvents(controller.events);
  useAnswerTransition(controller.answer);
  useRunTransition((next: RunState, previous: RunState) => {
    if (next.status !== previous.status) controller.status(next.status);
  });

  return (
    <>
      <svg ref={svgRef} className="wires" aria-hidden="true" />
      <div ref={layerRef} className="tickets" aria-hidden="true" />
    </>
  );
}
