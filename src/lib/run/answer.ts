import { createStore, type StoreApi } from "zustand/vanilla";
import type { AnswerCard, BlockEvent, TextDeltaEvent } from "@/lib/schema";
import { lastStep, type RunState } from "./state";

// The answer accumulator of spec 02 section 9.3: the answer channel of the current run. The run
// store hands it every `text-delta` and `block` (createRunStore's `onAnswer`), with the run state
// as it stood when the event arrived, and nothing else reaches it. It keeps the text keyed by the
// step that was open then, and the cards with their `seq`. A `text-delta` or `block` of another
// run than the one it holds clears it first, so it never needs to see a `run-start`; and every
// reader asks for a run id, so a new run reads empty until its own answer arrives (D-045). The run
// store never reads it (rule 2). No client directive: /e2e/states builds a run on the server with
// it, and the provider and hooks live in store.ts.

export type AnswerEvent = TextDeltaEvent | BlockEvent;

// The text one step wrote, in arrival order. `step` is null for text that arrived outside a step,
// which a well-formed run never sends; it is kept so the Trace tab still lists it.
export type StepText = { readonly step: number | null; readonly text: string };

export type LandedCard = { readonly seq: number; readonly card: AnswerCard };

export type AnswerState = {
  readonly runId: string | null;
  readonly texts: readonly StepText[];
  readonly cards: readonly LandedCard[];
  // Every text-delta and block of the run, in arrival order, for the Trace tab (spec 03 section 7).
  readonly events: readonly AnswerEvent[];
};

const NO_TEXT: readonly StepText[] = [];
const NO_CARDS: readonly LandedCard[] = [];
const NO_EVENTS: readonly AnswerEvent[] = [];

export function emptyAnswer(): AnswerState {
  return { runId: null, texts: NO_TEXT, cards: NO_CARDS, events: NO_EVENTS };
}

// The step open when the event arrived: the last step started and not yet finished.
function openStep(run: RunState): number | null {
  const step = lastStep(run);
  return step === null || step.finishMs !== null ? null : step.step;
}

export function accumulate(state: AnswerState, event: AnswerEvent, run: RunState): AnswerState {
  const base = state.runId === run.runId ? state : { ...emptyAnswer(), runId: run.runId };
  const events = [...base.events, event];
  if (event.type === "block") {
    return { ...base, events, cards: [...base.cards, { seq: event.seq, card: event.block }] };
  }
  const step = openStep(run);
  const texts = [...base.texts];
  const index = texts.findIndex((entry) => entry.step === step);
  if (index === -1) texts.push({ step, text: event.text });
  else texts[index] = { step, text: `${texts[index]?.text ?? ""}${event.text}` };
  return { ...base, events, texts };
}

// What a reader sees of `runId`'s answer: empty while the accumulator still holds another run's.
export function answerOf(state: AnswerState, runId: string | null): AnswerState {
  return runId !== null && state.runId === runId ? state : emptyAnswer();
}

// The think line's text (spec 02 section 7.2): what the model wrote in `step`, or nothing.
export function stepText(state: AnswerState, runId: string | null, step: number | null): string {
  if (step === null) return "";
  return answerOf(state, runId).texts.find((entry) => entry.step === step)?.text ?? "";
}

// The answer line (spec 03 section 6): the text of the run's last step that wrote text.
export function answerLine(state: AnswerState, runId: string | null): string {
  return answerOf(state, runId).texts.at(-1)?.text ?? "";
}

// The model cites the content ids it uses in brackets (`[project-checkout]`, spec 04 section 4),
// for the evaluator's grounding check. The answer line and the think line show the text without a
// marker whose every id is in `ids`, the run's own sources, with the space before it; the source
// chips already name them, and the boards show no markers (D-046). A bracket that names anything
// else, an id the run never returned included, is the model's text and stays.
const MARKER = /\s*\[([^[\]]+)\]/g;

export function withoutCitations(text: string, ids: ReadonlySet<string>): string {
  if (ids.size === 0) return text;
  return text.replace(MARKER, (marker, inner: string) =>
    inner.split(/[,;]/).every((id) => ids.has(id.trim())) ? "" : marker,
  );
}

export type AnswerStoreState = {
  readonly answer: AnswerState;
  readonly add: (event: AnswerEvent, run: RunState) => void;
};

export type AnswerStore = StoreApi<AnswerStoreState>;

export function createAnswerStore(): AnswerStore {
  return createStore<AnswerStoreState>()((set, get) => ({
    answer: emptyAnswer(),
    add: (event, run) => {
      set({ answer: accumulate(get().answer, event, run) });
    },
  }));
}
