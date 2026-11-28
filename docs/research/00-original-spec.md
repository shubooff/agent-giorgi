# PROJECT SPECIFICATION: `agent://giorgi-shubitidze`
> **An Open-Source, Dual-Protocol, Agent-Native Engineering Portfolio**

---

## 1. Executive Vision & Identity

This project is not a traditional scrolling portfolio with a chatbot bolted onto it. It is a **live, observable AI Agent Runtime** (`agent://giorgi-shubitidze`) where the developer's career, enterprise e-commerce experience, Solutions Architecture Decision Records (ADRs), and AI harness workflows are modeled as an interactive, executable node graph.

### Target Audience & Quality Bar
Designed to impress **Staff and Principal Engineers** at companies like Meta, Google, and Microsoft, while remaining forkable as an **open-source template** (configured via a single Zod-validated `agent.config.ts`).

### Core Differentiators
1. **Me-as-an-Agent Runtime:** The visitor interacts with `agent://giorgi-shubitidze` connected to real Memory clusters, Executable Tools, and an Engineering Guardrails Evaluator.
2. **Real Event-Driven Choreography:** Graph animations are driven directly by real AI SDK `tool-call` and `tool-result` stream events—not fake timers.
3. **Dual-Protocol Native:**
   - **Humans** get a 60fps interactive React Flow telemetry canvas + Generative UI Artifact Stage.
   - **Machines / IDEs** get a live **Remote MCP Server** (`/api/mcp`) connectable from Claude Code or Cursor, plus `/llms.txt` and `Accept: text/markdown` content negotiation.
4. **Human-in-the-Loop (HITL) Safety:** Write-actions (`tool://contact-dispatch`) pause execution and require explicit on-canvas `[ APPROVE ]` / `[ DENY ]` confirmation.

---

## 2. Deep Architectural Review & Hardening Decisions

Before implementation, the following **7 production pitfalls** were identified and resolved into mandatory architectural constraints:

| # | Pitfall | Mandatory Engineering Solution |
|---|---|---|
| **1** | **React Flow Re-render Storms** during token streaming (60–100 chunks/sec tanking FPS). | **Decouple streams:** High-frequency text/JSON streaming stays isolated in the Artifact Stage. The Zustand graph store *only* receives low-frequency state transitions (`IDLE`, `ROUTING`, `ACTIVE`, `VERIFIED`). Custom nodes must be `React.memo`-wrapped and subscribe via atomic selectors (`useNodeStatus(id)`). |
| **2** | **Mobile UX Failure** (`100dvh` pan/zoom canvas is unusable on phones). | **Responsive Dual-Layout:** Desktop (`>= 768px`) renders the full-bleed radial React Flow canvas + right-hand drawer. Mobile (`< 768px`) renders a sleek vertical **Live Execution Timeline** (stacked node cards with animated vertical connectors) + a bottom-sheet Artifact Stage. |
| **3** | **API Abuse & Cost Drain** on public `/api/agent` endpoint. | **Zero-Cost Default + Edge Guardrails:** All 4–5 Featured Query Chips run on **deterministic cached replay traces** ($0 cost, 0ms latency) through the exact same Zustand state machine. Live custom prompts are protected by IP rate-limiting, strict `maxSteps: 4`, `maxOutputTokens: 1200`, and 300-char input caps. |
| **4** | **Poor LCP / SEO** from a client-only React Flow canvas. | **RSC Shell + Static Skeleton:** `page.tsx` is a Server Component rendering the Top Telemetry Strip, Command Dock, semantic JSON-LD metadata, and a lightweight static SVG topology skeleton while React Flow hydrates asynchronously (`LCP < 1.2s`). |
| **5** | **Broken Static Caching** from naive middleware interception. | **Clean Content Negotiation:** Serve `/llms.txt` statically and rewrite `Accept: text/markdown` requests on `/` to a dedicated `/api/markdown` Route Handler so standard browser traffic stays fully cacheable on Vercel Edge. |
| **6** | **Accessibility Neglect** (motion sickness, keyboard traps). | **Strict A11y:** Respect `prefers-reduced-motion` (disable comet pulses and spring physics). Support `Cmd+K` to focus the Command Dock, `Esc` to close the Artifact Stage, and full keyboard tabbing across featured queries and HITL buttons. |
| **7** | **Dead Write-Tools** (contact tool that doesn't actually send). | **Real Dispatch:** `tool://contact-dispatch` validates payload via Zod and dispatches via Resend (or configurable webhook) with honeypot protection—falling back to a clean mock confirmation if no API key is configured in local dev. |

---

## 3. Tech Stack & Quality Standards

- **Framework:** Next.js 16 (App Router, React 19, Turbopack, `reactCompiler: true`)
- **Language:** TypeScript (strict mode, zero `any`, explicit return types on public functions)
- **Styling & Motion:** Tailwind CSS 4 + `motion` (Framer Motion)
- **Interactive Graph:** `@xyflow/react` (React Flow)
- **AI & Agent Layer:** Vercel AI SDK (`streamText`, typed tools, `toolApproval`) + Anthropic Claude
- **MCP Server:** `mcp-handler` (Streamable HTTP on Vercel Fluid Compute)
- **State & Validation:** Zustand (atomic selectors) + Zod (single schema for config, tools, and MCP)
- **Deployment:** Vercel (Edge/Fluid Compute)

---

## 4. Visual Design System ("Architectural Telemetry")

**Aesthetic Direction:** Teenage Engineering tactile hardware meets Linear's precision and a flight-deck observability console. Matte graphite surfaces, `1px` hairline borders, monospace telemetry, and color reserved strictly for **live signal states** (no generic purple AI gradients).

### Semantic Color Tokens
```css
:root {
  --bg-canvas: #090A0C;      /* Deep matte obsidian */
  --bg-surface: #111317;     /* Node bodies, Command Dock, Artifact Drawer */
  --bg-elevated: #181B21;    /* Hover states, active tabs, code blocks */
  --border-subtle: #232730;  /* Default 1px borders & dividers */
  --border-active: #3B4252;  /* Focused/hovered borders */
  --text-primary: #F3F4F6;   /* Headings, node titles */
  --text-muted: #8B949E;     /* Metadata, latency ms, URIs */

  /* Live Signal States Only */
  --signal-agent: #F59E0B;   /* Warm Amber: Core Agent reasoning/routing */
  --signal-memory: #38BDF8;  /* Ice Cyan: Memory reads */
  --signal-tool: #A78BFA;    /* Muted Violet: Tool execution */
  --signal-eval: #10B981;    /* Signal Emerald: Guardrail verified */
  --signal-hitl: #F43F5E;    /* Alert Coral: Human-in-the-loop approval */
}
```

### Typography
- **UI & Headings:** `Geist Sans` (`tracking-tight` / `-0.02em` on headings)
- **Telemetry & URIs:** `Geist Mono` (node URIs, latency ms, state badges, JSON traces)

### Viewport Layout (`100dvh`)
1. **Top Telemetry Strip (`48px`):** Left: `agent://giorgi-shubitidze` + `ONLINE · EDGE` pulse. Center: Protocol switcher (`HUMAN UI` | `AGENT TRACE` | `MCP`). Right: GitHub, LinkedIn, `Cmd+K`.
2. **Full-Bleed Canvas:** `24px` dot-grid with subtle quadrant crosshairs.
3. **Bottom Command Dock:** Floating centered glassmorphic bar (`max-w-2xl`) with prompt input + 4–5 clickable Featured Query Chips.
4. **Right-Hand Artifact Stage (`480px–560px`):** Spring-animated slide-over drawer (`stiffness: 320, damping: 28, mass: 0.8`) rendering structured Generative UI blocks while keeping the active graph visible on the left.

### Custom Node Blueprints
All nodes share: `bg-[#111317]`, `border border-[#232730]`, `rounded-[12px]`, inner top highlight `shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]`.

1. **Core Agent (`agent://giorgi-shubitidze`) — `280x140px`:**
   - Status pulse + URI + `SR. SOLUTIONS ARCHITECT` badge.
   - Morphing state pill (`IDLE` → `PLANNING` → `ROUTING` → `SYNTHESIZING` → `VERIFIED`).
   - Footer telemetry: `MODEL: CLAUDE` | `LATENCY: --ms` | `TOOLS: 4 READY`.
2. **Memory Nodes (`memory://...`) — `220x84px`:**
   - `3px` left vertical accent bar (`--signal-memory`), lights up when queried.
   - Displays live retrieval micro-telemetry (e.g., `3 ADRs retrieved · 14ms`).
3. **Tool Nodes (`tool://...`) — `210x76px`:**
   - Utilitarian chip with `--signal-tool` accent.
   - **`tool://contact-dispatch` Special State:** Pulses `--signal-hitl` (`#F43F5E`) and expands inline with `[ APPROVE ]` and `[ DENY ]` buttons directly on the node.
4. **Evaluator Node (`eval://engineering-standards`) — `240x72px`:**
   - Positioned between Core Agent and the right-hand Artifact Stage. Flashes `--signal-eval` (`GROUNDED ✓ · VERIFIED ✓`) right before the drawer opens.

### Signature Choreography
- **Idle Heartbeat:** Every 6–8s, a faint (`opacity: 0.25`) light pulse drifts from Core Agent to a random node.
- **Focus & Dimming:** On query start, inactive nodes/edges dim to `opacity: 0.22` + `grayscale(60%)` over `300ms`. Active nodes scale to `1.03`.
- **Signal Packet Edges:** Custom Bezier SVG edges with `<animateMotion>` glowing comet orbs (`r="3.5"`, `duration: 0.65s`) traveling outbound on `tool-call` and returning on `tool-result`.
- **Camera Auto-Pan:** When the Artifact Stage opens, React Flow smoothly pans (`duration: 700ms`) so the Core Agent remains centered in the open left viewport.

---

## 5. Repository Structure

```text
agent-giorgi/
├── agent.config.ts                # Single Zod-validated source of truth
├── next.config.ts                 # reactCompiler: true, headers
├── ARCHITECTURE.md                # Principal-level design decisions & trade-offs
├── src/
│   ├── app/
│   │   ├── layout.tsx             # Geist fonts, theme tokens, metadata
│   │   ├── page.tsx               # RSC shell + async Canvas mount
│   │   ├── llms.txt/route.ts      # Static/cached LLM-friendly career dossier
│   │   └── api/
│   │       ├── agent/route.ts     # AI SDK streaming endpoint (rate-limited)
│   │       ├── mcp/route.ts       # Remote MCP Server via mcp-handler
│   │       └── markdown/route.ts  # Content-negotiated Markdown view
│   ├── lib/
│   │   ├── schema.ts              # Strict Zod schemas for config, tools, UI blocks
│   │   ├── rate-limit.ts          # IP rate limiter for /api/agent
│   │   ├── agent/
│   │   │   ├── tools.ts           # AI SDK tools mapped 1:1 to React Flow Node IDs
│   │   │   ├── traces.ts          # Deterministic $0 replay traces for featured queries
│   │   │   └── ui-blocks.ts       # Typed Generative UI block definitions
│   │   └── graph/
│   │       ├── layout.ts          # Radial topology calculator
│   │       └── store.ts           # Zustand store (atomic selectors)
│   └── components/
│       ├── canvas/
│       │   ├── AgentCanvas.tsx    # Desktop React Flow canvas + auto-pan
│       │   ├── MobileTimeline.tsx # Mobile (<768px) vertical execution view
│       │   ├── nodes/             # CoreAgentNode, MemoryNode, ToolNode, EvalNode
│       │   └── edges/             # SignalPacketEdge (SVG animateMotion)
│       ├── dock/
│       │   └── CommandDock.tsx    # Prompt input + Featured Query chips
│       ├── telemetry/
│       │   ├── TopStrip.tsx       # Protocol switcher + live status
│       │   └── TraceDrawer.tsx    # Raw JSON execution trace view (AGENT TRACE mode)
│       └── stage/
│           ├── ArtifactStage.tsx  # Spring drawer / mobile bottom sheet
│           └── blocks/            # ADRCard, TopologyCard, StackMatrix, ContactCard
```

---

## 6. Phased Implementation Plan for Claude Code

Execute this build **strictly in order**, verifying TypeScript compilation (`tsc --noEmit`) and visual polish at the end of each phase.

### Phase 1: Foundation, Config Schema & Design Tokens
- Initialize Next.js 16 (App Router, TypeScript strict, Tailwind CSS 4, Geist fonts).
- Create `src/lib/schema.ts` and `agent.config.ts` populated with Giorgi Shubitidze's profile:
  - **Identity:** Senior Solutions Architect | 5+ yrs Enterprise E-Commerce | AI Agents & Harnesses.
  - **Memory:** `memory://enterprise-ecommerce`, `memory://solutions-architecture`, `memory://ai-harnesses`.
  - **Tools:** `tool://nextjs-stack`, `tool://adr-retriever`, `tool://github-inspector`, `tool://contact-dispatch`.
  - **Evaluator:** `eval://engineering-standards`.
- Configure `globals.css` with all Architectural Telemetry CSS variables and `prefers-reduced-motion` utilities.

### Phase 2: Visual Canvas, Custom Nodes & Mobile Fallback
- Build `src/lib/graph/layout.ts` (clean radial coordinates) and `src/lib/graph/store.ts` (Zustand with atomic selectors).
- Implement all 4 `React.memo` custom node components and `SignalPacketEdge` with SVG `<animateMotion>` comet pulses.
- Build `AgentCanvas.tsx` (with Idle Heartbeat and Camera Auto-Pan) and `MobileTimeline.tsx` for viewports `< 768px`.
- Build `TopStrip.tsx` and `CommandDock.tsx`.

### Phase 3: Zero-Cost Replay Engine & Generative UI Artifact Stage
- Build `src/lib/agent/traces.ts` with 4 rich, realistic execution traces for the Featured Query Chips:
  1. *"How does Agent Giorgi architect enterprise e-commerce?"*
  2. *"Show me Giorgi's AI agent harness & guardrail patterns"*
  3. *"Inspect recent Solutions Architecture ADRs"*
  4. *"Contact Giorgi (triggers HITL approval)"*
- Build `ArtifactStage.tsx` and rich UI blocks (`ADRCard` with Naive vs. Enterprise toggle, `TopologyCard`, `StackMatrix`, `ContactCard`).
- Wire Featured Query Chips to play through the Zustand state machine, lighting up edges/nodes and opening the Artifact Stage.

### Phase 4: Live Vercel AI SDK Endpoint & HITL Approval
- Implement `src/lib/agent/tools.ts`, `src/lib/rate-limit.ts`, and `src/app/api/agent/route.ts` using Vercel AI SDK + Claude.
- Bridge live `tool-call` and `tool-result` stream events into the Zustand graph store.
- Implement full Human-in-the-Loop approval on `tool://contact-dispatch` (pausing execution, pulsing coral, awaiting `[ APPROVE ]` / `[ DENY ]`).
- Wire the `AGENT TRACE` mode in `TopStrip` to display live raw JSON tool payloads, latency, and token metrics.

### Phase 5: Dual-Protocol MCP Server, Hardening & Open-Source Polish
- Implement `/api/mcp/route.ts` using `mcp-handler`, dynamically exposing all memory and ADR tools from `agent.config.ts`.
- Add `/llms.txt/route.ts` and `/api/markdown/route.ts` for machine/crawler content negotiation.
- Write `ARCHITECTURE.md` and `README.md` with 1-click Vercel deploy instructions and MCP connection snippets for Claude Code & Cursor.
- Verify `tsc --noEmit`, ESLint, keyboard navigation (`Cmd+K`, `Esc`), and Lighthouse performance.

---

## 7. Strict Rules for Claude Code
1. **Zero `any` types.** Every tool input, trace event, and UI block must be Zod-validated.
2. **Never put streaming text inside React Flow node state.** Keep graph state transitions discrete and memoized.
3. **No generic AI gradients or glowing purple blurs.** Stick strictly to the matte obsidian + semantic signal palette.
4. **Always build the mobile fallback.** Never leave mobile users trapped in a tiny pan-and-zoom canvas.