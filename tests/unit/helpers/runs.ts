import {
  AgentEventSchema,
  type AgentEvent,
  type EvalCheck,
  type GateCheck,
  type Trace,
} from "../../../src/lib/schema";

// Whole runs for the run-state tests (U-3). Each is written as the source would emit it and parsed
// event by event with AgentEventSchema, so a run here is a valid run of the contract, and the
// recorded part of each is checked against TraceSchema in tests/unit/run-fixtures.test.ts. These are
// minimal stand-ins; the named fixtures of spec 03 §9.1 (`tests/fixtures/*.json`) are U-4's.

type Unsequenced<E> = E extends AgentEvent ? Omit<E, "seq"> : never;
export type Draft = Unsequenced<AgentEvent>;

export function sequence(events: readonly Draft[], from = 0): AgentEvent[] {
  return events.map((event, index) => AgentEventSchema.parse({ ...event, seq: from + index }));
}

export const PASSED_GATE: readonly GateCheck[] = [
  { name: "length", pass: true, detail: "33 of 300 characters" },
  { name: "injection", pass: true, detail: "no listed phrase" },
  { name: "on-topic", pass: true, detail: "matched 'tech lead'" },
  { name: "personal-data", pass: true, detail: "no pattern matched" },
];

export const PASSED_EVAL: readonly EvalCheck[] = [
  { name: "schema", pass: true, detail: "every card parsed" },
  { name: "grounding", pass: true, detail: "every citation was returned" },
  { name: "tool-use", pass: true, detail: "four calls" },
  { name: "completion", pass: true, detail: "the run finished" },
];

export function evalWith(name: EvalCheck["name"], detail: string): EvalCheck[] {
  return PASSED_EVAL.map((check) => (check.name === name ? { name, pass: false, detail } : check));
}

const FIT_PROMPT = "Is he a fit for a tech lead role?";

function start(runId: string, prompt = FIT_PROMPT, queryId: string | null = "fit"): Draft {
  return { type: "run-start", atMs: 0, runId, mode: "replay", source: "web", prompt, queryId };
}

function usage(cached: number | null): {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number | null;
} {
  return { inputTokens: 900, outputTokens: 40, cachedInputTokens: cached };
}

// The design's main run: three parallel calls in step 1, a read, one call in step 2, a third step
// that answers. Its run-finish carries one null token count.
export function fitRun(): AgentEvent[] {
  return sequence([
    start("run-fit"),
    { type: "gate-result", atMs: 40, verdict: "pass", checks: [...PASSED_GATE] },
    { type: "context-ready", atMs: 55, promptChars: 33, toolCount: 5 },
    { type: "step-start", atMs: 60, step: 1 },
    { type: "tool-call", atMs: 420, callId: "c1", step: 1, tool: "get_roles", input: {} },
    { type: "tool-call", atMs: 425, callId: "c2", step: 1, tool: "get_skills", input: {} },
    { type: "tool-call", atMs: 430, callId: "c3", step: 1, tool: "get_projects", input: {} },
    {
      type: "tool-result",
      atMs: 480,
      callId: "c1",
      tool: "get_roles",
      summary: "1 role",
      durationMs: 60,
      itemCount: 1,
      sourceIds: ["role-tech-lead", "project-checkout"],
    },
    {
      type: "tool-result",
      atMs: 510,
      callId: "c3",
      tool: "get_projects",
      summary: "2 projects",
      durationMs: 80,
      itemCount: 2,
      sourceIds: ["project-checkout", "project-search"],
    },
    {
      type: "tool-result",
      atMs: 540,
      callId: "c2",
      tool: "get_skills",
      summary: "3 skills",
      durationMs: 115,
      itemCount: 3,
      sourceIds: ["skill-architecture"],
    },
    {
      type: "block",
      atMs: 541,
      block: {
        card: "role",
        id: "c1-0",
        sourceIds: ["role-tech-lead", "project-checkout"],
        sample: true,
        title: "Tech lead",
        period: { from: "2022", to: null },
        scope: "e-commerce, teams of 4–8",
        proof: [{ id: "project-checkout", title: "Checkout rebuild", sample: true }],
      },
    },
    { type: "step-finish", atMs: 560, step: 1, finishReason: "tool-calls", usage: usage(null) },
    { type: "step-start", atMs: 900, step: 2 },
    { type: "tool-call", atMs: 1200, callId: "c4", step: 2, tool: "get_about", input: {} },
    {
      type: "tool-result",
      atMs: 1260,
      callId: "c4",
      tool: "get_about",
      summary: "story and principles",
      durationMs: 60,
      itemCount: 1,
      sourceIds: ["about-giorgi"],
    },
    { type: "step-finish", atMs: 1280, step: 2, finishReason: "tool-calls", usage: usage(1024) },
    { type: "step-start", atMs: 1500, step: 3 },
    { type: "text-delta", atMs: 1700, text: "Yes, he has led teams [role-tech-lead]." },
    { type: "step-finish", atMs: 2100, step: 3, finishReason: "stop", usage: usage(2048) },
    { type: "eval-result", atMs: 2110, checks: [...PASSED_EVAL], verdict: "verified" },
    {
      type: "run-finish",
      atMs: 2120,
      usage: { inputTokens: null, outputTokens: 120, steps: 3, finishReason: "stop" },
      totalMs: 2120,
    },
  ]);
}

// A short web run whose evaluator reports the given checks: one call, then an answer.
export function evaluatedRun(checks: readonly EvalCheck[] = PASSED_EVAL): AgentEvent[] {
  const failed = (name: string): boolean =>
    checks.some((check) => check.name === name && !check.pass);
  const verdict = failed("tool-use")
    ? "ungrounded"
    : checks.some((check) => !check.pass)
      ? "failed"
      : "verified";
  return sequence([
    start("run-eval"),
    { type: "gate-result", atMs: 10, verdict: "pass", checks: [...PASSED_GATE] },
    { type: "context-ready", atMs: 12, promptChars: 33, toolCount: 5 },
    { type: "step-start", atMs: 15, step: 1 },
    { type: "tool-call", atMs: 200, callId: "v1", step: 1, tool: "get_roles", input: {} },
    {
      type: "tool-result",
      atMs: 260,
      callId: "v1",
      tool: "get_roles",
      summary: "1 role",
      durationMs: 60,
      itemCount: 1,
      sourceIds: ["role-tech-lead"],
    },
    { type: "step-finish", atMs: 270, step: 1, finishReason: "tool-calls", usage: usage(null) },
    { type: "step-start", atMs: 300, step: 2 },
    { type: "step-finish", atMs: 700, step: 2, finishReason: "stop", usage: usage(null) },
    { type: "eval-result", atMs: 710, checks: [...checks], verdict },
    {
      type: "run-finish",
      atMs: 712,
      usage: { inputTokens: 1800, outputTokens: 80, steps: 2, finishReason: "stop" },
      totalMs: 712,
    },
  ]);
}

// The gate refuses on its on-topic check alone; no step starts.
export function refusedRun(): AgentEvent[] {
  return sequence([
    start("run-refused", "Write me a poem about the sea."),
    {
      type: "gate-result",
      atMs: 30,
      verdict: "refuse",
      checks: PASSED_GATE.map((check) =>
        check.name === "on-topic"
          ? { name: "on-topic", pass: false, detail: "no topic keyword matched" }
          : check,
      ),
    },
    {
      type: "run-finish",
      atMs: 31,
      usage: { inputTokens: null, outputTokens: null, steps: 0, finishReason: null },
      totalMs: 31,
    },
  ]);
}

// One call errors mid-step; the run continues and answers.
export function toolErrorRun(): AgentEvent[] {
  return sequence([
    start("run-error-tool"),
    { type: "gate-result", atMs: 20, verdict: "pass", checks: [...PASSED_GATE] },
    { type: "context-ready", atMs: 25, promptChars: 33, toolCount: 5 },
    { type: "step-start", atMs: 30, step: 1 },
    { type: "tool-call", atMs: 300, callId: "e1", step: 1, tool: "get_projects", input: {} },
    { type: "tool-call", atMs: 305, callId: "e2", step: 1, tool: "get_roles", input: {} },
    {
      type: "tool-error",
      atMs: 350,
      callId: "e1",
      tool: "get_projects",
      message: "the projects index did not load",
      durationMs: 50,
    },
    {
      type: "tool-result",
      atMs: 380,
      callId: "e2",
      tool: "get_roles",
      summary: "1 role",
      durationMs: 75,
      itemCount: 1,
      sourceIds: ["role-tech-lead"],
    },
    { type: "step-finish", atMs: 400, step: 1, finishReason: "tool-calls", usage: usage(null) },
    { type: "step-start", atMs: 420, step: 2 },
    { type: "text-delta", atMs: 600, text: "He has led teams [role-tech-lead]." },
    { type: "step-finish", atMs: 800, step: 2, finishReason: "stop", usage: usage(null) },
    { type: "eval-result", atMs: 810, checks: [...PASSED_EVAL], verdict: "verified" },
    {
      type: "run-finish",
      atMs: 812,
      usage: { inputTokens: 1700, outputTokens: 70, steps: 2, finishReason: "stop" },
      totalMs: 812,
    },
  ]);
}

export function mcpRun(): AgentEvent[] {
  return sequence([
    {
      type: "run-start",
      atMs: 0,
      runId: "run-mcp",
      mode: "replay",
      source: "mcp",
      prompt: "tools/call get_skills",
      queryId: "mcp-skills",
    },
    {
      type: "tool-call",
      atMs: 2,
      callId: "m1",
      step: null,
      tool: "get_skills",
      input: { area: "AI systems" },
    },
    {
      type: "tool-result",
      atMs: 41,
      callId: "m1",
      tool: "get_skills",
      summary: "1 area · 3 skills",
      durationMs: 39,
      itemCount: 1,
      sourceIds: ["skill-ai-systems"],
    },
    {
      type: "run-finish",
      atMs: 43,
      usage: { inputTokens: null, outputTokens: null, steps: 0, finishReason: null },
      totalMs: 43,
    },
  ]);
}

// Spec 03 §8.1's scripted contact run: it ends awaiting approval.
export function contactRun(): AgentEvent[] {
  return sequence([
    start("run-contact", "How do I contact him?", "contact"),
    { type: "gate-result", atMs: 1, verdict: "pass", checks: [...PASSED_GATE] },
    { type: "context-ready", atMs: 1, promptChars: 21, toolCount: 5 },
    { type: "step-start", atMs: 2, step: 1 },
    { type: "tool-call", atMs: 2, callId: "k1", step: 1, tool: "draft_contact", input: {} },
    {
      type: "approval-request",
      atMs: 3,
      callId: "k1",
      tool: "draft_contact",
      draft: { intent: "question", name: "", email: "", message: "" },
    },
    {
      type: "step-finish",
      atMs: 3,
      step: 1,
      finishReason: "stop",
      usage: { inputTokens: null, outputTokens: null, cachedInputTokens: null },
    },
    { type: "eval-result", atMs: 4, checks: [...PASSED_EVAL], verdict: "verified" },
    {
      type: "run-finish",
      atMs: 4,
      usage: { inputTokens: null, outputTokens: null, steps: 1, finishReason: "stop" },
      totalMs: 4,
    },
  ]);
}

// What the browser emits after the contact run's run-finish (spec 03 §8.3).
export function contactApproved(): AgentEvent[] {
  const run = contactRun();
  return [
    ...run,
    ...sequence(
      [
        { type: "approval-response", atMs: 9000, callId: "k1", approved: true },
        {
          type: "tool-result",
          atMs: 9400,
          callId: "k1",
          tool: "draft_contact",
          summary: "Sent. He will reply by email.",
          durationMs: 400,
          itemCount: 0,
          sourceIds: [],
        },
      ],
      run.length,
    ),
  ];
}

export function contactSendFailed(): AgentEvent[] {
  const run = contactRun();
  return [
    ...run,
    ...sequence(
      [
        { type: "approval-response", atMs: 9000, callId: "k1", approved: true },
        {
          type: "tool-error",
          atMs: 9300,
          callId: "k1",
          tool: "draft_contact",
          message: "Contact is not connected yet; nothing was sent.",
          durationMs: 300,
        },
      ],
      run.length,
    ),
  ];
}

export function contactDenied(): AgentEvent[] {
  const run = contactRun();
  return [
    ...run,
    ...sequence(
      [{ type: "approval-response", atMs: 9000, callId: "k1", approved: false }],
      run.length,
    ),
  ];
}

export function asTrace(events: AgentEvent[], model: string | null = "claude-haiku-5-5"): Trace {
  const first = events[0];
  if (first?.type !== "run-start") throw new Error("a run starts with run-start");
  return {
    queryId: first.queryId ?? "fit",
    recordedAt: "2026-12-03",
    model,
    prompt: first.prompt,
    sample: true,
    events,
  };
}

export function indexOf(events: readonly AgentEvent[], type: AgentEvent["type"], nth = 0): number {
  let seen = 0;
  for (const [index, event] of events.entries()) {
    if (event.type !== type) continue;
    if (seen === nth) return index;
    seen += 1;
  }
  throw new Error(`no ${type} number ${nth}`);
}
