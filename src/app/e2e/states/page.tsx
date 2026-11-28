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
import type { ReactNode } from "react";
import { stageScenarios } from "@/components/stage/scenarios";
import { StageHarness } from "@/components/stage/StageHarness";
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

const TIMELINE_STEPS = [
  { kind: "agent", status: "done", label: "Agent", telemetry: "PLANNING" },
  { kind: "memory", status: "done", label: "Enterprise e-commerce", telemetry: "3 items · 14ms" },
  { kind: "tool", status: "active", label: "ADR retriever", telemetry: "CALLING…" },
  { kind: "evaluator", status: "idle", label: "Engineering standards" },
] as const;

export default async function StatesPage(): Promise<ReactNode> {
  if (!e2e) notFound();

  const scenarios = await stageScenarios();

  return (
    <main className="ag-root canvas" data-testid="states">
      <h1 className="ag-caption" style={{ padding: "var(--space-5) var(--space-5) 0" }}>
        {AGENT_URI} · component states
      </h1>

      {/* The run states of spec 03 §7.2: `?stage=adr` and `?stage=contact` play a scripted run into
          the real stores and the real stage. Without the parameter nothing is played and the stage
          stays closed, so the sheet below is unaffected. */}
      <Section title="Artifact stage · run states (?stage=adr, ?stage=contact)">
        <StageHarness config={registry.config} scenarios={scenarios} />
      </Section>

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
