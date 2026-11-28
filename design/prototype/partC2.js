
/* -- sample content -------------------------------------------------- */
var ADR_001 = {
  id:'adr-001', title:'Tag-based cache invalidation', date:'2026-04-12', status:'accepted', sample:true,
  context:'A catalogue of roughly 60,000 items, read far more often than it is written, behind a storefront that must stay fast while prices and stock move all day.',
  naive: { summary:'Cache every catalogue page for a fixed five minutes.',
    bullets:['One time-to-live for the whole catalogue.','A price change is visible when the window expires.','No coupling between the writer and the cache.'],
    cost:'Stale prices for up to five minutes, and a thundering herd every time a popular window expires.',
    code:'export const revalidate = 300\n\nexport default async function Page() {\n  const products = await db.product.findMany()\n  return <Grid products={products} />\n}' },
  enterprise: { summary:'Cache reads by entity tag and let the owning service invalidate exactly those tags.',
    bullets:['Every cached read carries the tags of the entities it rendered.','A product save emits its tags; a signed webhook revalidates only those pages.','Nothing that depends on a signed-in customer enters a cached function.','A cache miss falls through to the origin with a per-entity lock, so one miss is one query.'],
    cost:'The writer must know its tags, and a missed tag is a stale page until the next write.',
    code:'export default async function Page() {\n  const products = await cached(\n    () => db.product.findMany(),\n    { tags: [\'catalogue\'] },\n  )\n  return <Grid products={products} />\n}\n\n// in the service that owns the entity\nawait revalidateTag(`product:${id}`)\nawait revalidateTag(\'catalogue\')' },
  consequences:['Invalidation becomes a contract between services, so it is reviewable.','Customer-specific data is structurally excluded from the shared cache.','A new surface has to declare its tags before it can be cached at all.'],
  reading:{
    lede:'Caching a catalogue is not a performance problem. It is an ownership problem: whoever changes a price has to be able to say which pages stopped being true.',
    sections:[
      { h:'What a time-to-live actually buys', p:'A fixed window is a promise that the data is allowed to be wrong for that long. That promise is easy to make and impossible to tune: five minutes is far too long for a price and far too short for a description that changes twice a year. Worse, every page expires on its own clock, so the misses arrive in waves rather than spread out.' },
      { h:'Tags make the writer responsible', p:'A tagged read records which entities it rendered. The service that owns the entity emits its tags when it writes, and only the pages that read that entity are revalidated. The cache stops guessing, and the blast radius of a change is exactly the set of pages that showed it.' },
      { h:'The line customer data must not cross', p:'A shared cache is shared. Anything that varies by signed-in customer — a price band, a saved basket, an entitlement — is read outside the cached function, never inside it. That rule is worth more than any invalidation strategy, because a stale price is an inconvenience and a leaked one is an incident.' }
    ],
    figures:[ { value:'1', unit:'query per miss', note:'A per-entity lock collapses a stampede into one origin read.' },
              { value:'0', unit:'customer-specific values cached', note:'Enforced by where the read sits, not by review.' } ]
  }
};
var ADR_002 = {
  id:'adr-002', title:'Idempotent order placement', date:'2026-06-02', status:'accepted', sample:true,
  context:'Checkout retries. Mobile networks drop a response after the write has landed, and a payment provider may deliver the same webhook twice.',
  naive: { summary:'Create the order on POST and trust the client not to send it twice.',
    bullets:['One endpoint, no extra state.','A duplicate submit creates a duplicate order.'],
    cost:'Double charges found by support rather than by the system.',
    code:'export async function POST(req: Request) {\n  const body = await req.json()\n  const order = await db.order.create({ data: body })\n  return Response.json(order)\n}' },
  enterprise: { summary:'The client mints an idempotency key; the handler is a no-op the second time it sees one.',
    bullets:['The key is stored with the order in the same transaction as the write.','A repeat with the same key returns the first result, not a conflict.','A repeat with the same key and a different body is an error, not a silent overwrite.','Provider webhooks are deduplicated by their own event id on the same table.'],
    cost:'A key table to keep and to expire, and a decision about how long a key stays valid.',
    code:'export async function POST(req: Request) {\n  const key = req.headers.get(\'idempotency-key\')\n  if (!key) return bad(\'idempotency-key required\')\n\n  return db.$transaction(async (tx) => {\n    const seen = await tx.idempotency.find(key)\n    if (seen) return sameBody(seen, body)\n      ? Response.json(seen.result)\n      : conflict()\n\n    const order = await tx.order.create({ data: body })\n    await tx.idempotency.put(key, order)\n    return Response.json(order)\n  })\n}' },
  consequences:['Retries are safe everywhere, so the client can retry freely.','Reconciliation compares keys instead of guessing from timestamps.','Expiry of keys becomes an operational policy with a stated window.'],
  reading:{
    lede:'An order endpoint that cannot be called twice safely is an order endpoint that will be called twice.',
    sections:[
      { h:'The retry is not a bug', p:'A phone loses signal between the write and the response. The client has no way to tell a lost response from a lost request, so it retries, and it is right to. The server is the only place that can tell the difference, so the server has to carry the memory.' },
      { h:'One transaction, two rows', p:'The key is written in the same transaction as the order. If the transaction commits, the key exists; if it rolls back, neither exists. Anything looser leaves a window in which the order is real and the key is not, which is the exact failure the key was meant to prevent.' },
      { h:'Same key, different body', p:'The interesting case is not the duplicate, it is the near-duplicate. A repeat with the same key and a changed basket is a client bug, and answering it with the first result would hide that bug behind a correct-looking response. It is a conflict, and it says so.' }
    ],
    figures:[ { value:'24h', unit:'key window', note:'Long enough for every client retry policy seen in production.' },
              { value:'2', unit:'dedupe sources', note:'Client keys and provider event ids share one table.' } ]
  }
};
var ADRS = { 'adr-001':ADR_001, 'adr-002':ADR_002 };

var CASES = {
  'case-checkout': { id:'case-checkout', title:'Checkout at peak', sample:true, client:null,
    problem:'A seasonal peak turned a working checkout into a queue of duplicate orders and support tickets.',
    outcome:'Duplicate orders stopped being a support category.',
    reading:{ lede:'The peak did not break checkout. It revealed that checkout had never been safe to retry.',
      sections:[{ h:'What the peak showed', p:'Latency rose, clients retried, and the retries created orders. The system was behaving exactly as written; what was missing was any notion that two requests could mean one intent.' },
                { h:'What changed', p:'Idempotency keys on the write path, deduplication of provider webhooks on the same table, and a reconciliation job that compares keys rather than timestamps.' }],
      figures:[{ value:'0', unit:'duplicate orders after the change', note:'Measured over the following peak.' }] } },
  'case-platform': { id:'case-platform', title:'Platform migration', sample:true, client:null,
    problem:'A monolith with one database and five teams that could not deploy without each other.',
    outcome:'Teams deploy independently behind stated contracts.',
    reading:{ lede:'A migration is a sequence of seams, each one defensible on its own.',
      sections:[{ h:'Seams before services', p:'Every extraction began as an interface inside the monolith, exercised in production for weeks before anything moved across a network.' },
                { h:'The contract is the deliverable', p:'A schema, an owner and a deprecation policy. The code behind it is replaceable; the contract is not.' }],
      figures:[{ value:'5', unit:'teams, independent deploys', note:'The outcome the seams were for.' }] } },
  'case-harness': { id:'case-harness', title:'An agent harness with four scored checks', sample:true, client:null,
    problem:'An agent that read well and cited things that did not exist.',
    outcome:'A run that cites what no tool returned now fails in public.',
    reading:{ lede:'The fix for a confident wrong answer is not a better prompt. It is a check that can fail.',
      sections:[{ h:'Four checks, no judgement of prose', p:'Schema, grounding, tool use and completion. None of them reads the writing; all of them compare the answer with the run that produced it.' },
                { h:'Failing in public', p:'The verdict is on the graph, beside the answer. A failed run is still shown, with the reason, because hiding it would make the passing ones meaningless.' }],
      figures:[{ value:'4', unit:'checks per run', note:'Every one a field of the eval-result event.' }] } }
};

var STACK_ROWS = [
  { id:'stack-next',   name:'Next.js App Router', category:'Rendering',  depth:'Deep',    since:'2021', note:'Static shells with streamed dynamic parts.' },
  { id:'stack-react',  name:'React 19',           category:'Rendering',  depth:'Deep',    since:'2019', note:'Server components by default; client parts named.' },
  { id:'stack-aisdk',  name:'AI SDK + Claude',    category:'Agent',      depth:'Working', since:'2025', note:'Typed tools and a stream the interface can read.' },
  { id:'stack-zod',    name:'Zod',                category:'Validation', depth:'Deep',    since:'2022', note:'One schema for config, tools and events.' },
  { id:'stack-pg',     name:'PostgreSQL',         category:'Data',       depth:'Deep',    since:'2016', note:'Outbox and idempotency keys live beside the write.' },
  { id:'stack-otel',   name:'OpenTelemetry',      category:'Operations', depth:'Working', since:'2023', note:'One trace id from the edge to the query.' }
];
var STACK_CATEGORIES = ['Rendering','Agent','Validation','Data','Operations'];
var REPOS = [
  { name:'commerce-cache-lab', description:'Tag invalidation against a seeded catalogue.', language:'TypeScript', stars:34, pushedAt:'2026-11-21', url:'#' },
  { name:'idempotent-checkout', description:'Order placement with keys and provider webhooks.', language:'TypeScript', stars:19, pushedAt:'2026-10-09', url:'#' },
  { name:'harness-guardrails', description:null, language:null, stars:7, pushedAt:'2026-11-26', url:'#' }
];
var CONTACT_DRAFT = { name:'', email:'', message:'', context:'Contact Giorgi' };

var SEQUENCE = {
  block:'sequence-diagram', id:'b_seq', sourceIds:['adr-001'], sample:true,
  title:'Tag invalidation, end to end',
  lanes:['Storefront','Cache','Commerce backend','Webhook'],
  steps:[
    { from:0, to:1, label:'GET /p/:id' },
    { from:1, to:2, label:'miss · fetch with tags' },
    { from:2, to:1, label:'payload + product:id, catalogue' },
    { from:1, to:0, label:'hit on every later read' },
    { from:2, to:3, label:'price changed' },
    { from:3, to:1, label:'revalidateTag(product:id)' }
  ]
};

/* -- the four runs --------------------------------------------------- */
function ev(seq, atMs, type, extra) {
  var e = { seq:seq, atMs:atMs, type:type };
  if (extra) for (var k in extra) e[k] = extra[k];
  return e;
}
var RUNS = {};

RUNS['adr-run'] = {
  id:'adr-run', chip:'How does he architect enterprise e-commerce?',
  prompt:'How does he architect enterprise e-commerce?', recordedAt:TOKENS.recordedAt,
  events:[
    ev(0,0,'run-start',{ runId:'r_adr_01', mode:'replay', queryId:'adr-run', prompt:'How does he architect enterprise e-commerce?' }),
    ev(1,180,'tool-call',{ callId:'c_1', nodeSlug:'memory_enterprise_ecommerce', tool:'read_memory', input:{ cluster:'enterprise-ecommerce' } }),
    ev(2,320,'tool-result',{ callId:'c_1', nodeSlug:'memory_enterprise_ecommerce', summary:'enterprise-ecommerce', itemCount:3, durationMs:14, sourceIds:['adr-001','adr-002','case-checkout'] }),
    ev(3,620,'tool-call',{ callId:'c_2', nodeSlug:'tool_adr_retriever', tool:'search_adrs', input:{ query:'caching', limit:3 } }),
    ev(4,742,'tool-result',{ callId:'c_2', nodeSlug:'tool_adr_retriever', summary:'2 ADRs', itemCount:2, durationMs:22, sourceIds:['adr-001','adr-002'] }),
    ev(5,1180,'synthesis-start',{}),
    ev(6,1240,'text-delta',{ text:'Giorgi treats the catalogue and the cart as two different problems. Catalogue reads are cached by entity tag and revalidated by the service that owns the entity, so a price change invalidates exactly the pages that rendered it [adr-001]. Nothing that depends on a signed-in customer enters a cached function. ' }),
    ev(7,1420,'text-delta',{ text:'Order placement is the opposite case: the client mints an idempotency key, the handler is a no-op the second time it sees one, and provider webhooks are deduplicated on the same table [adr-002].' }),
    ev(8,1700,'block',{ block:{ block:'adr-card', id:'b_adr', sourceIds:['adr-001','adr-002'], sample:true, adrs:[ADR_001,ADR_002], defaultVariant:'naive' } }),
    ev(9,1840,'block',{ block:SEQUENCE }),
    ev(10,1960,'block',{ block:{ block:'code-compare', id:'b_code', sourceIds:['adr-001'], sample:true,
      title:'Catalogue read', naiveLabel:'Naive', enterpriseLabel:'Enterprise',
      naive:ADR_001.naive.code, enterprise:ADR_001.enterprise.code } }),
    ev(11,2180,'eval-result',{ verdict:'verified', checks:[
      { name:'schema', pass:true, detail:'three blocks parsed against their schemas' },
      { name:'grounding', pass:true, detail:'cited adr-001 and adr-002; both were returned by search_adrs' },
      { name:'tool-use', pass:true, detail:'2 tools called, 2 results used' },
      { name:'completion', pass:true, detail:'finishReason stop, 412 output tokens' } ] }),
    ev(12,2360,'run-finish',{ totalMs:2360, usage:{ inputTokens:3120, outputTokens:412, steps:2, finishReason:'stop' } })
  ]
};

RUNS['harness-run'] = {
  id:'harness-run', chip:'Agent harness and guardrails',
  prompt:'Agent harness and guardrails', recordedAt:TOKENS.recordedAt,
  events:[
    ev(0,0,'run-start',{ runId:'r_harness_01', mode:'replay', queryId:'harness-run', prompt:'Agent harness and guardrails' }),
    ev(1,160,'tool-call',{ callId:'c_1', nodeSlug:'memory_ai_harnesses', tool:'read_memory', input:{ cluster:'ai-harnesses' } }),
    ev(2,298,'tool-result',{ callId:'c_1', nodeSlug:'memory_ai_harnesses', summary:'ai-harnesses', itemCount:4, durationMs:11, sourceIds:['adr-003','adr-004','case-harness','stack-aisdk'] }),
    ev(3,620,'tool-call',{ callId:'c_2', nodeSlug:'tool_nextjs_stack', tool:'get_stack', input:{} }),
    ev(4,739,'tool-result',{ callId:'c_2', nodeSlug:'tool_nextjs_stack', summary:'6 rows', itemCount:6, durationMs:18, sourceIds:['stack-next','stack-react','stack-aisdk','stack-zod','stack-pg','stack-otel'] }),
    ev(5,1120,'synthesis-start',{}),
    ev(6,1180,'text-delta',{ text:'The harness is small on purpose. Every tool is a pure function over a validated registry with an input and an output schema, so a tool cannot return a shape the interface has not agreed to. ' }),
    ev(7,1380,'text-delta',{ text:'The model never sends anything: the one tool that could reach a person returns a draft and stops, and a human presses APPROVE. Four checks score every run before its answer is shown, and a run that cites what no tool returned fails rather than reads well.' }),
    ev(8,1680,'block',{ block:{ block:'topology-card', id:'b_topo', sourceIds:['adr-003','adr-004','case-harness','stack-aisdk'], sample:true,
      cluster:{ id:'ai-harnesses', label:'AI harnesses', caption:'Four items about tool contracts, approval and scoring.' },
      items:[ { id:'adr-003', kind:'adr', title:'Tools are pure functions over a validated registry' },
              { id:'adr-004', kind:'adr', title:'Nothing sends without a human in the loop' },
              { id:'case-harness', kind:'case-study', title:'An agent harness with four scored checks' },
              { id:'stack-aisdk', kind:'stack', title:'AI SDK + Claude' } ], durationMs:11 } }),
    ev(9,1790,'block',{ block:{ block:'stack-matrix', id:'b_stack', sourceIds:STACK_ROWS.map(function(r){return r.id;}), sample:true,
      rows:STACK_ROWS, categories:STACK_CATEGORIES } }),
    ev(10,2020,'eval-result',{ verdict:'verified', checks:[
      { name:'schema', pass:true, detail:'both blocks parsed against their schemas' },
      { name:'grounding', pass:true, detail:'no content id cited; none was required' },
      { name:'tool-use', pass:true, detail:'2 tools called, 2 results used' },
      { name:'completion', pass:true, detail:'finishReason stop, 508 output tokens' } ] }),
    ev(11,2200,'run-finish',{ totalMs:2200, usage:{ inputTokens:2890, outputTokens:508, steps:2, finishReason:'stop' } })
  ]
};

RUNS['stack-run'] = {
  id:'stack-run', chip:'Inspect the stack', prompt:'Inspect the stack', recordedAt:TOKENS.recordedAt,
  events:[
    ev(0,0,'run-start',{ runId:'r_stack_01', mode:'replay', queryId:'stack-run', prompt:'Inspect the stack' }),
    ev(1,170,'tool-call',{ callId:'c_0', nodeSlug:'memory_solutions_architecture', tool:'read_memory', input:{ cluster:'solutions-architecture' } }),
    ev(2,289,'tool-result',{ callId:'c_0', nodeSlug:'memory_solutions_architecture', summary:'solutions-architecture', itemCount:3, durationMs:9, sourceIds:['adr-005','case-platform','stack-pg'] }),
    ev(3,520,'tool-call',{ callId:'c_1', nodeSlug:'tool_github_inspector', tool:'inspect_github', input:{} }),
    ev(4,658,'tool-result',{ callId:'c_1', nodeSlug:'tool_github_inspector', summary:'3 repos', itemCount:3, durationMs:41, sourceIds:[] }),
    ev(5,1060,'synthesis-start',{}),
    ev(6,1120,'text-delta',{ text:'The repositories show the same split: a typed agent runtime, a content registry, and a thin interface over them. ' }),
    ev(7,1320,'text-delta',{ text:'The caching posture follows the retry-budget decision recorded as [adr-009].' }),
    ev(8,1580,'block',{ block:{ block:'repo-card', id:'b_repo', sourceIds:[], sample:true, repos:REPOS, fetchedAt:'2026-11-29' } }),
    ev(9,1920,'eval-result',{ verdict:'failed', checks:[
      { name:'schema', pass:true, detail:'the block parsed against repo-card' },
      { name:'grounding', pass:false, detail:'cited [adr-009], which no tool returned' },
      { name:'tool-use', pass:true, detail:'2 tools called, 2 results used' },
      { name:'completion', pass:true, detail:'finishReason stop, 386 output tokens' } ] }),
    ev(10,2180,'run-finish',{ totalMs:2180, usage:{ inputTokens:2410, outputTokens:386, steps:2, finishReason:'stop' } })
  ]
};

RUNS['contact-run'] = {
  id:'contact-run', chip:'Contact Giorgi', prompt:'Contact Giorgi', recordedAt:TOKENS.recordedAt,
  events:[
    ev(0,0,'run-start',{ runId:'r_contact_01', mode:'replay', queryId:'contact-run', prompt:'Contact Giorgi' }),
    ev(1,180,'tool-call',{ callId:'c_1', nodeSlug:'tool_contact_dispatch', tool:'contact_dispatch', input:{ channel:'email' } }),
    ev(2,520,'approval-request',{ callId:'c_1', nodeSlug:'tool_contact_dispatch', approvalId:'ap_01', draft:null }),
    ev(3,640,'block',{ block:{ block:'contact-card', id:'b_contact', sourceIds:[], sample:false, state:'form', draft:null, message:null } }),
    ev(4,860,'eval-result',{ verdict:'verified', checks:[
      { name:'schema', pass:true, detail:'the contact-card block parsed' },
      { name:'grounding', pass:true, detail:'no content id cited; none was required' },
      { name:'tool-use', pass:true, detail:'contact_dispatch returned an approval and sent nothing' },
      { name:'completion', pass:true, detail:'finishReason stop, no model ran' } ] }),
    ev(5,1020,'run-finish',{ totalMs:1020, usage:{ inputTokens:0, outputTokens:0, steps:1, finishReason:'stop' } })
  ]
};
var CHIP_ORDER = ['adr-run','harness-run','stack-run','contact-run'];
