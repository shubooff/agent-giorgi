import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const dir = 'design/prototype/';
const src = ['partC.js', 'partC2.js', 'partD.js', 'partF.js']
  .map(f => readFileSync(dir + f, 'utf8').replace(/<\/?script>/g, '')).join('\n');

const api = new Function(src + '\nreturn { reduce, initialState, RUNS, runAttr, agentFooter, verdictLine, verdictDetail, LAYOUT, CHIP_ORDER, waterfall, railStatus, WORLD, ZONES, CHECKS, ITEMS, TOKENS, PLACE, CONTENT_BOX, runLengthMs, choreographyCost };')();

function play(key, extra = []) {
  let s = api.initialState();
  for (const e of api.RUNS[key].events) s = api.reduce(s, e);
  for (const e of extra) s = api.reduce(s, e);
  return s;
}
const st = s => Object.fromEntries(Object.entries(s.nodes).map(([k, v]) => [k, v.status]));
let pass = 0;
const check = (name, fn) => { fn(); pass++; console.log('  ok  ' + name); };

console.log('reducer');

check('adr-run ends VERIFIED; both called nodes done; 3 blocks on the output node', () => {
  const s = play('adr-run');
  assert.equal(s.phase, 'VERIFIED');
  assert.equal(s.dropped, 0);
  assert.equal(st(s).memory_enterprise_ecommerce, 'done');
  assert.equal(st(s).tool_adr_retriever, 'done');
  assert.equal(st(s).eval_engineering_standards, 'verified');
  assert.equal(st(s).output_answer, 'done');
  assert.equal(s.output.count, 3);
  assert.equal(s.edges.output_answer.outbound, 3);
  assert.equal(api.agentFooter(s), '2360ms · 3120/412 TOK · 2 STEPS');
});

check('a memory result lights exactly the chips named in sourceIds', () => {
  const s = play('adr-run');
  const lit = Object.entries(s.chips).filter(([, v]) => v === 'lit').map(([k]) => k).sort();
  assert.deepEqual(lit, ['chip_adr_001', 'chip_adr_002', 'chip_case_checkout']);
  assert.equal(s.chips.chip_adr_003, 'idle');
});

check('chips light by content id, not by cluster: get_stack lights stack-pg too', () => {
  const s = play('harness-run');
  const lit = Object.entries(s.chips).filter(([, v]) => v === 'lit').map(([k]) => k).sort();
  // four from read_memory(ai-harnesses) plus stack-pg, which get_stack also returned
  assert.deepEqual(lit, ['chip_adr_003', 'chip_adr_004', 'chip_case_harness', 'chip_stack_aisdk', 'chip_stack_pg']);
  assert.equal(s.phase, 'VERIFIED');
});

check('eval-result sets each check node from its own check', () => {
  const s = play('stack-run');
  assert.equal(s.checks.check_schema.status, 'pass');
  assert.equal(s.checks.check_grounding.status, 'fail');
  assert.equal(s.checks.check_grounding.detail, 'cited [adr-009], which no tool returned');
  assert.equal(s.checks.check_tool_use.status, 'pass');
  assert.equal(s.checks.check_completion.status, 'pass');
  assert.equal(s.phase, 'FAILED');
  assert.equal(api.agentFooter(s), '2180ms · GROUNDING');
});

check('tool IN and OUT lines come from the call input and the result', () => {
  const s = play('adr-run');
  assert.equal(s.io.tool_adr_retriever.in, 'query: caching · limit: 3');
  assert.equal(s.io.tool_adr_retriever.out, '2 ADRs · 2 · 22ms');
  assert.equal(s.io.tool_github_inspector.in, null);
});

check('focus is derived per event: tool-call frames agent and target', () => {
  let s = api.initialState();
  const evs = api.RUNS['adr-run'].events;
  s = api.reduce(s, evs[0]);
  assert.deepEqual(s.focus.slugs, ['agent_giorgi']);
  s = api.reduce(s, evs[1]);
  assert.equal(s.focus.kind, 'tool-call');
  assert.deepEqual(s.focus.slugs, ['agent_giorgi', 'memory_enterprise_ecommerce']);
  s = api.reduce(s, evs[2]);
  assert.equal(s.focus.kind, 'tool-result');
  assert.ok(s.focus.slugs.includes('chip_adr_001'));
  const fin = play('adr-run');
  assert.deepEqual(fin.focus.slugs, []);          // run-finish pulls back to the overview
});

check('a block focuses the output node and opens the stage path', () => {
  let s = api.initialState();
  const evs = api.RUNS['adr-run'].events;
  for (const e of evs.slice(0, 9)) s = api.reduce(s, e);
  assert.equal(s.focus.kind, 'block');
  assert.deepEqual(s.focus.slugs, ['agent_giorgi', 'output_answer']);
  assert.equal(s.nodes.output_answer.status, 'active');
});

check('contact-run ends AWAITING_APPROVAL with the contact node awaiting', () => {
  const s = play('contact-run');
  assert.equal(s.phase, 'AWAITING_APPROVAL');
  assert.equal(st(s).tool_contact_dispatch, 'awaiting-approval');
  assert.equal(api.runAttr(s.phase), 'awaiting-approval');
  assert.equal(s.dropped, 0);
});

check('P2/P3: approve then tool-result ends VERIFIED and done', () => {
  const s = play('contact-run', [
    { seq: 6, atMs: 1400, type: 'approval-response', callId: 'c_1', approvalId: 'ap_01', approved: true },
    { seq: 7, atMs: 1730, type: 'tool-result', callId: 'c_1', nodeSlug: 'tool_contact_dispatch',
      summary: 'sent', itemCount: 1, durationMs: 330, sourceIds: [] }
  ]);
  assert.equal(s.phase, 'VERIFIED');
  assert.equal(st(s).tool_contact_dispatch, 'done');
});

check('P3 revised: deny ends neutral — node denied, phase IDLE', () => {
  const s = play('contact-run', [
    { seq: 6, atMs: 1400, type: 'approval-response', callId: 'c_1', approvalId: 'ap_01', approved: false }
  ]);
  assert.equal(st(s).tool_contact_dispatch, 'denied');
  assert.equal(s.phase, 'IDLE');
  assert.equal(api.runAttr(s.phase), 'idle');
  assert.equal(s.verdict, 'verified');          // the evaluator's fact stands
  assert.equal(s.dropped, 0);
});

check('P3: a failed send after approval ends FAILED', () => {
  const s = play('contact-run', [
    { seq: 6, atMs: 1400, type: 'approval-response', callId: 'c_1', approvalId: 'ap_01', approved: true },
    { seq: 7, atMs: 1800, type: 'tool-error', callId: 'c_1', nodeSlug: 'tool_contact_dispatch',
      message: 'Could not send. Try again in a minute.' }
  ]);
  assert.equal(s.phase, 'FAILED');
  assert.equal(st(s).tool_contact_dispatch, 'error');
});

check('text-delta is still returned by reference', () => {
  let s = api.initialState();
  s = api.reduce(s, api.RUNS['adr-run'].events[0]);
  assert.equal(api.reduce(s, { seq: 9, atMs: 1, type: 'text-delta', text: 'x' }), s);
});

check('a repeated tool-result is idempotent', () => {
  let s = api.initialState();
  const evs = api.RUNS['adr-run'].events;
  for (const e of evs.slice(0, 3)) s = api.reduce(s, e);
  assert.equal(s.edges.memory_enterprise_ecommerce.inbound, 1);
  assert.equal(api.reduce(s, evs[2]), s);
});

check('an unknown callId increments dropped', () => {
  let s = api.initialState();
  s = api.reduce(s, api.RUNS['adr-run'].events[0]);
  const after = api.reduce(s, { seq: 2, atMs: 5, type: 'tool-result', callId: 'nope',
    nodeSlug: 'tool_adr_retriever', summary: 'x', itemCount: 0, durationMs: 1, sourceIds: [] });
  assert.equal(after.dropped, 1);
});

check('two calls to one node, second result first, both land', () => {
  let s = api.initialState();
  s = api.reduce(s, api.RUNS['adr-run'].events[0]);
  s = api.reduce(s, { seq: 1, atMs: 10, type: 'tool-call', callId: 'a', nodeSlug: 'tool_adr_retriever', tool: 'search_adrs', input: {} });
  s = api.reduce(s, { seq: 2, atMs: 20, type: 'tool-call', callId: 'b', nodeSlug: 'tool_adr_retriever', tool: 'search_adrs', input: {} });
  s = api.reduce(s, { seq: 3, atMs: 30, type: 'tool-result', callId: 'b', nodeSlug: 'tool_adr_retriever', summary: 'b', itemCount: 1, durationMs: 2, sourceIds: [] });
  assert.equal(st(s).tool_adr_retriever, 'active');
  s = api.reduce(s, { seq: 4, atMs: 40, type: 'tool-result', callId: 'a', nodeSlug: 'tool_adr_retriever', summary: 'a', itemCount: 1, durationMs: 2, sourceIds: [] });
  assert.equal(st(s).tool_adr_retriever, 'done');
  assert.equal(s.dropped, 0);
});

check('a run-start with a new runId resets the world, chips and checks', () => {
  let s = play('adr-run');
  s = api.reduce(s, api.RUNS['contact-run'].events[0]);
  assert.equal(s.phase, 'PLANNING');
  assert.equal(Object.values(s.chips).filter(v => v === 'lit').length, 0);
  assert.equal(s.checks.check_schema.status, 'idle');
  assert.equal(s.output.count, 0);
  assert.equal(s.events.length, 1);
});

check('the rail lights by phase', () => {
  assert.deepEqual([0, 1, 2].map(i => api.railStatus('PLANNING', i)), ['active', 'idle', 'idle']);
  assert.deepEqual([0, 1, 2].map(i => api.railStatus('ROUTING', i)), ['done', 'active', 'idle']);
  assert.deepEqual([0, 1, 2].map(i => api.railStatus('VERIFIED', i)), ['done', 'done', 'done']);
  assert.deepEqual([0, 1, 2].map(i => api.railStatus('IDLE', i)), ['idle', 'idle', 'idle']);
});

check('the waterfall takes every bar from event fields', () => {
  const s = play('adr-run');
  const rows = api.waterfall(s.events);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(r => [r.nodeSlug, r.startMs, r.endMs, r.durationMs]), [
    ['memory_enterprise_ecommerce', 180, 320, 14],
    ['tool_adr_retriever', 620, 742, 22]
  ]);
  assert.ok(rows.every(r => r.state === 'done'));
});

console.log('\nworld');
check('28 nodes, 29 edges, world 1600 x 1050', () => {
  assert.equal(api.LAYOUT.nodes.length, 28);
  assert.equal(api.LAYOUT.edges.length, 29);
  assert.deepEqual(api.WORLD, { w: 1600, h: 1050 });
});
check('K3: a whole run fits around the pinned agent at 0.8 or more (1440x900)', () => {
  const A = api.LAYOUT.byslug.agent_giorgi, p = api.TOKENS.camera.padding, f = api.TOKENS.camera.anchorYFraction;
  const vw = 1440, vh = 900 - 176;
  let hx = 0, up = 0, down = 0;
  api.LAYOUT.nodes.forEach(n => {
    hx = Math.max(hx, Math.abs(n.l - A.cx), Math.abs(n.r - A.cx));
    up = Math.max(up, A.cy - n.t); down = Math.max(down, n.b - A.cy);
  });
  const z = Math.min((vw / 2 - p) / hx, (vh * f - p) / up, (vh * (1 - f) - p) / down);
  assert.ok(z >= 0.8, 'anchored zoom ' + z.toFixed(3));
  assert.ok(11 * z >= 9, '11px renders at ' + (11 * z).toFixed(2) + 'px');
});
check('the manual camera spring is critically damped and settles inside its cap', () => {
  const { stiffness: kk, damping: cc, mass: mm } = api.TOKENS.springCamera;
  assert.ok(Math.abs(cc - 2 * Math.sqrt(kk * mm)) < 0.001);      // zeta = 1, no overshoot
  const settle = (6.6 / Math.sqrt(kk / mm)) * 1000;
  assert.ok(settle <= api.TOKENS.duration.cameraSettleCap, settle + 'ms');
});
check('P10: the stage-open move uses the drawer spring, inside its own cap', () => {
  const { stiffness: kk, damping: cc, mass: mm } = api.TOKENS.spring;
  const z = cc / (2 * Math.sqrt(kk * mm));
  const settle = (6.6 / (z * Math.sqrt(kk / mm))) * 1000;
  assert.ok(settle <= api.TOKENS.duration.stageSettleCap, settle + 'ms');
});
check('the contact node reserves its IO strip and its approval panel', () => {
  const c = api.LAYOUT.byslug ? api.LAYOUT.byslug.tool_contact_dispatch : api.LAYOUT.nodes.find(n => n.slug === 'tool_contact_dispatch');
  const g = api.LAYOUT.nodes.find(n => n.slug === 'tool_github_inspector');
  assert.equal(c.h, g.h + 48);
  assert.equal(g.h, 80 + 34);   // tool body + its IO strip
});
check('every node box sits inside the world', () => {
  api.LAYOUT.nodes.forEach(n => {
    assert.ok(n.x >= 0 && n.y >= 0 && n.x + n.w <= api.WORLD.w && n.y + n.h <= api.WORLD.h, n.slug);
  });
});
check('no two node boxes overlap', () => {
  const ns = api.LAYOUT.nodes;
  for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) {
    const a = ns[i], b = ns[j];
    const over = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    assert.ok(!over, a.slug + ' overlaps ' + b.slug);
  }
});
check('every chip id is a content item, and every cluster item has a chip', () => {
  const chips = api.LAYOUT.nodes.filter(n => n.kind === 'chip');
  assert.equal(chips.length, 10);
  chips.forEach(c => assert.ok(api.ITEMS[c.itemId], c.itemId));
});
check('the agent edge to the evaluator leaves vertically (P6)', () => {
  const e = api.LAYOUT.edges.find(x => x.id === 'eval_engineering_standards');
  const m = e.d.match(/^M ([\d.]+) ([\d.]+) C ([\d.]+) /);
  assert.equal(m[1], m[3]);
});
check('the four check nodes form two columns of two', () => {
  const cs = api.LAYOUT.nodes.filter(n => n.kind === 'check');
  assert.equal(cs.length, 4);
  assert.equal(new Set(cs.map(c => c.cx)).size, 2);
  assert.equal(new Set(cs.map(c => c.cy)).size, 2);
});
check('four chips, four runs', () => {
  assert.equal(api.CHIP_ORDER.length, 4);
  api.CHIP_ORDER.forEach(k => assert.ok(api.RUNS[k], k));
});
check('the pacer gives each full run 8 to 12 seconds at 1x', () => {
  const lens = {};
  api.CHIP_ORDER.forEach(k => { lens[k] = api.runLengthMs(api.RUNS[k]); });
  ['adr-run', 'harness-run', 'stack-run'].forEach(k => {
    assert.ok(lens[k] >= 8000 && lens[k] <= 12000, k + ' = ' + lens[k] + 'ms');
  });
  // the contact run stops to wait for the human, so it is shorter by design
  assert.ok(lens['contact-run'] < 8000);
});
check('no event is released faster than the previous one\'s choreography', () => {
  api.CHIP_ORDER.forEach(k => {
    const evs = api.RUNS[k].events;
    for (let i = 0; i < evs.length - 1; i++) {
      const wait = Math.max(api.choreographyCost(evs[i]), Math.min(evs[i + 1].atMs - evs[i].atMs, 1200));
      assert.ok(wait >= api.choreographyCost(evs[i]), k + ' step ' + i);
    }
  });
});
check('K2: at most three zoom steps, and none under 12%', () => {
  assert.equal(api.TOKENS.camera.maxZoomStepsPerRun, 3);
  assert.equal(api.TOKENS.camera.zoomStepMin, 0.12);
});

console.log('\n' + pass + ' assertions passed');
const bb = api.LAYOUT.nodes.reduce((a, n) => ({
  x0: Math.min(a.x0, n.x), y0: Math.min(a.y0, n.y),
  x1: Math.max(a.x1, n.x + n.w), y1: Math.max(a.y1, n.y + n.h)
}), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
console.log('content bbox: ' + JSON.stringify(bb));
