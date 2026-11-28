export default {
  kind: "case-study",
  id: "case-agent-harness",
  title: "An agent harness for engineering workflows, with typed tools and human approval",
  period: { from: "2025-02-03", to: null },
  role: "Architect and implementer of the harness, its tools and its evaluation layer",
  client: null,
  problem:
    "Engineers were using a chat assistant for work that touched real systems: finding the decision behind a piece of code, summarising an incident, drafting a change. The answers were often good and never accountable. There was no record of what had been retrieved, no way to tell an answer grounded in a document from one reconstructed from the model's memory, and nothing stopping a confident model from taking an action. The task was to turn that into a harness an engineering team could rely on and audit, without pretending a non-deterministic model is deterministic.",
  approach: [
    "Gave every tool an input and an output schema, validated at run time on both sides, so a malformed call fails at the boundary with a readable error instead of part-way through a side effect [adr-003].",
    "Made retrieval return stable identifiers and required the model to cite them, which turned grounding from a judgement into a set comparison.",
    "Replaced the model-as-judge with a deterministic evaluator over the run record: schema validity, grounding against what this run actually retrieved, whether any tool ran, and whether the run stopped normally rather than on a limit.",
    "Took every write out of the loop. A write tool returns a draft and an approval id; a separate endpoint performs the write after a human approves it, so the approval is structural and not a prompt instruction the model can talk itself past.",
    "Recorded each run as a typed event stream — one call, one result, one measured duration each — and used that same stream as the audit trail, the evaluator's input and the source for the interface, so what an engineer watches is the record rather than a narration of it.",
    "Treated the system prompt as pinned text under review, so a change to it is a visible diff rather than a quiet behaviour change.",
    "Built the test suite from recorded runs, which made failures reproducible without calling the model and made a contract change fail in CI.",
  ],
  outcome: [
    {
      label: "Grounding",
      value:
        "An identifier cited but not retrieved in that run is a failure, surfaced in the interface",
    },
    {
      label: "Writes",
      value:
        "No write happens inside the agent loop; one endpoint performs them, after a human approves",
    },
    {
      label: "Evaluation cost",
      value:
        "Deterministic and model-free, so the verdict does not drift when a provider ships a new version",
    },
    {
      label: "Reproducibility",
      value: "A failed run replays from its recorded events with no model call",
    },
    {
      label: "Where flexibility was traded",
      value: "A new capability needs a new typed tool, not a cleverer prompt",
    },
    {
      label: "What it does not check",
      value:
        "Usefulness. A well-grounded, unhelpful answer passes, and judging that stayed a human job",
    },
  ],
  stackIds: [
    "stack-typescript",
    "stack-anthropic-claude",
    "stack-vercel-ai-sdk",
    "stack-mcp",
    "stack-playwright",
    "stack-opentelemetry",
    "stack-github-actions",
  ],
  clusterIds: ["ai-harnesses", "solutions-architecture"],
  sample: true,
};
