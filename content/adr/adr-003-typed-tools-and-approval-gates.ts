export default {
  kind: 'adr',
  id: 'adr-003',
  title: 'Typed tool calls, a deterministic evaluator and an approval gate on every write',
  date: '2025-06-18',
  status: 'accepted',
  supersedes: [],
  context:
    'An agent harness runs engineering workflows: it reads from internal documentation and code, summarises, and sometimes wants to act — open a pull request, post a comment, send a message. The model is non-deterministic and will occasionally invent an identifier, call a tool with a plausible but wrong argument, or answer confidently from memory instead of from what it just retrieved. The harness is used by engineers who have to be able to say afterwards what it did and on what basis. "The model said so" is not an audit trail, and a demo that works is not evidence that a run is correct.',
  naive: {
    label: 'Naive',
    summary:
      'Give the model free-form tools and a second model call to judge the answer. Let tools accept a string and parse it inside; let the judge model read the response and score it out of ten; let the agent write when it decides a write is appropriate.',
    bullets: [
      'Tool arguments as free text, parsed defensively inside the tool.',
      'A model as the evaluator, which is cheap to write and sounds rigorous.',
      'Write actions performed by the agent as soon as it is confident.',
      'Quality measured by reading transcripts and forming an impression.',
    ],
    cost:
      'Fast to demonstrate and genuinely impressive for a week. Pays for itself with failures nobody can reproduce, a judge whose score moves when the judge model is upgraded, and the first write the agent should not have made.',
  },
  enterprise: {
    label: 'Enterprise',
    summary:
      'Every tool has a schema for its input and its output, and both are validated at run time. Evaluation is a deterministic function over what the run actually did, not a second model. Writes never happen inside the loop: the tool returns a draft and a human approves it before anything leaves the system.',
    bullets: [
      'Input and output schemas on every tool, validated on the way in and on the way out, so a malformed call fails at the boundary with a readable error instead of halfway through a side effect.',
      'A deterministic evaluator over the run record: did every output and block validate, was every identifier cited in the prose actually returned by a tool this run, did any tool run at all, did the run stop normally rather than hit the step or token limit.',
      'Citing something that exists in the corpus but was not retrieved in this run is a failure, not a near miss. The agent answers from what it fetched, not from what it remembers.',
      'Write tools return a draft and an approval id; a separate, non-agent endpoint performs the write after a human approves it, so the approval cannot be argued away by the model.',
      'The run is recorded as a typed event stream — one call, one result, one duration each — which is both the audit trail and the input to the evaluator.',
      'The same event stream drives the interface, so what an engineer watches is the record, not a narration of it.',
    ],
    cost:
      'Schema work on every tool, and a real cost in flexibility: the model cannot improvise an argument the schema does not allow, so a new capability means a new typed tool rather than a cleverer prompt. The deterministic evaluator checks grounding and completion, not whether the answer is good — it will pass a well-grounded, unhelpful reply, and judging helpfulness stays a human job.',
  },
  consequences: [
    'A failed run names the check that failed and what it compared, so the same failure can be reproduced from the recorded events without the model.',
    'The evaluator is cheap and stable: no model call, no score that drifts when a provider ships a new version.',
    'Nothing the agent does can send, post or merge. The approval endpoint is the only writer, which makes rate limits, authentication and logging a single place to defend.',
    'Grounding is enforceable because retrieval returns stable identifiers; a corpus without them would make the check impossible, so identifiers became a requirement on the content rather than an afterthought.',
    'Prompt changes stop being the main lever. Most quality work moves into the tools and the evaluator, which are testable.',
    'The evaluator says nothing about usefulness. That gap has to be stated in the interface, or a verified badge will be read as a correctness guarantee it is not.',
  ],
  clusterIds: ['ai-harnesses', 'solutions-architecture'],
  tags: ['agents', 'harness', 'evaluation', 'tool-use', 'human-in-the-loop'],
  sample: true,
};
