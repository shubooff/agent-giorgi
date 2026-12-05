import type { CSSProperties, ReactNode } from "react";
import { ErrorIcon } from "@/components/shell/ErrorIcon";
import { Mark } from "@/components/shell/Mark";
import { TypedText } from "./TypedText";
import type { CardView, GateCard } from "@/lib/run/selectors";
import type {
  AgentConfig,
  ContextCard,
  ContextCardStatus,
  LoopStep,
  LoopStepStatus,
  ToolCardStatus,
  ToolConfig,
} from "@/lib/schema";

// The markup of the gate, the agent card, a context card and a tool card for one view. No hooks and
// no directive: the islands of spec 02 section 4.2 (GateState, LoopState, ContextCardState,
// ToolCardState) render these from the run store, and `/e2e/states` (spec 03 section 9.3) renders
// them from the selectors' views directly, so a status looks the same in both places. Every
// attribute is written here, on the element React renders; nothing reaches into the document. The
// look of each status is CSS (board.css), keyed on `data-s`, `data-pass` and the board's
// `data-run`.

// The gate's label and checks only: its injection phrases and topic keywords stay on the server.
export type GateConfig = Pick<AgentConfig["gate"], "label" | "checks">;

type CheckRowStyle = CSSProperties & {
  readonly "--check-count": number;
  readonly "--check-chars": number;
};

// The check row's two counts, from the config, for board.css to work out how wide the row is at
// the board's gaps: the labels are set in a monospaced face, so their width is their characters in
// `ch`, whatever the platform rounds a glyph to. Where the row is narrower than that, its gaps
// narrow by the difference instead of the chips being squeezed or clipped (#213, D-072).
export function checkRowStyle(checks: GateConfig["checks"]): CheckRowStyle {
  return {
    "--check-count": checks.length,
    "--check-chars": checks.reduce((sum, check) => sum + [...check.label].length, 0),
  };
}

export function GateView(props: { readonly gate: GateConfig; readonly view: GateCard }): ReactNode {
  const { gate, view } = props;
  const pass = (name: string): "true" | "false" | undefined => {
    const check = view.checks.find((entry) => entry.name === name);
    return check === undefined ? undefined : check.pass ? "true" : "false";
  };
  return (
    <div
      className="node gate"
      data-region="gate"
      role="group"
      aria-label={gate.label}
      data-s={view.s}
    >
      <span className="gate__post" aria-hidden="true" />
      <b className="type-mono-badge">{gate.label}</b>
      <ol className="gate__checks" style={checkRowStyle(gate.checks)}>
        {gate.checks.map((check) => (
          <li key={check.name} data-check={check.name} data-pass={pass(check.name)}>
            {check.label}
          </li>
        ))}
      </ol>
      <span className="gate__v type-mono-badge" data-part="gate-verdict">
        {view.s === "refuse" ? <ErrorIcon /> : null}
        {view.verdict}
      </span>
      <span className="gate__post" aria-hidden="true" />
    </div>
  );
}

export type AgentView = {
  readonly steps: Readonly<Record<LoopStep, LoopStepStatus>>;
  readonly round: string;
  readonly think: string;
  // How much of the think line is typed so far (D-053 item 4); the whole line when absent.
  readonly thinkShown?: string;
  readonly meter: string;
};

export function AgentCardView(props: {
  readonly ui: AgentConfig["ui"]["agent"];
  readonly model: string;
  readonly view: AgentView;
}): ReactNode {
  const { ui, view } = props;
  return (
    <section className="node agent" data-region="agent" aria-label={ui.label}>
      <div className="agent__h">
        <Mark className="core" />
        <b className="type-title">{ui.name}</b>
        <span className="agent__model type-mono-badge">{props.model}</span>
        <span className="round type-mono-badge" data-part="round">
          {view.round}
        </span>
      </div>
      <div className="loop">
        {ui.loop.map((step) => (
          <div
            className="step"
            key={step.step}
            data-step={step.step}
            data-s={view.steps[step.step]}
          >
            <b className="type-mono-badge">{step.name}</b>
            <span className="type-caption">{step.caption}</span>
          </div>
        ))}
      </div>
      <div className="agent__f">
        <span className="think type-think" data-part="think">
          <TypedText text={view.think} shown={view.thinkShown ?? view.think} />
        </span>
        <span className="type-mono-badge" data-part="meter">
          {view.meter}
        </span>
      </div>
    </section>
  );
}

export function ContextCardView(props: {
  readonly card: ContextCard;
  readonly view: CardView<ContextCardStatus>;
}): ReactNode {
  const { card, view } = props;
  return (
    <div className="node cx" data-context={card.id} data-s={view.s}>
      <b className="type-label">{card.title}</b>
      <span className="type-mono-telemetry" data-part="card-line">
        {view.line}
      </span>
    </div>
  );
}

// A tool's line, where its status has one (spec 02 section 7.4: the error's message, "sending",
// "denied"), takes the caption's place; the caption stays in the button's accessible name.
export function ToolCardView(props: {
  readonly tool: ToolConfig;
  readonly mcpTag: string;
  readonly view: CardView<ToolCardStatus>;
  // What activating the card does (spec 03 section 4): the island passes its query's play; a
  // `later` card, a card with no query and the state sheet's static card pass nothing.
  readonly onPlay?: (() => void) | undefined;
}): ReactNode {
  const { tool, view } = props;
  const later = tool.status === "later";
  const kind = later ? " tool--later" : tool.mcp === "never" ? " tool--hitl" : "";
  return (
    <button
      className={`node tool${kind}`}
      type="button"
      data-tool={tool.name}
      data-s={view.s}
      data-note={view.line === null ? undefined : ""}
      aria-disabled={later ? true : undefined}
      onClick={later ? undefined : props.onPlay}
    >
      <span className="tool__h">
        <code className="type-mono-tool">{tool.name}</code>
        {tool.mcp === "exposed" ? (
          <span className="mcp-tag type-mono-tag-mcp">{props.mcpTag}</span>
        ) : null}
        <i />
      </span>
      <b className="type-label-tool">{tool.title}</b>
      <span className="tool__line type-caption">{tool.caption}</span>
      {view.line === null ? null : (
        <span className="tool__note type-caption">
          {view.s === "error" ? <ErrorIcon /> : null}
          {view.line}
        </span>
      )}
      <span className="sk" aria-hidden="true">
        <i />
        <i />
      </span>
    </button>
  );
}
