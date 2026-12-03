import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import {
  AgentCardView,
  type AgentView,
  ContextCardView,
  GateView,
  ToolCardView,
} from "@/components/board/card-views";
import { RunStateView } from "@/components/shell/RunStateLabel";
import { e2e } from "@/env";
import { registry } from "@/lib/content/registry";
import {
  type CardView,
  contextCard,
  type GateCard,
  gateCard,
  meter,
  type RunConfig,
  type RunLabel,
  runStateLabel,
  stepCounter,
  toolCard,
} from "@/lib/run/selectors";
import { type CallState, initialState, type RunState } from "@/lib/run/state";
import {
  type CallStatus,
  type ContextCardStatus,
  ContextCardStatusSchema,
  type GateStatus,
  GateStatusSchema,
  type LoopStep,
  type LoopStepStatus,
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
// its words come from the run selectors applied to a small hand-built run state, so the sheet shows
// what the selectors say and nothing the board could not. The timeline, the answer cards, the draft
// card and the badge's words are their own tasks' (U-6, U-7, U-13, U-4) and are added by them.
//
// Test builds only (rule 19): without NEXT_PUBLIC_E2E the route is a prerendered 404, which
// `pnpm check:routes` asserts.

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

function call(tool: ToolConfig, status: CallStatus, message: string | null = null): CallState {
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
    message,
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

function toolStates(): readonly { tool: ToolConfig; view: CardView<ToolCardStatus> }[] {
  if (readTool === undefined || humanTool === undefined || laterTool === undefined) return [];
  const finished: RunState = { ...ASSEMBLED, status: "finished", totalMs: 0 };
  const runs: Readonly<Record<ToolCardStatus, [ToolConfig, RunState]>> = {
    idle: [readTool, IDLE],
    quiet: [readTool, ASSEMBLED],
    active: [readTool, withCall(ASSEMBLED, call(readTool, "open"))],
    done: [readTool, withCall(finished, call(readTool, "done"))],
    error: [readTool, withCall(finished, call(readTool, "error", "the index could not be read"))],
    awaiting: [
      humanTool,
      withCall({ ...finished, status: "awaiting-approval" }, call(humanTool, "awaiting-approval")),
    ],
    sending: [humanTool, withCall(finished, call(humanTool, "sending"))],
    denied: [humanTool, withCall(finished, call(humanTool, "denied"))],
    later: [laterTool, IDLE],
  };
  return ToolCardStatusSchema.options.map((status) => {
    const [tool, run] = runs[status];
    return { tool, view: toolCard(run, tool.name, runConfig) };
  });
}

// The agent card under each run status: the core and the caret follow `data-run` (spec 07
// section 3.5), and the steps show the loop's three statuses between them.
const ALL: (status: LoopStepStatus) => Record<LoopStep, LoopStepStatus> = (status) => ({
  plan: status,
  call: status,
  read: status,
  answer: status,
});
const AGENTS: Readonly<Record<RunStatus, AgentView>> = {
  idle: { steps: ALL("idle"), round: stepCounter(IDLE), think: config.ui.agent.idle, meter: "" },
  running: {
    steps: { plan: "done", call: "active", read: "idle", answer: "idle" },
    round: stepCounter({ ...ASSEMBLED, steps: [STEP] }),
    think: TYPED,
    meter: "",
  },
  "awaiting-approval": {
    steps: ALL("done"),
    round: stepCounter(FINISHED),
    think: "",
    meter: meter(FINISHED),
  },
  finished: { steps: ALL("done"), round: stepCounter(FINISHED), think: "", meter: meter(FINISHED) },
  error: {
    steps: { plan: "done", call: "done", read: "idle", answer: "idle" },
    round: stepCounter({ ...ASSEMBLED, steps: [STEP], status: "error" }),
    think: "",
    meter: "",
  },
};

const LABEL_RUNS: Readonly<Record<RunLabelStatus, RunState>> = {
  idle: IDLE,
  busy: WEB_RUN,
  done: FINISHED,
  error: { ...WEB_RUN, status: "error", errorMessage: "the index could not be read" },
};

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

export default function StatesPage(): ReactNode {
  if (!e2e) notFound();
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
        {toolStates().map(({ tool, view }) => (
          <Status key={view.s} name={view.s}>
            <section className="tools w-[272px]" data-region="tools" aria-label={view.s}>
              <ToolCardView tool={tool} mcpTag={config.ui.mcp.tag} view={view} />
            </section>
          </Status>
        ))}
      </Sheet>
    </main>
  );
}
