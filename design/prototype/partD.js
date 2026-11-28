
/* ===================================================================
   The reducer — spec 02 §4.2 plus the v2 world. Pure. No DOM, no clock.
   Everything the camera, the chips and the check row show is derived
   here from event fields.
   =================================================================== */
var RUNNING_PHASES = { PLANNING:1, ROUTING:1, SYNTHESIZING:1 };
var EVAL_SLUG = 'eval_engineering_standards';
var OUTPUT_SLUG = 'output_answer';

function initialState() {
  var nodes = {}, edges = {}, chips = {}, checks = {}, io = {};
  LAYOUT.nodes.forEach(function (n) {
    nodes[n.slug] = { status:'idle', telemetry:null };
    if (n.kind === 'chip') chips[n.slug] = 'idle';
    if (n.kind === 'check') checks[n.slug] = { status:'idle', detail:null };
    if (n.kind === 'tool') io[n.slug] = { in:null, out:null };
  });
  LAYOUT.edges.forEach(function (e) { if (e.live) edges[e.id] = { outbound:0, inbound:0 }; });
  return { phase:'IDLE', source:null, runId:null, queryId:null, prompt:null,
           calls:{}, nodes:nodes, edges:edges, chips:chips, checks:checks, io:io,
           output:{ status:'idle', count:0 }, events:[], evalChecks:null, verdict:null,
           usage:null, totalMs:null, errorMessage:null, dropped:0, finished:false,
           focus:{ slugs:[], kind:'idle' } };
}

function deriveStatus(calls, slug) {
  var any = false, hasError = false, hasAwait = false, hasDenied = false, hasOpen = false;
  for (var id in calls) {
    var c = calls[id];
    if (c.nodeSlug !== slug) continue;
    any = true;
    if (c.state === 'error') hasError = true;
    else if (c.state === 'awaiting-approval') hasAwait = true;
    else if (c.state === 'denied') hasDenied = true;
    else if (c.state === 'open') hasOpen = true;
  }
  if (hasError) return 'error';
  if (hasAwait) return 'awaiting-approval';
  if (hasDenied && !hasOpen) return 'denied';
  if (hasOpen) return 'active';
  if (any) return 'done';
  return 'idle';
}

function clone(s) {
  return { phase:s.phase, source:s.source, runId:s.runId, queryId:s.queryId, prompt:s.prompt,
           calls:Object.assign({}, s.calls), nodes:Object.assign({}, s.nodes),
           edges:Object.assign({}, s.edges), chips:Object.assign({}, s.chips),
           checks:Object.assign({}, s.checks), io:Object.assign({}, s.io),
           output:s.output, events:s.events.slice(),
           evalChecks:s.evalChecks, verdict:s.verdict, usage:s.usage, totalMs:s.totalMs,
           errorMessage:s.errorMessage, dropped:s.dropped, finished:s.finished, focus:s.focus };
}
function setCall(ns, callId, patch) { ns.calls[callId] = Object.assign({}, ns.calls[callId], patch); }
function reStatus(ns, slug) { ns.nodes[slug] = Object.assign({}, ns.nodes[slug], { status: deriveStatus(ns.calls, slug) }); }
function setTelemetry(ns, slug, text) { ns.nodes[slug] = Object.assign({}, ns.nodes[slug], { telemetry: text }); }
function bumpEdge(ns, id, key) {
  if (!ns.edges[id]) return false;
  var e = Object.assign({}, ns.edges[id]); e[key] += 1; ns.edges[id] = e; return true;
}
function anyAwaiting(calls) { for (var id in calls) if (calls[id].state === 'awaiting-approval') return true; return false; }
function drop(state) { var ns = clone(state); ns.dropped += 1; return ns; }
function focusOn(ns, kind, slugs) { ns.focus = { slugs:slugs, kind:kind, at:ns.events.length }; }
function summarise(input) {
  if (input === null || input === undefined) return '—';
  if (typeof input !== 'object') return String(input);
  var parts = [];
  for (var k in input) parts.push(k + ': ' + (typeof input[k] === 'object' ? JSON.stringify(input[k]) : input[k]));
  return parts.length ? parts.join(' · ') : '{}';
}

function reduce(state, event) {
  var ns, slug, call, t = event.type;

  if (state.finished && t !== 'run-start') {
    var ok = false;
    if (t === 'approval-response' && state.calls[event.callId] && state.calls[event.callId].state === 'awaiting-approval') ok = true;
    if ((t === 'tool-result' || t === 'tool-error') && state.calls[event.callId] && state.calls[event.callId].approvalId) ok = true;
    if (t === 'block') ok = true;               // the contact card's later states
    if (!ok) return state;
  }

  switch (t) {
    case 'run-start':
      if (state.runId === event.runId) return state;
      ns = initialState();
      ns.phase = 'PLANNING'; ns.source = event.mode; ns.runId = event.runId;
      ns.queryId = event.queryId; ns.prompt = event.prompt; ns.events = [event];
      focusOn(ns, 'run-start', [AGENT]);
      return ns;

    case 'tool-call':
      slug = event.nodeSlug;
      if (!state.nodes[slug] || !RUNNING_PHASES[state.phase] || state.calls[event.callId]) return drop(state);
      ns = clone(state);
      ns.calls[event.callId] = { nodeSlug:slug, tool:event.tool, state:'open', approvalId:null };
      reStatus(ns, slug);
      setTelemetry(ns, slug, NODE[slug].kind === 'memory' ? 'READING…' : 'CALLING…');
      if (ns.io[slug]) ns.io[slug] = { in: summarise(event.input), out: null };
      if (!bumpEdge(ns, slug, 'outbound')) return drop(state);
      ns.phase = 'ROUTING';
      ns.events.push(event);
      focusOn(ns, 'tool-call', [AGENT, slug]);
      return ns;

    case 'tool-result':
      call = state.calls[event.callId];
      if (!call) return drop(state);
      if (call.state === 'done' || call.state === 'error') return state;
      ns = clone(state);
      var wasApproval = !!call.approvalId;
      setCall(ns, event.callId, { state:'done' });
      reStatus(ns, call.nodeSlug);
      setTelemetry(ns, call.nodeSlug, NODE[call.nodeSlug].kind === 'memory'
        ? event.itemCount + ' items · ' + event.durationMs + 'ms'
        : event.summary + ' · ' + event.durationMs + 'ms');
      if (ns.io[call.nodeSlug]) ns.io[call.nodeSlug] = Object.assign({}, ns.io[call.nodeSlug],
        { out: event.summary + ' · ' + event.itemCount + ' · ' + event.durationMs + 'ms' });
      bumpEdge(ns, call.nodeSlug, 'inbound');
      /* chips whose id is in sourceIds light, in the order the result lists them */
      var litFocus = [AGENT, call.nodeSlug];
      (event.sourceIds || []).forEach(function (id) {
        var cs = 'chip_' + id.replace(/-/g, '_');
        if (ns.chips[cs] !== undefined) { ns.chips[cs] = 'lit'; litFocus.push(cs); }
      });
      if (ns.finished && wasApproval && !anyAwaiting(ns.calls)) ns.phase = 'VERIFIED';   // P3
      ns.events.push(event);
      focusOn(ns, 'tool-result', litFocus);
      return ns;

    case 'tool-error':
      call = state.calls[event.callId];
      if (!call) return drop(state);
      if (call.state === 'error') return state;
      ns = clone(state);
      var wasApproval2 = !!call.approvalId;
      setCall(ns, event.callId, { state:'error' });
      reStatus(ns, call.nodeSlug);
      setTelemetry(ns, call.nodeSlug, event.message);
      if (ns.finished && wasApproval2 && !anyAwaiting(ns.calls)) ns.phase = 'FAILED';     // P3
      ns.events.push(event);
      focusOn(ns, 'tool-error', [AGENT, call.nodeSlug]);
      return ns;

    case 'approval-request':
      call = state.calls[event.callId];
      if (!call || call.state !== 'open') return drop(state);
      ns = clone(state);
      setCall(ns, event.callId, { state:'awaiting-approval', approvalId:event.approvalId });
      reStatus(ns, call.nodeSlug);
      setTelemetry(ns, call.nodeSlug, 'AWAITING APPROVAL');
      ns.events.push(event);
      focusOn(ns, 'approval-request', [AGENT, call.nodeSlug]);
      return ns;

    case 'approval-response':
      call = state.calls[event.callId];
      if (!call || call.state !== 'awaiting-approval') return drop(state);
      ns = clone(state);
      if (event.approved) {
        setCall(ns, event.callId, { state:'open' });
        reStatus(ns, call.nodeSlug);
        setTelemetry(ns, call.nodeSlug, 'SENDING…');
      } else {
        /* P3: a denial is the human's decision, not a failed run. */
        /* P3 (revised): a denial is the human's decision, not a verdict on
           the run. The phase goes neutral; the evaluator's result stands. */
        setCall(ns, event.callId, { state:'denied' });
        reStatus(ns, call.nodeSlug);
        setTelemetry(ns, call.nodeSlug, 'DENIED');
        if (ns.finished) ns.phase = 'IDLE';
      }
      ns.events.push(event);
      focusOn(ns, 'approval-response', [AGENT, call.nodeSlug]);
      return ns;

    case 'synthesis-start':
      if (state.phase === 'SYNTHESIZING') return state;
      if (state.phase !== 'PLANNING' && state.phase !== 'ROUTING') return drop(state);
      ns = clone(state); ns.phase = 'SYNTHESIZING'; ns.events.push(event);
      focusOn(ns, 'synthesis-start', [AGENT]);
      return ns;

    case 'text-delta':
      return state;                                    // stage channel only, by reference

    case 'block':
      /* v2: the world has an output node, so a block is visible in the graph. */
      ns = clone(state);
      ns.output = { status: ns.finished ? 'done' : 'active', count: ns.output.count + 1 };
      ns.nodes[OUTPUT_SLUG] = Object.assign({}, ns.nodes[OUTPUT_SLUG],
        { status: ns.output.status, telemetry: ns.output.count + (ns.output.count === 1 ? ' block' : ' blocks') });
      bumpEdge(ns, OUTPUT_SLUG, 'outbound');
      ns.events.push(event);
      focusOn(ns, 'block', [AGENT, OUTPUT_SLUG]);
      return ns;

    case 'eval-result':
      if (state.phase === 'IDLE') return drop(state);
      ns = clone(state);
      ns.nodes[EVAL_SLUG] = Object.assign({}, ns.nodes[EVAL_SLUG], { status:event.verdict });
      ns.evalChecks = event.checks; ns.verdict = event.verdict;
      setTelemetry(ns, EVAL_SLUG, verdictLine(event.checks, event.verdict));
      var focusSlugs = [EVAL_SLUG];
      event.checks.forEach(function (c) {
        var cs = CHECKS.filter(function (x) { return x.name === c.name; })[0];
        if (!cs) return;
        ns.checks[cs.slug] = { status: c.pass ? 'pass' : 'fail', detail: c.detail };
        ns.nodes[cs.slug] = Object.assign({}, ns.nodes[cs.slug],
          { status: c.pass ? 'pass' : 'fail', telemetry: c.detail });
        focusSlugs.push(cs.slug);
      });
      ns.events.push(event);
      focusOn(ns, 'eval-result', focusSlugs.concat([AGENT]));
      return ns;

    case 'run-finish':
      if (state.phase === 'IDLE') return drop(state);
      ns = clone(state);
      var awaiting = anyAwaiting(ns.calls);
      for (var id in ns.calls) if (ns.calls[id].state === 'open') setCall(ns, id, { state:'done' });
      LAYOUT.nodes.forEach(function (n) {
        if (n.kind === 'memory' || n.kind === 'tool') reStatus(ns, n.slug);
      });
      ns.phase = awaiting ? 'AWAITING_APPROVAL' : (ns.verdict === 'verified' ? 'VERIFIED' : 'FAILED');
      ns.usage = event.usage; ns.totalMs = event.totalMs; ns.finished = true;
      ns.output = { status:'done', count:ns.output.count };
      ns.nodes[OUTPUT_SLUG] = Object.assign({}, ns.nodes[OUTPUT_SLUG], { status:'done' });
      ns.events.push(event);
      focusOn(ns, 'run-finish', []);
      return ns;

    case 'run-error':
      ns = clone(state);
      for (var id2 in ns.calls) {
        var st = ns.calls[id2].state;
        if (st === 'open' || st === 'awaiting-approval') setCall(ns, id2, { state:'error' });
      }
      LAYOUT.nodes.forEach(function (n) { if (n.kind === 'memory' || n.kind === 'tool') reStatus(ns, n.slug); });
      ns.phase = 'ERROR'; ns.errorMessage = event.message; ns.finished = true;
      ns.events.push(event);
      focusOn(ns, 'run-error', [AGENT]);
      return ns;
  }
  return state;
}

function runAttr(phase) {
  if (phase === 'IDLE') return 'idle';
  if (RUNNING_PHASES[phase]) return 'running';
  if (phase === 'AWAITING_APPROVAL') return 'awaiting-approval';
  return 'finished';
}
/* The agent's three-step rail, lit by phase. */
var RAIL = [
  { key:'PLAN',       phases:['PLANNING'] },
  { key:'ROUTE',      phases:['ROUTING'] },
  { key:'SYNTHESIZE', phases:['SYNTHESIZING'] }
];
var PHASE_ORDER = { IDLE:-1, PLANNING:0, ROUTING:1, SYNTHESIZING:2, AWAITING_APPROVAL:2, VERIFIED:3, FAILED:3, ERROR:3 };
function railStatus(phase, i) {
  var p = PHASE_ORDER[phase];
  if (p < 0) return 'idle';
  if (p === i) return 'active';
  if (p > i) return 'done';
  return 'idle';
}

var CHECK_WORD = { 'schema':'SCHEMA', 'grounding':'GROUNDING', 'tool-use':'TOOL USE', 'completion':'COMPLETION' };
function verdictDetail(checks) {
  for (var i = 0; i < checks.length; i++) if (!checks[i].pass) return checks[i].detail;
  return null;
}
function verdictLine(checks, verdict) {
  if (verdict === 'ungrounded') return 'TOOL USE ✗ · UNGROUNDED';
  var parts = checks.map(function (c) { return CHECK_WORD[c.name] + ' ' + (c.pass ? '✓' : '✗'); });
  var first = null;
  for (var i = 0; i < checks.length; i++) if (!checks[i].pass) { first = checks[i]; break; }
  return parts.join(' · ');                      // the failing check's detail belongs to the stage
}
function agentFooter(state) {
  var p = state.phase, u = state.usage;
  if (p === 'IDLE' || p === 'PLANNING') return TOOL_NODE_COUNT + ' TOOLS READY';
  if (p === 'ROUTING' || p === 'SYNTHESIZING') {
    var steps = state.events.filter(function (e) { return e.type === 'tool-call'; }).length;
    return steps + (steps === 1 ? ' STEP' : ' STEPS');
  }
  if (p === 'AWAITING_APPROVAL') return 'AWAITING APPROVAL';
  if (p === 'ERROR') return state.errorMessage || '';
  if (p === 'FAILED') {
    var f = (state.evalChecks || []).filter(function (c) { return !c.pass; })[0];
    return (state.totalMs !== null ? state.totalMs + 'ms' : '') + ' · ' + (f ? CHECK_WORD[f.name] : 'FAILED');
  }
  var parts = [];
  if (state.totalMs !== null) parts.push(state.totalMs + 'ms');
  if (u && u.inputTokens !== null && u.outputTokens !== null && (u.inputTokens || u.outputTokens))
    parts.push(u.inputTokens + '/' + u.outputTokens + ' TOK');
  if (u) parts.push(u.steps + (u.steps === 1 ? ' STEP' : ' STEPS'));
  return parts.join(' · ');
}
function phaseWords(phase) { return phase.replace(/_/g, ' '); }

/* The waterfall is a view of the run's own events, not a block. */
function waterfall(events) {
  var calls = {}, rows = [];
  events.forEach(function (e) {
    if (e.type === 'tool-call') calls[e.callId] = { callId:e.callId, nodeSlug:e.nodeSlug, tool:e.tool, startMs:e.atMs, durationMs:null, endMs:null, state:'open' };
    else if ((e.type === 'tool-result' || e.type === 'tool-error') && calls[e.callId]) {
      var c = calls[e.callId];
      c.endMs = e.atMs; c.durationMs = e.type === 'tool-result' ? e.durationMs : null;
      c.state = e.type === 'tool-result' ? 'done' : 'error';
      c.summary = e.summary || e.message;
    }
  });
  for (var k in calls) rows.push(calls[k]);
  rows.sort(function (a, b) { return a.startMs - b.startMs; });
  return rows;
}
