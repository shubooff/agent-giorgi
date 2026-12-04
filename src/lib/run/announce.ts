import type { AgentEvent, LoopStep } from "@/lib/schema";
import { reduce } from "./reducer";
import { drawerStatus, loopPhase, runStateLabel } from "./selectors";
import { initialState, type RunState } from "./state";

// Spec 03 section 7.2: what the page's one live region says, as a pure function of the run's
// events. The texts come from the functions that draw the visible labels — the top bar's run state,
// the loop's words, the drawer's status line — so the region and the page cannot disagree, and
// nothing here is a number the events did not carry (rule 3).
//
// The region renders the list this returns, one paragraph per announcement keyed by its run and its
// index (D-051). A paragraph is added once, when its event is applied; re-rendering, switching a
// tab or reopening the drawer adds none, so each announcement is heard once.

export type AnnounceWords = {
  // The loop's step names, the words the loop card shows (config `ui.agent.loop`).
  readonly loop: Readonly<Record<LoopStep, string>>;
  // An approval request, a sentence from the config (`ui.live.approval`).
  readonly approval: string;
};

export type Announcements = {
  // The run the announcements belong to, for the region's keys; null before any run.
  readonly runId: string | null;
  readonly texts: readonly string[];
};

function entered(next: RunState, previous: RunState, status: RunState["status"]): boolean {
  return next.status === status && previous.status !== status;
}

// What one accepted event says, given the run state before and after it. Most events say nothing:
// `text-delta` never reaches the run state (rule 2), so it cannot flood the region.
export function announcement(
  next: RunState,
  previous: RunState,
  event: AgentEvent,
  words: AnnounceWords,
): readonly string[] {
  if (next === previous) return [];
  const said: string[] = [];
  // A run starting, with its prompt; a refused empty prompt has none to say.
  if (event.type === "run-start") {
    const label = runStateLabel(next).text;
    said.push(event.prompt.trim().length > 0 ? `${label} · ${event.prompt}` : label);
  }
  // A refusal, with its failing check, when the gate says so (the run finishes right after).
  if (next.gate !== previous.gate && next.gate?.verdict === "refuse") {
    const status = drawerStatus(next);
    if (status !== null) said.push(status);
  }
  const phase = loopPhase(next);
  if (phase !== null && phase !== loopPhase(previous)) said.push(words.loop[phase]);
  if (next.approval?.state === "pending" && previous.approval?.state !== "pending") {
    said.push(words.approval);
  }
  if (entered(next, previous, "finished")) {
    // After an approval settles, the run state says what became of the message (`not sent`,
    // `answered`); otherwise the status line is the finished run's verdict.
    const settled = previous.status === "awaiting-approval";
    const text = settled ? runStateLabel(next).text : drawerStatus(next);
    if (text !== null) said.push(text);
  }
  if (entered(next, previous, "error")) {
    const status = drawerStatus(next);
    if (status !== null) said.push(status);
  }
  return said;
}

// Folds the run's accepted events from the initial state, as the store did, and keeps what each one
// said, never the same text twice in a row: a refused gate's status line is also the finished run's.
export function runAnnouncements(
  events: readonly AgentEvent[],
  words: AnnounceWords,
): Announcements {
  let state = initialState();
  const texts: string[] = [];
  for (const event of events) {
    const next = reduce(state, event);
    for (const text of announcement(next, state, event, words)) {
      if (texts.at(-1) !== text) texts.push(text);
    }
    state = next;
  }
  return { runId: state.runId, texts };
}

// The loop's words by step, from the config's list.
export function loopWords(
  loop: readonly { readonly step: LoopStep; readonly name: string }[],
): Readonly<Record<LoopStep, string>> {
  const words: Record<LoopStep, string> = { plan: "", call: "", read: "", answer: "" };
  for (const entry of loop) words[entry.step] = entry.name;
  return words;
}
