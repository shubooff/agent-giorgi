import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import {
  AgentCardView,
  type AgentView,
  ContextCardView,
  GateView,
  ToolCardView,
} from "@/components/board/card-views";
import { TimelineView } from "@/components/board/TimelineView";
import { DraftCardView } from "@/components/drawer/draft-views";
import { RunStateView } from "@/components/shell/RunStateLabel";
import { e2e } from "@/env";
import {
  approvalResponseEvent,
  type ContactForm,
  contactRequest,
  type FormField,
  formOf,
  invalidFields,
  outcomeEvent,
  pendingApproval,
} from "@/lib/contact/approval";
import { registry } from "@/lib/content/registry";
import { fixtureFileSource } from "@/lib/replay/fixture-file";
import { startStateRun } from "@/lib/replay/fixture-states";
import { SHEET_RUNS, STATE_PRESETS } from "@/lib/replay/state-presets";
import { type AnswerState, createAnswerStore, emptyAnswer } from "@/lib/run/answer";
import { bySeq, lanes } from "@/lib/run/lanes";
import { createRunStore } from "@/lib/run/run-store";
import {
  type CardView,
  contextCard,
  draftView,
  type GateCard,
  gateCard,
  loopSteps,
  meter,
  type RunConfig,
  type RunLabel,
  runStateLabel,
  stepCounter,
  thinkLine,
  toolCard,
} from "@/lib/run/selectors";
import { type CallState, initialState, type RunState } from "@/lib/run/state";
import { drawTimeline } from "@/lib/run/timeline";
import {
  type AgentEvent,
  type CallStatus,
  type ContextCardStatus,
  ContextCardStatusSchema,
  type GateStatus,
  GateStatusSchema,
  type RunLabelStatus,
  RunLabelStatusSchema,
  type RunStatus,
  RunStatusSchema,
  type ToolCardStatus,
  ToolCardStatusSchema,
  type ToolConfig,
} from "@/lib/schema";

// Spec 03 section 9.3: every status of the gate, the loop, the context cards, the tool cards and
// the top bar's run state on one page, each in its own `data-region`, for the component sheets of
// spec 08. A status here is drawn by the same view the board's island renders (card-views.tsx), and
// its words come from the run selectors. Where a fixture reaches the status, the run state is the
// one the state route reaches, played here on the server through the route's own runner
// (`SHEET_RUNS`): the running agent card, the finished one, the errored tool and its message, and
// the run-error's message. The contact run (`contact-run`, D-057) gives the agent card's and the
// `draft_contact` card's awaiting approval, and, with the approval module's own event builders
// applied after it as the browser applies them, sending and denied, and the draft card's seven
// states (U-13). The rest (the gate's and the cards' resting states) is a small hand-built run state
// that no fixture reaches yet, read through the same selectors, so the sheet shows what the
// selectors say and nothing the board could not. The run timeline is drawn by its own view from
// `lanes()` over the same played runs: live, done, a tool error, a run-error and an MCP run. The
// answer cards and the badge's words are their own tasks' (U-7, U-4) and are added by them.
//
// Test builds only (rule 19): without NEXT_PUBLIC_E2E the route is a prerendered 404, which
// `pnpm check:routes` asserts, and nothing is read or played.

const { config } = registry;
const runConfig: RunConfig = {
  model: config.model,
  tools: config.tools,
  contextCards: config.contextCards,
};
const gateConfig = { label: config.gate.label, checks: config.gate.checks };

const IDLE = initialState();
const WEB_RUN: RunState = { ...IDLE, runId: "states", source: "web", status: "running" };
const MCP_RUN: RunState = { ...IDLE, runId: "states", source: "mcp", status: "running" };

function gateChecks(failing: string | null): NonNullable<RunState["gate"]> {
  return {
    verdict: failing === null ? "pass" : "refuse",
    checks: config.gate.checks.map((check) => ({
      name: check.name,
      pass: check.name !== failing,
      detail: check.label,
    })),
    atMs: 0,
  };
}

// The listening gate counts what is typed in the ask box; a chip's question stands in for it.
const TYPED = config.featuredQueries[0]?.prompt ?? config.ui.agent.idle;

const GATES: Readonly<Record<GateStatus, GateCard>> = {
  idle: gateCard(IDLE),
  listen: gateCard(IDLE, TYPED),
  active: gateCard(WEB_RUN),
  pass: gateCard({ ...WEB_RUN, gate: gateChecks(null) }),
  refuse: gateCard({
    ...WEB_RUN,
    status: "finished",
    gate: gateChecks(config.gate.checks.at(-1)?.name ?? null),
  }),
  quiet: gateCard(MCP_RUN),
};

// One step started and finished, with the cache usage a step reports, for the cards' lines.
const STEP: RunState["steps"][number] = {
  step: 1,
  startMs: 0,
  finishMs: null,
  finishReason: null,
  usage: null,
};
const ASSEMBLED: RunState = {
  ...WEB_RUN,
  gate: gateChecks(null),
  context: { promptChars: TYPED.length, toolCount: registry.modelTools.length, atMs: 0 },
};
const FINISHED: RunState = {
  ...ASSEMBLED,
  status: "finished",
  steps: [
    {
      ...STEP,
      finishMs: 0,
      finishReason: "stop",
      usage: { inputTokens: null, outputTokens: null, cachedInputTokens: null },
    },
  ],
  usage: { inputTokens: null, outputTokens: null, steps: 1, finishReason: "stop" },
  totalMs: 0,
};

// Each status's run: every card of the column is drawn from it by the selector, so the column shows
// the status its name says on most cards and the selector's own exceptions on the rest.
const CONTEXT_RUNS: Readonly<Record<ContextCardStatus, RunState>> = {
  idle: IDLE,
  active: { ...WEB_RUN, gate: gateChecks(null) },
  done: FINISHED,
  quiet: MCP_RUN,
};

function call(tool: ToolConfig, status: CallStatus): CallState {
  return {
    callId: "k1",
    tool: tool.name,
    step: 1,
    seq: 0,
    input: {},
    status,
    startMs: 0,
    endMs: null,
    durationMs: null,
    summary: null,
    itemCount: null,
    sourceIds: [],
    message: null,
  };
}

function withCall(run: RunState, entry: CallState): RunState {
  return { ...run, steps: [STEP], calls: { [entry.callId]: entry }, callOrder: [entry.callId] };
}

// The tools each status is shown on: a read tool, the tool that needs a human (`mcp: never`), and
// the tool that is not built yet. Read from the config, never named here (rule 15).
const readTool = runConfig.tools.find((tool) => tool.status === "built" && tool.mcp === "exposed");
const humanTool = runConfig.tools.find((tool) => tool.mcp === "never");
const laterTool = runConfig.tools.find((tool) => tool.status === "later");

// The state the route reaches for a URL of `SHEET_RUNS`, played to its pause with the instant pacer
// and the fixture read from disk, through a run store's own `apply` (rule 2), with the answer
// accumulator fed as the provider feeds it (spec 02 section 9.3), so the think line is the board's.
type Played = { readonly run: RunState; readonly answer: AnswerState };

async function stateRun(search: string): Promise<Played> {
  const answers = createAnswerStore();
  const store = createRunStore({ onAnswer: answers.getState().add });
  await startStateRun({
    search,
    presets: STATE_PRESETS,
    apply: store.getState().apply,
    setUi: () => {},
    setMeta: () => {},
    source: fixtureFileSource,
  });
  return { run: store.getState().run, answer: answers.getState().answer };
}

type Runs = { readonly [K in keyof typeof SHEET_RUNS]: RunState };
type PlayedRuns = { readonly [K in keyof typeof SHEET_RUNS]: Played };

// The tool whose call errored in the tool-error run, and that run.
function erroredTool(runs: Runs): [ToolConfig, RunState] | null {
  const failed = Object.values(runs.toolError.calls).find((entry) => entry.status === "error");
  const tool = runConfig.tools.find((entry) => entry.name === failed?.tool);
  return tool === undefined ? null : [tool, runs.toolError];
}

function toolStates(
  runs: Runs,
  contact: ContactRuns,
): readonly { tool: ToolConfig; view: CardView<ToolCardStatus> }[] {
  const errored = erroredTool(runs);
  if (
    readTool === undefined ||
    humanTool === undefined ||
    laterTool === undefined ||
    errored === null
  ) {
    return [];
  }
  const finished: RunState = { ...ASSEMBLED, status: "finished", totalMs: 0 };
  const runsByStatus: Readonly<Record<ToolCardStatus, [ToolConfig, RunState]>> = {
    idle: [readTool, IDLE],
    quiet: [readTool, ASSEMBLED],
    active: [readTool, withCall(ASSEMBLED, call(readTool, "open"))],
    done: [readTool, withCall(finished, call(readTool, "done"))],
    error: errored,
    awaiting: [humanTool, contact.pending],
    sending: [humanTool, contact.sending],
    denied: [humanTool, contact.denied],
    later: [laterTool, IDLE],
  };
  return ToolCardStatusSchema.options.map((status) => {
    const [tool, run] = runsByStatus[status];
    return { tool, view: toolCard(run, tool.name, runConfig) };
  });
}

// The agent card under each run status, every field from the selectors (spec 02 sections 7.1 and
// 7.2): the core and the caret follow `data-run` (spec 07 section 3.5), and the steps show the
// loop's three statuses between them. Awaiting approval is the played contact run's.
function agentView(run: RunState, answer: AnswerState = emptyAnswer()): AgentView {
  return {
    steps: loopSteps(run),
    round: stepCounter(run),
    think: thinkLine(run, config.ui.agent.idle, answer),
    meter: meter(run),
  };
}

function agents(played: PlayedRuns, contact: ContactRuns): Readonly<Record<RunStatus, AgentView>> {
  return {
    idle: agentView(IDLE),
    running: agentView(played.running.run, played.running.answer),
    "awaiting-approval": agentView(contact.pending),
    finished: agentView(played.finished.run, played.finished.answer),
    error: agentView(played.error.run, played.error.answer),
  };
}

function labelRuns(runs: Runs): Readonly<Record<RunLabelStatus, RunState>> {
  return { idle: IDLE, busy: WEB_RUN, done: FINISHED, error: runs.error };
}

// The contact run as the browser leaves it after each decision (spec 03 section 8.3): the played
// fixture, then the approval module's own events, applied through a run store's `apply` (rule 2).
// The send's answer is the mock's for a failure (spec 03 section 8.4). A send that succeeded has
// no server to answer it until S-5, so its summary is the one line here written for the sheet.
type ContactRuns = {
  readonly pending: RunState;
  readonly sending: RunState;
  readonly sent: RunState;
  readonly failed: RunState;
  readonly denied: RunState;
};

const SENT_SUMMARY = "Delivered to his inbox.";

function contactRuns(played: Played): ContactRuns | null {
  const pending = pendingApproval(played.run);
  if (pending === null) return null;
  const after = (...events: AgentEvent[]): RunState => {
    const store = createRunStore();
    for (const event of [...played.run.events, ...events]) store.getState().apply(event);
    return store.getState().run;
  };
  const approved = approvalResponseEvent(pending, true, 0);
  return {
    pending: played.run,
    sending: after(approved),
    sent: after(approved, outcomeEvent(pending, { sent: true, message: SENT_SUMMARY }, 0, 0)),
    failed: after(
      approved,
      outcomeEvent(pending, { sent: false, message: config.ui.contact.mock }, 0, 0),
    ),
    denied: after(approvalResponseEvent(pending, false, 0)),
  };
}

// The draft card's seven states (spec 03 section 9.3), each its run and the form as left in it.
const FILLED: ContactForm = {
  name: "Ada Reviewer",
  email: "ada@example.com",
  message: "We are hiring a principal architect.",
};
const HALF: ContactForm = { name: "Ada Reviewer", email: "ada@", message: "Hello" };

// The form as the draft left it: empty on the replay path (spec 03 section 8.2).
function emptyForm(run: RunState): ContactForm {
  const draft = run.approval?.draft;
  return draft === undefined ? { name: "", email: "", message: "" } : formOf(draft);
}

function draftStates(contact: ContactRuns): readonly {
  readonly name: string;
  readonly run: RunState;
  readonly form: ContactForm;
  readonly errors: ReadonlySet<FormField>;
}[] {
  const none: ReadonlySet<FormField> = new Set();
  return [
    { name: "empty", run: contact.pending, form: emptyForm(contact.pending) },
    { name: "invalid", run: contact.pending, form: HALF, errors: invalidFields(HALF) },
    { name: "valid", run: contact.pending, form: FILLED },
    { name: "sending", run: contact.sending, form: FILLED },
    { name: "sent", run: contact.sent, form: FILLED },
    { name: "not sent", run: contact.failed, form: FILLED },
    { name: "denied", run: contact.denied, form: FILLED },
  ].map((state) => ({ errors: none, ...state }));
}

function Sheet(props: { readonly title: string; readonly children: ReactNode }): ReactNode {
  return (
    <section className="flex flex-col gap-[12px]">
      <h2 className="type-mono-badge text-faint">{props.title}</h2>
      <div className="flex flex-wrap items-start gap-[24px]">{props.children}</div>
    </section>
  );
}

function Status(props: { readonly name: string; readonly children: ReactNode }): ReactNode {
  return (
    <div className="flex flex-col gap-[8px]" data-state={props.name}>
      <span className="type-mono-badge text-muted">{props.name}</span>
      {props.children}
    </div>
  );
}

export default async function StatesPage(): Promise<ReactNode> {
  if (!e2e) notFound();
  const played: PlayedRuns = {
    running: await stateRun(SHEET_RUNS.running),
    finished: await stateRun(SHEET_RUNS.finished),
    toolError: await stateRun(SHEET_RUNS.toolError),
    error: await stateRun(SHEET_RUNS.error),
    mcp: await stateRun(SHEET_RUNS.mcp),
    contact: await stateRun(SHEET_RUNS.contact),
  };
  const contact = contactRuns(played.contact);
  if (contact === null) throw new Error("the contact fixture must end awaiting approval");
  // Each timeline with its answer channel's ticks, as the board's island merges them (D-044).
  const timelines = {
    live: played.running,
    done: played.finished,
    "tool error": played.toolError,
    error: played.error,
    mcp: played.mcp,
  };
  const runs: Runs = {
    running: played.running.run,
    finished: played.finished.run,
    toolError: played.toolError.run,
    error: played.error.run,
    mcp: played.mcp.run,
    contact: played.contact.run,
  };
  const AGENTS = agents(played, contact);
  const LABEL_RUNS = labelRuns(runs);
  const labels: readonly RunLabel[] = RunLabelStatusSchema.options.map((status) =>
    runStateLabel(LABEL_RUNS[status]),
  );
  return (
    <main className="flex flex-col gap-[40px] p-[28px]" data-testid="states">
      <h1 className="type-mono-badge text-primary">component states</h1>

      <Sheet title="run state">
        {labels.map((label) => (
          <Status key={label.s} name={label.s}>
            <div className="top" data-region="top-bar">
              <RunStateView label={label} />
            </div>
          </Status>
        ))}
      </Sheet>

      <Sheet title="gate">
        {GateStatusSchema.options.map((status) => (
          <Status key={status} name={status}>
            <div className="w-[726px]">
              <GateView gate={gateConfig} view={GATES[status]} />
            </div>
          </Status>
        ))}
      </Sheet>

      <Sheet title="agent and loop">
        {RunStatusSchema.options.map((status) => (
          <Status key={status} name={status}>
            <div className="w-[726px]" data-run={status}>
              <AgentCardView ui={config.ui.agent} model={config.model.id} view={AGENTS[status]} />
            </div>
          </Status>
        ))}
      </Sheet>

      <Sheet title="context cards">
        {ContextCardStatusSchema.options.map((status) => (
          <Status key={status} name={status}>
            <section className="ctx w-[250px]" data-region="context" aria-label={status}>
              {runConfig.contextCards.map((card) => (
                <ContextCardView
                  key={card.id}
                  card={card}
                  view={contextCard(CONTEXT_RUNS[status], card.id, runConfig)}
                />
              ))}
            </section>
          </Status>
        ))}
      </Sheet>

      <Sheet title="tool cards">
        {toolStates(runs, contact).map(({ tool, view }) => (
          <Status key={view.s} name={view.s}>
            <section className="tools w-[272px]" data-region="tools" aria-label={view.s}>
              <ToolCardView tool={tool} mcpTag={config.ui.mcp.tag} view={view} />
            </section>
          </Status>
        ))}
      </Sheet>

      <Sheet title="draft card">
        {draftStates(contact).map((state) => {
          const view = draftView(state.run);
          return view === null ? null : (
            <Status key={state.name} name={state.name}>
              <div className="w-[420px]" data-region="draft">
                <DraftCardView
                  view={view}
                  words={config.ui.contact}
                  form={state.form}
                  errors={state.errors}
                  valid={contactRequest(state.form, view.draft.intent) !== null}
                  idPrefix={`sheet-${state.name.replace(" ", "-")}`}
                />
              </div>
            </Status>
          );
        })}
      </Sheet>

      <Sheet title="run timeline">
        {Object.entries(timelines).map(([name, run]) => (
          <Status key={name} name={name}>
            <div className="w-[726px]">
              <TimelineView
                ui={config.ui.timeline}
                view={drawTimeline(
                  lanes(bySeq(run.run.events, run.answer.events)),
                  config.ui.timeline.idle,
                )}
              />
            </div>
          </Status>
        ))}
      </Sheet>
    </main>
  );
}
