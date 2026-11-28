// /e2e/states — the component sheet (spec 03 section 7.2, D-021). Every node status, block, top
// strip state and dock state on one page, each in its own `data-region`, so the N1 to N3 board
// comparisons and the sessions that build these components have one place to look at them.
//
// Without NEXT_PUBLIC_E2E=1 the body below is unreachable and the route answers 404 (rule 19). The
// route itself is still **built**: `next build` lists it, it is in the route manifests, and its
// compiled code is in `.next/server/`. What a build without the flag does not do is serve it, inline
// the flag as on, or put any of this page's text in `.next/static/`. `pnpm check:routes` asserts
// exactly those three over an unflagged build; `pnpm test:e2e` builds with the flag, so the browser
// suites never see the unflagged shape.
//
// The markup is the pinned previews' markup (design/source/design-system/components/*/preview.html)
// transcribed to JSX, with the states driven by the arrays below. **To add a state**, add an entry
// to the matching array, or a new <Section> with the preview's markup; nothing else here changes.
import { notFound } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { e2e } from "../../../env";

// The node URIs come from the config through the registry, by the same slug the `data-region`
// attributes already use: rule 15 keeps every `agent://` `memory://` `tool://` and `eval://`
// literal in agent.config.ts, and the sheet has no carve-out from it. A missing slug throws at
// module load, which is the honest failure — a sheet showing a wrong URI proves nothing.
function uriOf(slug: string): string {
  const node = registry.nodeBySlug(slug);
  if (node === undefined) throw new Error(`/e2e/states: agent.config.ts has no node "${slug}"`);
  return node.uri;
}

const AGENT_URI = uriOf("agent");
const MEMORY_URI = uriOf("memory_enterprise_ecommerce");
const ADR_RETRIEVER_URI = uriOf("tool_adr_retriever");
const CONTACT_DISPATCH_URI = uriOf("tool_contact_dispatch");
const ENGINEERING_STANDARDS_URI = uriOf("eval_engineering_standards");

// A zone's label is the URI scheme of one of its own members, never a literal, exactly as
// `layout.ts` derives it (spec 11 section 2.4). Same rule 15, same reason.
function schemeOf(uri: string): string {
  const [scheme] = uri.split("://");
  return `${scheme}://`;
}

export const metadata = { title: "Component states", robots: { index: false, follow: false } };

const HAND =
  "M3.5 6.5V3a.9.9 0 0 1 1.8 0v2.5V2a.9.9 0 0 1 1.8 0v3.5V2.8a.9.9 0 0 1 1.8 0V8a3 3 0 0 1-3 3H5.6a2.5 2.5 0 0 1-2-1L1.8 7.5a.9.9 0 0 1 1.4-1.1z";
const TRIANGLE = "M6 1.5 11 10.5H1zM6 5v2.5M6 9v.1";

function Icon({ path }: { path: string }): ReactNode {
  return (
    <svg className="ag-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }): ReactNode {
  return (
    <section>
      <h2 className="ag-caption" style={{ padding: "var(--space-5) var(--space-5) 0" }}>
        {title}
      </h2>
      <div className="ag-row">{children}</div>
    </section>
  );
}

function Cell({
  caption,
  region,
  children,
}: {
  caption: string;
  region: string;
  children: ReactNode;
}): ReactNode {
  return (
    <div className="ag-cell" data-region={region}>
      <span className="ag-caption">{caption}</span>
      {children}
    </div>
  );
}

const AGENT_PHASES = [
  { phase: "IDLE", telemetry: "MODEL: CLAUDE-HAIKU-5-5 · TOOLS 4 READY", icon: null },
  { phase: "PLANNING", telemetry: "MODEL: CLAUDE-HAIKU-5-5 · TOOLS 4 READY", icon: null },
  { phase: "ROUTING", telemetry: "2 STEPS", icon: null },
  { phase: "SYNTHESIZING", telemetry: "2 STEPS", icon: null },
  { phase: "AWAITING_APPROVAL", telemetry: "AWAITING APPROVAL", icon: HAND },
  { phase: "VERIFIED", telemetry: "1840ms · 3120/412 TOK · 2 STEPS", icon: null },
  { phase: "FAILED", telemetry: "1790ms · GROUNDING", icon: TRIANGLE },
  { phase: "ERROR", telemetry: "The model did not answer.", icon: TRIANGLE },
] as const;

function AgentNode({
  phase,
  telemetry,
  icon,
}: {
  phase: string;
  telemetry: string;
  icon: string | null;
}): ReactNode {
  const label = phase === "AWAITING_APPROVAL" ? "AWAITING APPROVAL" : phase;
  return (
    <div
      className="ag-node ag-node--agent"
      role="group"
      aria-label={AGENT_URI}
      data-kind="agent"
      data-phase={phase}
    >
      <div className="ag-node__head">
        <span className="ag-dot" data-part="status-dot" />
        <span className="ag-node__uri" data-part="uri">
          {AGENT_URI}
        </span>
      </div>
      <div className="ag-node__row">
        <span className="ag-badge" data-part="role-badge">
          Sr. Solutions Architect
        </span>
      </div>
      <span className="ag-pill" data-part="phase-pill">
        {icon === null ? null : <Icon path={icon} />}
        {label}
      </span>
      <div className="ag-node__footer" data-part="telemetry">
        {icon === null ? null : <Icon path={icon} />}
        {telemetry}
      </div>
    </div>
  );
}

/** A memory, tool or evaluator node: title, URI, and a telemetry line where the status has one. */
function LeafNode({
  kind,
  status,
  title,
  uri,
  telemetry,
  icon,
}: {
  kind: "memory" | "tool" | "evaluator";
  status: string;
  title: string;
  uri: string;
  telemetry?: string | undefined;
  icon?: string | undefined;
}): ReactNode {
  const modifier = kind === "evaluator" ? "eval" : kind;
  return (
    <div
      className={`ag-node ag-node--${modifier}`}
      role="group"
      aria-label={uri}
      data-kind={kind}
      data-status={status}
    >
      <span className="ag-node__accent" data-part="accent" />
      <div className="ag-node__head">
        <span className="ag-node__title">{title}</span>
      </div>
      <span className="ag-mono-uri" data-part="uri">
        {uri}
      </span>
      {telemetry === undefined ? null : (
        <div className="ag-node__telemetry" data-part="telemetry">
          {icon === undefined ? null : <Icon path={icon} />}
          {telemetry}
        </div>
      )}
    </div>
  );
}

const MEMORY_STATES = [
  { status: "idle" },
  { status: "active", telemetry: "READING…" },
  { status: "done", telemetry: "3 items · 14ms" },
  { status: "error", telemetry: "Cluster not found", icon: TRIANGLE },
] as const;

const TOOL_STATES = [
  { status: "idle" },
  { status: "active", telemetry: "CALLING…" },
  { status: "done", telemetry: "3 ADRs · 22ms" },
  { status: "error", telemetry: "Upstream timed out", icon: TRIANGLE },
] as const;

const EVAL_STATES = [
  { status: "idle" },
  { status: "verified", telemetry: "SCHEMA ✓ · GROUNDING ✓ · TOOL USE ✓ · COMPLETION ✓" },
  { status: "failed", telemetry: "GROUNDING ✗ · cited [adr-009]", icon: TRIANGLE },
  { status: "ungrounded", telemetry: "TOOL USE ✗ · UNGROUNDED", icon: TRIANGLE },
] as const;

/** The contact tool and the approve/deny panel below it, in the space the layout always reserves. */
function ContactNode({ open }: { open: boolean }): ReactNode {
  return (
    <div className="ag-contact">
      <LeafNode
        kind="tool"
        status={open ? "awaiting-approval" : "idle"}
        title="Contact dispatch"
        uri={CONTACT_DISPATCH_URI}
        telemetry={open ? "AWAITING APPROVAL" : undefined}
        icon={open ? HAND : undefined}
      />
      <div
        className="ag-approval"
        data-part="approval-panel"
        data-open={open ? "" : undefined}
        aria-hidden={open ? undefined : "true"}
      >
        <button type="button" className="ag-btn ag-btn--approve" tabIndex={open ? undefined : -1}>
          Approve
        </button>
        <button type="button" className="ag-btn ag-btn--deny" tabIndex={open ? undefined : -1}>
          Deny
        </button>
      </div>
    </div>
  );
}

const OUT_PATH = "M 40 140 C 220 140, 300 40, 600 40";
const BACK_PATH = "M 40 40 C 220 40, 300 150, 600 150";

const TRACE_ROWS = [
  {
    at: "+0ms",
    event: "run-start",
    payload: '{"runId":"r_01","mode":"replay","prompt":"How does he architect e-commerce?"}',
  },
  {
    at: "+412ms",
    event: "tool-call",
    payload: '{"callId":"c_1","nodeId":"adr_retriever","input":{"query":"caching"}}',
  },
  { at: "+434ms", event: "tool-result", payload: '{"callId":"c_1","itemCount":3,"durationMs":22}' },
] as const;

// ---- D-026: the world's new node kinds, and the surfaces that came with them ----------------

const CHIP_STATES = [
  { caption: "idle", lit: "idle", dimmed: false },
  { caption: "lit", lit: "lit", dimmed: false },
  { caption: "dimmed", lit: "idle", dimmed: true },
] as const;

/** One content item beside its cluster. `data-lit`, not `data-status`: a chip is not a call. */
function ItemChip({ lit, dimmed }: { lit: string; dimmed: boolean }): ReactNode {
  return (
    <button
      type="button"
      className="ag-itemchip"
      aria-label="adr://adr-001"
      data-kind="chip"
      data-lit={lit}
      data-dimmed={dimmed ? "" : undefined}
    >
      <span className="ag-node__accent" data-part="accent" />
      <span className="ag-itemchip__id">adr-001</span>
      <span className="ag-itemchip__title">Cache invalidation</span>
    </button>
  );
}

const CHECK_STATES = [
  { status: "idle", name: "Schema", mark: "·", detail: "" },
  {
    status: "pass",
    name: "Schema",
    mark: "✓",
    detail: "three blocks parsed against their schemas",
  },
  { status: "fail", name: "Grounding", mark: "✗", detail: "cited adr-009, which no tool returned" },
] as const;

/** One of the evaluator's four checks, derived from its own check list. */
function CheckNode({
  status,
  name,
  mark,
  detail,
}: {
  status: string;
  name: string;
  mark: string;
  detail: string;
}): ReactNode {
  return (
    <button
      type="button"
      className="ag-check"
      aria-label={`check://${name.toLowerCase()}`}
      data-kind="check"
      data-status={status}
    >
      <div className="ag-check__head">
        <span className="ag-check__name">{name}</span>
        <span className="ag-check__mark" data-part="mark">
          {mark}
        </span>
      </div>
      <span className="ag-check__detail" data-part="telemetry">
        {detail}
      </span>
    </button>
  );
}

/** The output, registry and protocol nodes: the world's structure, and the run's product. */
function WorldNode({
  kind,
  status,
  title,
  uri,
  telemetry,
}: {
  kind: "output" | "registry" | "protocol";
  status: string;
  title: string;
  uri: string;
  telemetry?: string | undefined;
}): ReactNode {
  return (
    <article
      className={`ag-node ag-node--${kind}`}
      role="group"
      aria-label={uri}
      data-kind={kind}
      data-status={status}
    >
      <span className="ag-node__accent" data-part="accent" />
      <div className="ag-node__head">
        <span className="ag-node__title">{title}</span>
      </div>
      <span className="ag-mono-uri" data-part="uri">
        {uri}
      </span>
      {telemetry === undefined ? null : (
        <div className="ag-node__telemetry" data-part="telemetry">
          {telemetry}
        </div>
      )}
    </article>
  );
}

const RAIL_PHASES = [
  { caption: "IDLE", statuses: ["idle", "idle", "idle"] },
  { caption: "ROUTING", statuses: ["done", "active", "idle"] },
  { caption: "VERIFIED", statuses: ["done", "done", "done"] },
] as const;

/** The agent's three-step rail, in the space the layout always reserves below the body. */
function AgentRail({ statuses }: { statuses: readonly string[] }): ReactNode {
  const steps = ["PLAN", "ROUTE", "SYNTHESIZE"];
  return (
    <div className="ag-rail" data-part="rail" aria-hidden="true">
      {steps.map((step, index) => (
        <span key={step}>
          <span className="ag-rail__step" data-status={statuses[index]}>
            {step}
          </span>
          {index < steps.length - 1 ? <span className="ag-rail__sep" /> : null}
        </span>
      ))}
    </div>
  );
}

const IO_STATES = [
  { caption: "at rest", status: "idle", in: undefined, out: undefined },
  { caption: "calling", status: "active", in: "query: caching · limit: 3", out: undefined },
  { caption: "done", status: "done", in: "query: caching · limit: 3", out: "2 ADRs · 2 · 22ms" },
] as const;

/** A tool's IN / OUT signature strip, always reserved below its body. */
function ToolIo({
  status,
  inLine,
  outLine,
}: {
  status: string;
  inLine: string | undefined;
  outLine: string | undefined;
}): ReactNode {
  return (
    <div className="ag-tool" data-status={status}>
      <LeafNode kind="tool" status={status} title="ADR retriever" uri={ADR_RETRIEVER_URI} />
      <div className="ag-io" data-part="io" aria-hidden="true">
        <span
          className="ag-io__line"
          data-io="in"
          data-filled={inLine === undefined ? undefined : ""}
        >
          <span className="ag-io__key">IN</span>
          <span className="ag-io__val">{inLine ?? "—"}</span>
        </span>
        <span
          className="ag-io__line"
          data-io="out"
          data-filled={outLine === undefined ? undefined : ""}
        >
          <span className="ag-io__key">OUT</span>
          <span className="ag-io__val">{outLine ?? "—"}</span>
        </span>
      </div>
    </div>
  );
}

// The minimap's height is its width times the world's aspect ratio, which the component takes from
// the layout so a re-laid-out world needs no token change (spec 11 section 2.2 leaves the world's
// own box to `layout.ts`). This sheet has no layout to read, so it states the ratio it draws at and
// says where the real one comes from: G-2's `layout().world`.
const WORLD_ASPECT = 0.615;

const ZONE_BRACKET =
  "M 20 46 L 20 20 L 46 20 M 214 20 L 240 20 L 240 46 M 240 104 L 240 130 L 214 130 M 46 130 L 20 130 L 20 104";

const PALETTE_ROWS = [
  { kind: "Decision", label: "Tag-based cache invalidation", hint: "adr-001", selected: true },
  { kind: "Node", label: "Cache invalidation", hint: "adr://adr-001", selected: false },
  { kind: "Camera", label: "Recenter", hint: "camera", selected: false },
] as const;

const WATERFALL_ROWS = [
  {
    label: "Enterprise e-commerce",
    kind: "memory",
    state: "done",
    left: "7.63%",
    width: "5.93%",
    detail: "read_memory · call +180ms · result +320ms · 14ms measured",
  },
  {
    label: "ADR retriever",
    kind: "tool",
    state: "done",
    left: "26.27%",
    width: "5.17%",
    detail: "search_adrs · call +620ms · result +742ms · 22ms measured",
  },
  {
    label: "GitHub inspector",
    kind: "tool",
    state: "error",
    left: "44.07%",
    width: "8.47%",
    detail: "inspect_github · call +1040ms · result +1240ms",
  },
] as const;

const TIMELINE_STEPS = [
  { kind: "agent", status: "done", label: "Agent", telemetry: "PLANNING" },
  { kind: "memory", status: "done", label: "Enterprise e-commerce", telemetry: "3 items · 14ms" },
  { kind: "tool", status: "active", label: "ADR retriever", telemetry: "CALLING…" },
  { kind: "evaluator", status: "idle", label: "Engineering standards" },
] as const;

export default function StatesPage(): ReactNode {
  if (!e2e) notFound();

  return (
    <main className="ag-root canvas" data-testid="states">
      <h1 className="ag-caption" style={{ padding: "var(--space-5) var(--space-5) 0" }}>
        {AGENT_URI} · component states
      </h1>

      <Section title="Agent node · eight phases">
        {AGENT_PHASES.map((state) => (
          <Cell key={state.phase} caption={state.phase} region="node-agent">
            <AgentNode phase={state.phase} telemetry={state.telemetry} icon={state.icon} />
          </Cell>
        ))}
      </Section>

      <Section title="Memory node">
        {MEMORY_STATES.map((state) => (
          <Cell key={state.status} caption={state.status} region="node-memory_enterprise_ecommerce">
            <LeafNode
              kind="memory"
              status={state.status}
              title="Enterprise e-commerce"
              uri={MEMORY_URI}
              telemetry={"telemetry" in state ? state.telemetry : undefined}
              icon={"icon" in state ? state.icon : undefined}
            />
          </Cell>
        ))}
      </Section>

      <Section title="Tool node">
        {TOOL_STATES.map((state) => (
          <Cell key={state.status} caption={state.status} region="node-tool_adr_retriever">
            <LeafNode
              kind="tool"
              status={state.status}
              title="ADR retriever"
              uri={ADR_RETRIEVER_URI}
              telemetry={"telemetry" in state ? state.telemetry : undefined}
              icon={"icon" in state ? state.icon : undefined}
            />
          </Cell>
        ))}
        <Cell caption="denied" region="node-tool_contact_dispatch">
          <LeafNode
            kind="tool"
            status="denied"
            title="Contact dispatch"
            uri={CONTACT_DISPATCH_URI}
            telemetry="DENIED"
          />
        </Cell>
        <Cell caption="contact · idle (panel space reserved)" region="node-tool_contact_dispatch">
          <ContactNode open={false} />
        </Cell>
        <Cell caption="contact · awaiting-approval" region="node-tool_contact_dispatch">
          <ContactNode open />
        </Cell>
      </Section>

      <Section title="Evaluator node">
        {EVAL_STATES.map((state) => (
          <Cell key={state.status} caption={state.status} region="node-eval_engineering_standards">
            <LeafNode
              kind="evaluator"
              status={state.status}
              title="Engineering standards"
              uri={ENGINEERING_STANDARDS_URI}
              telemetry={"telemetry" in state ? state.telemetry : undefined}
              icon={"icon" in state ? state.icon : undefined}
            />
          </Cell>
        ))}
      </Section>

      {/* ---- D-026: the world's new node kinds ---------------------------------------------- */}

      <Section title="Agent rail · three steps, by phase">
        {RAIL_PHASES.map((state) => (
          <Cell key={state.caption} caption={state.caption} region="node-agent">
            <div style={{ width: "var(--size-node-agent-w)" }}>
              <AgentRail statuses={state.statuses} />
            </div>
          </Cell>
        ))}
      </Section>

      <Section title="Item chip · lit only by a result's sourceIds">
        {CHIP_STATES.map((state) => (
          <Cell key={state.caption} caption={state.caption} region="node-chip_adr_001">
            <ItemChip lit={state.lit} dimmed={state.dimmed} />
          </Cell>
        ))}
      </Section>

      <Section title="Tool IN / OUT strip">
        {IO_STATES.map((state) => (
          <Cell key={state.caption} caption={state.caption} region="node-tool_adr_retriever">
            <ToolIo status={state.status} inLine={state.in} outLine={state.out} />
          </Cell>
        ))}
      </Section>

      <Section title="Check node · one of the evaluator's four">
        {CHECK_STATES.map((state) => (
          <Cell
            key={state.status}
            caption={state.status}
            region={`node-check_${state.name.toLowerCase()}`}
          >
            <CheckNode
              status={state.status}
              name={state.name}
              mark={state.mark}
              detail={state.detail}
            />
          </Cell>
        ))}
      </Section>

      <Section title="Output, registry and protocol nodes">
        <Cell caption="output · idle" region="node-output_answer">
          <WorldNode kind="output" status="idle" title="Answer" uri="artifact://answer" />
        </Cell>
        <Cell caption="output · active" region="node-output_answer">
          <WorldNode
            kind="output"
            status="active"
            title="Answer"
            uri="artifact://answer"
            telemetry="2 blocks"
          />
        </Cell>
        <Cell caption="output · done" region="node-output_answer">
          <WorldNode
            kind="output"
            status="done"
            title="Answer"
            uri="artifact://answer"
            telemetry="3 blocks"
          />
        </Cell>
        <Cell caption="registry" region="node-registry_content">
          <WorldNode
            kind="registry"
            status="idle"
            title="Content registry"
            uri="registry://content"
          />
        </Cell>
        <Cell caption="protocol" region="node-proto_llms">
          <WorldNode kind="protocol" status="idle" title="llms.txt" uri="/llms.txt" />
        </Cell>
      </Section>

      <Section title="Zone bracket and label">
        <div data-region="zone" style={{ position: "relative", width: "260px", height: "150px" }}>
          <svg
            width="260"
            height="150"
            style={{ position: "absolute", inset: 0 }}
            aria-hidden="true"
          >
            <path className="ag-zone" d={ZONE_BRACKET} />
          </svg>
          <span
            className="ag-zone-label"
            style={{ position: "absolute", left: "20px", top: "2px" }}
          >
            {schemeOf(ADR_RETRIEVER_URI)}
          </span>
        </div>
      </Section>

      <Section title="Minimap">
        <div data-region="minimap">
          <div
            className="ag-minimap"
            aria-hidden="true"
            style={{ "--world-aspect": WORLD_ASPECT } as CSSProperties}
          >
            <div
              className="ag-minimap__node"
              data-kind="agent"
              data-lit="agent"
              style={{ left: "98px", top: "60px", width: "22px", height: "14px" }}
            />
            <div
              className="ag-minimap__node"
              data-kind="memory"
              data-lit="memory"
              style={{ left: "58px", top: "49px", width: "17px", height: "7px" }}
            />
            <div
              className="ag-minimap__node"
              data-kind="tool"
              style={{ left: "123px", top: "56px", width: "16px", height: "8px" }}
            />
            <div
              className="ag-minimap__node"
              data-kind="check"
              data-lit="eval"
              style={{ left: "88px", top: "96px", width: "12px", height: "4px" }}
            />
            <div
              className="ag-minimap__node"
              data-kind="output"
              style={{ left: "158px", top: "62px", width: "18px", height: "6px" }}
            />
            <div
              className="ag-minimap__view"
              style={{ width: "62px", height: "38px", transform: "translate(22px,32px)" }}
            />
          </div>
        </div>
        <div data-region="viewcontrol">
          <div className="ag-viewcontrol">
            <span className="ag-viewcontrol__label">View</span>
            <button type="button">Recenter</button>
          </div>
        </div>
      </Section>

      <Section title="Command palette">
        <div data-region="palette" style={{ width: "640px", maxWidth: "100%" }}>
          <div className="ag-palette__box">
            <input
              className="ag-palette__input"
              type="text"
              defaultValue="cache"
              aria-label="Search"
            />
            <div className="ag-palette__list" role="listbox" aria-label="Results">
              {PALETTE_ROWS.map((row) => (
                <div
                  className="ag-palette__item"
                  key={row.label}
                  role="option"
                  aria-selected={row.selected}
                >
                  <span className="ag-palette__kind">{row.kind}</span>
                  <span className="ag-palette__label">{row.label}</span>
                  <span className="ag-palette__hint">{row.hint}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Section>

      {/* ---- D-026: the three new blocks ---------------------------------------------------- */}

      <Section title="Sequence diagram, code comparison and the run waterfall">
        <div className="ag-card" data-region="block-sequence" style={{ width: "472px" }}>
          <span className="ag-tag">Sample</span>
          <h3 className="ag-title">Tag invalidation, end to end</h3>
          <div style={{ overflowX: "auto" }}>
            <svg
              className="ag-seq"
              viewBox="0 0 236 120"
              role="img"
              aria-label="Tag invalidation, end to end"
            >
              <text className="ag-seq__lanehead" x="59" y="12" textAnchor="middle">
                Storefront
              </text>
              <line className="ag-seq__lane" x1="59" y1="20" x2="59" y2="112" />
              <text className="ag-seq__lanehead" x="177" y="12" textAnchor="middle">
                Cache
              </text>
              <line className="ag-seq__lane" x1="177" y1="20" x2="177" y2="112" />
              <line className="ag-seq__arrow" x1="59" y1="50" x2="172" y2="50" />
              <path className="ag-seq__head" d="M 177 50 l -6 -3.5 l 0 7 z" />
              <text x="118" y="43" textAnchor="middle">
                GET /p/:id
              </text>
              <line className="ag-seq__arrow" x1="177" y1="92" x2="64" y2="92" />
              <path className="ag-seq__head" d="M 59 92 l 6 -3.5 l 0 7 z" />
              <text x="118" y="85" textAnchor="middle">
                hit on every later read
              </text>
            </svg>
          </div>
        </div>

        <div className="ag-card" data-region="block-code" style={{ width: "472px" }}>
          <span className="ag-tag">Sample</span>
          <h3 className="ag-title">Catalogue read</h3>
          <div className="ag-codecols">
            <div className="ag-codecol">
              <span className="ag-mono-badge ag-muted">Naive</span>
              <pre className="ag-code">export const revalidate = 300</pre>
            </div>
            <div className="ag-codecol">
              <span className="ag-mono-badge ag-muted">Enterprise</span>
              <pre className="ag-code">await revalidateTag(`product:${"${id}"}`)</pre>
            </div>
          </div>
        </div>

        <div className="ag-card" data-region="block-waterfall" style={{ width: "472px" }}>
          <h3 className="ag-title">Run waterfall</h3>
          <span className="ag-mono-telemetry">
            One bar per tool call, placed and sized by the events&apos; own offsets.
          </span>
          <div className="ag-wf">
            {WATERFALL_ROWS.map((row) => (
              <div key={row.label}>
                <div className="ag-wf__row">
                  <span className="ag-mono-telemetry">{row.label}</span>
                  <div className="ag-wf__track">
                    <div
                      className="ag-wf__bar"
                      data-kind={row.kind}
                      data-state={row.state}
                      style={{ left: row.left, width: row.width }}
                    />
                  </div>
                </div>
                <div className="ag-wf__row">
                  <span />
                  <span className="ag-mono-telemetry">{row.detail}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="ag-wf__axis">
            <span>0ms</span>
            <span>2360ms</span>
          </div>
        </div>
      </Section>

      {/* Edges and the packet. The packet's own choreography is G-6's; this sheet draws the
          resting edge, the active edge and one packet per kind at a fixed offset. */}
      <Section title="Edges and the signal packet">
        <div data-region="edges" style={{ position: "relative", width: "640px", height: "180px" }}>
          <svg
            width="640"
            height="180"
            style={{ position: "absolute", inset: 0 }}
            aria-hidden="true"
          >
            <path className="ag-edge" data-kind="tool" data-active="" d={OUT_PATH} />
            <path className="ag-edge" data-kind="memory" d={BACK_PATH} />
          </svg>
          <span
            className="ag-packet"
            data-kind="tool"
            style={{ offsetPath: `path('${OUT_PATH}')`, offsetDistance: "45%", opacity: 1 }}
          />
          <span
            className="ag-packet"
            data-kind="agent"
            style={{ offsetPath: `path('${BACK_PATH}')`, offsetDistance: "55%", opacity: 1 }}
          />
        </div>
      </Section>

      <Section title="Top strip">
        <div data-region="strip" style={{ width: "100%" }}>
          <header className="ag-strip">
            <div className="ag-strip__left">
              <span className="ag-strip__uri">{AGENT_URI}</span>
              <span className="ag-dot" style={{ background: "var(--color-signal-eval)" }} />
              <span className="ag-badge">Online · FRA1</span>
              <span className="ag-tag">Replay · recorded 2026-11-29</span>
            </div>
            <div className="ag-tabs" role="tablist" aria-label="View">
              <button type="button" className="ag-tab" role="tab" aria-selected="true">
                Human UI
              </button>
              <button type="button" className="ag-tab" role="tab" aria-selected="false">
                Agent trace
              </button>
              <button type="button" className="ag-tab" role="tab" aria-selected="false">
                MCP
              </button>
            </div>
            <div className="ag-strip__right">
              <a href="#">GitHub</a>
              <a href="#">LinkedIn</a>
              <a href="#">Resume</a>
              <span className="ag-kbd">⌘K</span>
            </div>
          </header>
        </div>
      </Section>

      <Section title="Command dock">
        <div data-region="dock" className="ag-dock">
          <div className="ag-input" aria-disabled="true" role="textbox" tabIndex={0}>
            <span>Ask about Giorgi&apos;s work</span>
            <span className="ag-input__note">Live prompts are off. Pick a recorded run.</span>
          </div>
          <div className="ag-chips">
            <button type="button" className="ag-chip">
              How does he architect enterprise e-commerce?
            </button>
            <button type="button" className="ag-chip">
              Agent harness and guardrails
            </button>
            <button type="button" className="ag-chip">
              Inspect the stack
            </button>
            <button type="button" className="ag-chip">
              Contact Giorgi
            </button>
          </div>
        </div>
        <div data-region="dock" className="ag-dock">
          <div className="ag-input" data-focus="" aria-disabled="true">
            <span>Ask about Giorgi&apos;s work</span>
            <span className="ag-input__note">focused by ⌘K</span>
          </div>
          <div className="ag-chips">
            <button type="button" className="ag-chip">
              rest
            </button>
            <button type="button" className="ag-chip" data-hover="">
              hover
            </button>
            <button type="button" className="ag-chip" data-pressed="">
              pressed
            </button>
            <button type="button" className="ag-chip" disabled>
              disabled
            </button>
          </div>
        </div>
      </Section>

      <Section title="Run log and mobile timeline">
        <div data-region="trace" style={{ width: "640px", maxWidth: "100%" }}>
          {TRACE_ROWS.map((row) => (
            <div className="ag-trace" key={row.event}>
              <span className="ag-mono-telemetry">{row.at}</span>
              <span className="ag-trace__event">{row.event}</span>
              <pre className="ag-code">{row.payload}</pre>
            </div>
          ))}
        </div>
        <ol className="ag-timeline" data-region="timeline" style={{ width: "300px" }}>
          {TIMELINE_STEPS.map((step) => (
            <li
              className="ag-step"
              key={step.label}
              data-kind={step.kind}
              data-status={step.status}
            >
              {step.status === "idle" ? null : <span className="ag-step__fill" />}
              <span className="ag-step__dot" />
              <div className="ag-label">{step.label}</div>
              {"telemetry" in step ? (
                <div className="ag-mono-telemetry" data-part="telemetry">
                  {step.telemetry}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Blocks">
        <div className="ag-card" data-region="block-adr" style={{ width: "472px" }}>
          <span className="ag-tag">Sample</span>
          <span className="ag-cite">adr-001</span>
          <h3 className="ag-title">Tag-based cache invalidation</h3>
          <p className="ag-body ag-muted">
            Cache catalogue reads by entity tag and let the backend invalidate them. Never cache
            anything that depends on the customer.
          </p>
          <div
            className="ag-tabs"
            role="tablist"
            aria-label="Approach"
            style={{ alignSelf: "flex-start" }}
          >
            <button type="button" className="ag-tab" role="tab" aria-selected="false">
              Naive
            </button>
            <button type="button" className="ag-tab" role="tab" aria-selected="true">
              Enterprise
            </button>
          </div>
          <p className="ag-body">
            Every cached read carries the tags of the entities it rendered. A product save emits its
            tags, and a signed webhook revalidates exactly those pages.
          </p>
        </div>

        <div className="ag-card" data-region="block-stack" style={{ width: "472px" }}>
          <span className="ag-tag">Sample</span>
          <h3 className="ag-title">Stack</h3>
          <table className="ag-table">
            <thead>
              <tr>
                <th>Layer</th>
                <th>Choice</th>
                <th>Why</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Rendering</td>
                <td>Next.js App Router</td>
                <td>Static shells with streamed dynamic parts.</td>
              </tr>
              <tr>
                <td>Agent</td>
                <td>AI SDK + Claude</td>
                <td>Typed tools and a stream the interface can read.</td>
              </tr>
              <tr>
                <td>Validation</td>
                <td>Zod</td>
                <td>One schema for config, tools and events.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="ag-card" data-region="block-contact" style={{ width: "472px" }}>
          <h3 className="ag-title">Contact Giorgi</h3>
          <div className="ag-field">
            <label htmlFor="states-name">Name</label>
            <input id="states-name" defaultValue="Ada Reviewer" />
          </div>
          <div className="ag-field">
            <label htmlFor="states-email">Email</label>
            <input id="states-email" defaultValue="ada@example.com" />
          </div>
          <div className="ag-field">
            <label htmlFor="states-message">Message</label>
            <textarea
              id="states-message"
              rows={3}
              defaultValue="We are hiring a principal architect for our commerce platform."
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <button type="button" className="ag-btn ag-btn--primary">
              Send
            </button>
            <span className="ag-mono-telemetry">
              Nothing is sent until you approve it on the graph.
            </span>
          </div>
        </div>

        <div className="ag-card" data-region="block-contact" style={{ width: "472px" }}>
          <h3 className="ag-title">Contact Giorgi</h3>
          <div className="ag-status-line ag-status-line--error" id="states-error">
            <Icon path={TRIANGLE} />
            Could not send. Try again in a minute.
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <button
              type="button"
              className="ag-btn ag-btn--primary"
              aria-describedby="states-error"
            >
              Send
            </button>
          </div>
          <div className="ag-status-line ag-status-line--ok">Sent. Giorgi replies by email.</div>
          <div className="ag-status-line ag-muted">
            <Icon path={HAND} />
            Awaiting your approval…
          </div>
        </div>
      </Section>
    </main>
  );
}
