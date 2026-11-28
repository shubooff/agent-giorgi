
<script>
"use strict";
/* ===================================================================
   agent://giorgi-shubitidze — interactive prototype, v2.
   Event-driven: events[] -> reduce(state, event) -> data-* attributes.
   A camera reads state.focus, which the reducer derives from events.
   =================================================================== */

var TOKENS = {
  duration: { fast:120, pill:180, status:300, dim:300, packet:650, evalFlash:480, graphShift:700,
              heartbeat:1400, stageSettleCap:1000, camera:700, cameraSettleCap:1800,
              hold:420, stagger:110, peekDelay:260 },
  delay:    { none:0, afterPill:180, afterStatus:300, afterPacket:650, afterEvalFlash:480, afterHold:420 },
  spring:   { stiffness:320, damping:28, mass:0.8 },
  /* critically damped (damping = 2*sqrt(stiffness*mass)): no overshoot,
     settles inside duration-camera-settle-cap */
  /* The manual camera spring: critically damped, settles inside its own cap.
     w0 = 12.25 rad/s -> ~540ms (audit item 5). */
  springCamera: { stiffness:150, damping:24.4949, mass:1 },
  heartbeat:{ min:6000, max:8000 },
  size:     { stageW:520, nodeAgentW:280, nodeAgentH:140, agentRailH:36,
              nodeMemoryW:220, nodeMemoryH:84, nodeChipW:168, nodeChipH:40,
              nodeToolW:210, nodeToolH:80, toolIoH:34, contactPanelH:48,
              nodeEvalW:240, nodeEvalH:80, nodeCheckW:150, nodeCheckH:56,
              nodeOutputW:240, nodeOutputH:84, nodeRegistryW:240, nodeRegistryH:72,
              nodeProtocolW:240, nodeProtocolH:72 },
  camera:   { minScale:0.45, maxScale:1.25, padding:16,
              anchorYFraction:0.5,       /* the agent's body centre, in the free area above the dock */
              zoomStepMin:0.12,          /* a change under 12% is not worth making */
              maxZoomStepsPerRun:3 },
  gapCapMs: 1200,
  recordedAt: '2026-11-29'
};
var CSS_DURATION_KEYS = ['fast','pill','status','dim','packet','eval-flash','graph-shift','heartbeat','camera','hold','stagger'];
var BASE_DURATIONS = { 'fast':120,'pill':180,'status':300,'dim':300,'packet':650,'eval-flash':480,
                       'graph-shift':700,'heartbeat':1400,'camera':700,'hold':420,'stagger':110 };

var ICON_HAND = '<svg class="ag-icon" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 6.5V3a.9.9 0 0 1 1.8 0v2.5V2a.9.9 0 0 1 1.8 0v3.5V2.8a.9.9 0 0 1 1.8 0V8a3 3 0 0 1-3 3H5.6a2.5 2.5 0 0 1-2-1L1.8 7.5a.9.9 0 0 1 1.4-1.1z"/></svg>';
var ICON_TRI  = '<svg class="ag-icon" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.5 11 10.5H1zM6 5v2.5M6 9v.1"/></svg>';

var WORLD = { w:1600, h:1050 };
var AGENT = 'agent_giorgi';
var AGENT_AT = { x:700, y:520 };
var TOOL_NODE_COUNT = 4;

/* -- content items (every one sample: true, D-016) ------------------- */
var ITEMS = {
  'adr-001': { id:'adr-001', kind:'adr', short:'Cache invalidation', title:'Tag-based cache invalidation' },
  'adr-002': { id:'adr-002', kind:'adr', short:'Idempotent orders', title:'Idempotent order placement' },
  'case-checkout': { id:'case-checkout', kind:'case-study', short:'Checkout at peak', title:'Checkout at peak' },
  'adr-005': { id:'adr-005', kind:'adr', short:'Contracts at the seam', title:'Contracts at the seam' },
  'case-platform': { id:'case-platform', kind:'case-study', short:'Platform migration', title:'Platform migration' },
  'stack-pg': { id:'stack-pg', kind:'stack', short:'PostgreSQL', title:'PostgreSQL' },
  'adr-003': { id:'adr-003', kind:'adr', short:'Pure tool functions', title:'Tools are pure functions over a validated registry' },
  'adr-004': { id:'adr-004', kind:'adr', short:'Human in the loop', title:'Nothing sends without a human in the loop' },
  'case-harness': { id:'case-harness', kind:'case-study', short:'Scored agent harness', title:'An agent harness with four scored checks' },
  'stack-aisdk': { id:'stack-aisdk', kind:'stack', short:'AI SDK + Claude', title:'AI SDK + Claude' }
};

var CLUSTERS = [
  { slug:'memory_enterprise_ecommerce',   uri:'memory://enterprise-ecommerce',   label:'Enterprise e-commerce',
    caption:'Caching, checkout and the decisions behind them.',
    dx:-300, dy:-190, items:['adr-001','adr-002','case-checkout'] },
  { slug:'memory_solutions_architecture', uri:'memory://solutions-architecture', label:'Solutions architecture',
    caption:'Seams, contracts and the migrations that proved them.',
    dx:-300, dy:0, items:['adr-005','case-platform','stack-pg'] },
  { slug:'memory_ai_harnesses',           uri:'memory://ai-harnesses',           label:'AI harnesses',
    caption:'Tool contracts, approval and scoring.',
    dx:-300, dy:190, items:['adr-003','adr-004','case-harness','stack-aisdk'] }
];

var TOOLS = [
  { slug:'tool_nextjs_stack',     uri:'tool://nextjs-stack',     label:'Next.js stack',    tool:'get_stack',
    dx:360, dy:-220, input:'{ category?, depth? }', output:'{ rows[], categories[], itemCount }',
    about:'Reads the stack matrix out of the content registry. No model, no network.' },
  { slug:'tool_adr_retriever',    uri:'tool://adr-retriever',    label:'ADR retriever',    tool:'search_adrs',
    dx:360, dy:-78, input:'{ query?, tag?, limit=3 }', output:'{ adrs[], itemCount }',
    about:'Case-insensitive substring over title, context and tags. There is no ranking model.' },
  { slug:'tool_github_inspector', uri:'tool://github-inspector', label:'GitHub inspector', tool:'inspect_github',
    dx:360, dy:64, input:'{ repo? }', output:'{ repos[], fetchedAt, itemCount }',
    about:'The one tool with a network call, a token and a cache.' },
  { slug:'tool_contact_dispatch', uri:'tool://contact-dispatch', label:'Contact dispatch', tool:'contact_dispatch',
    dx:360, dy:210, input:'ContactDraft', output:'{ draft, approvalId }',
    about:'Never sends. It validates a draft and stops; a human presses APPROVE and the browser posts it. Not exposed over MCP.' }
];

var CHECKS = [
  { slug:'check_schema',     name:'schema',     label:'Schema',     about:'Each block is parsed against its own schema before the stage may draw it.' },
  { slug:'check_grounding',  name:'grounding',  label:'Grounding',  about:'Every content id the answer cites must appear in a tool result of this run.' },
  { slug:'check_tool_use',   name:'tool-use',   label:'Tool use',   about:'The answer must follow at least one tool result, not the model alone.' },
  { slug:'check_completion', name:'completion', label:'Completion', about:'The run must have finished for its own reason, with its token counts present.' }
];

var PROTOCOLS = [
  { slug:'proto_mcp',      uri:'mcp://<deployment-origin>/api/mcp', label:'MCP server',
    snippet:'claude mcp add --transport http agent-giorgi https://<deployment-origin>/api/mcp',
    about:'The four read tools over Streamable HTTP. contact_dispatch is not exposed.' },
  { slug:'proto_llms',     uri:'/llms.txt', label:'llms.txt',
    snippet:'curl https://<deployment-origin>/llms.txt',
    about:'Identity, links, every cluster and item by id, the stack. Sample lines end in (SAMPLE).' },
  { slug:'proto_markdown', uri:'Accept: text/markdown', label:'Markdown view',
    snippet:'curl -H "Accept: text/markdown" https://<deployment-origin>/',
    about:'The same page as Markdown, chosen by the request header. The response carries Vary: Accept.' }
];


/* -- the world (layout.ts in the real app: pure, design units) -------
   Every node is a box. An edge leaves and arrives on a box border,
   on whichever pair of sides the two boxes actually face.
   -------------------------------------------------------------------- */
var PLACE = {
  protocolsY: -340, protocolDX: [40, 300, 560],
  registry: { dx:-300, dy:-336 },
  chipDX: -560, chipSpan: 52,
  verdictDX: 45, verdictDY: 190,
  checkRowDY: [286, 366], checkColDX: [-40, 130],
  outputDX: 640,
  zonePad: 34, zoneLabelGap: 20, zoneCorner: 26
};

function layout() {
  var nodes = [], edges = [], S = TOKENS.size, byslug = {};
  function box(slug, kind, cx, cy, w, bodyH, belowH, extra) {
    var h = bodyH + (belowH || 0);
    var n = { slug:slug, kind:kind, cx:cx, cy:cy, w:w, bodyH:bodyH, below:belowH || 0, h:h,
              x:cx - w / 2, y:cy - bodyH / 2 };
    n.l = n.x; n.r = n.x + w; n.t = n.y; n.b = n.y + h;
    n.mx = cx; n.my = n.t + h / 2;                 // the box's own centre
    if (extra) for (var k in extra) n[k] = extra[k];
    nodes.push(n);
    return n;
  }
  function edge(id, from, to, kind, live) {
    var a = byslug[from], b = byslug[to];
    var dx = b.mx - a.mx, dy = b.my - a.my;
    var sx, sy, ex, ey, c1x, c1y, c2x, c2y;
    var horizontal = Math.abs(dx) / ((a.w + b.w) / 2) >= Math.abs(dy) / ((a.h + b.h) / 2);
    if (horizontal) {
      var hdir = dx >= 0 ? 1 : -1;
      sx = hdir > 0 ? a.r : a.l;
      sy = Math.max(a.t + 16, Math.min(a.b - 16, a.my + dy * 0.15));
      ex = hdir > 0 ? b.l : b.r; ey = b.my;
      var ch = Math.min(150, Math.max(40, Math.abs(ex - sx) * 0.55));
      c1x = sx + hdir * ch; c1y = sy; c2x = ex - hdir * ch; c2y = ey;
    } else {
      var vdir = dy >= 0 ? 1 : -1;
      sy = vdir > 0 ? a.b : a.t;
      sx = Math.max(a.l + 16, Math.min(a.r - 16, a.mx + dx * 0.15));
      ey = vdir > 0 ? b.t : b.b; ex = b.mx;
      var cv = Math.min(150, Math.max(40, Math.abs(ey - sy) * 0.55));
      c1x = sx; c1y = sy + vdir * cv; c2x = ex; c2y = ey - vdir * cv;
    }
    edges.push({ id:id, from:from, to:to, kind:kind, live:!!live,
      d:'M ' + r1(sx) + ' ' + r1(sy) + ' C ' + r1(c1x) + ' ' + r1(c1y) + ', ' +
        r1(c2x) + ' ' + r1(c2y) + ', ' + r1(ex) + ' ' + r1(ey),
      from_pt:{ x:r1(sx), y:r1(sy) }, to_pt:{ x:r1(ex), y:r1(ey) } });
  }

  box(AGENT, 'agent', AGENT_AT.x, AGENT_AT.y, S.nodeAgentW, S.nodeAgentH, S.agentRailH,
      { uri:'agent://giorgi-shubitidze', label:'Giorgi Shubitidze', zone:'agent' });
  CLUSTERS.forEach(function (c) {
    box(c.slug, 'memory', AGENT_AT.x + c.dx, AGENT_AT.y + c.dy, S.nodeMemoryW, S.nodeMemoryH, 0,
        { uri:c.uri, label:c.label, items:c.items, caption:c.caption, zone:'memory' });
  });
  CLUSTERS.forEach(function (c) {
    var cy = AGENT_AT.y + c.dy, n = c.items.length;
    c.items.forEach(function (id, i) {
      box('chip_' + id.replace(/-/g, '_'), 'chip', AGENT_AT.x + PLACE.chipDX, cy + (i - (n - 1) / 2) * PLACE.chipSpan,
          S.nodeChipW, S.nodeChipH, 0,
          { itemId:id, label:ITEMS[id].short, uri:ITEMS[id].kind + '://' + id, cluster:c.slug, zone:'memory' });
    });
  });
  TOOLS.forEach(function (t) {
    box(t.slug, 'tool', AGENT_AT.x + t.dx, AGENT_AT.y + t.dy, S.nodeToolW, S.nodeToolH,
        S.toolIoH + (t.tool === 'contact_dispatch' ? S.contactPanelH : 0),
        { uri:t.uri, label:t.label, tool:t.tool, inputSig:t.input, outputSig:t.output, about:t.about, zone:'tools' });
  });
  box('eval_engineering_standards', 'evaluator', AGENT_AT.x + PLACE.verdictDX, AGENT_AT.y + PLACE.verdictDY, S.nodeEvalW, S.nodeEvalH, 0,
      { uri:'eval://engineering-standards', label:'Engineering standards', zone:'evaluator' });
  /* two columns of two: a four-wide row cannot clear the memory and tool
     columns once the world is compact enough for the camera to hold still. */
  CHECKS.forEach(function (c, i) {
    box(c.slug, 'check', AGENT_AT.x + PLACE.checkColDX[i % 2], AGENT_AT.y + PLACE.checkRowDY[i < 2 ? 0 : 1],
        S.nodeCheckW, S.nodeCheckH, 0,
        { label:c.label, checkName:c.name, about:c.about, uri:'check://' + c.name, zone:'evaluator' });
  });
  box('output_answer', 'output', AGENT_AT.x + PLACE.outputDX, AGENT_AT.y, S.nodeOutputW, S.nodeOutputH, 0,
      { uri:'artifact://answer', label:'Answer', zone:'output' });
  box('registry_content', 'registry', AGENT_AT.x + PLACE.registry.dx, AGENT_AT.y + PLACE.registry.dy, S.nodeRegistryW, S.nodeRegistryH, 0,
      { uri:'registry://content', label:'Content registry', zone:'registry' });
  PROTOCOLS.forEach(function (p, i) {
    box(p.slug, 'protocol', AGENT_AT.x + PLACE.protocolDX[i], AGENT_AT.y + PLACE.protocolsY,
        S.nodeProtocolW, S.nodeProtocolH, 0,
        { uri:p.uri, label:p.label, snippet:p.snippet, about:p.about, zone:'protocols' });
  });

  nodes.forEach(function (n) { byslug[n.slug] = n; });

  CLUSTERS.forEach(function (c) {
    edge(c.slug, AGENT, c.slug, 'memory', true);
    c.items.forEach(function (id) { edge('chip_' + id, c.slug, 'chip_' + id.replace(/-/g, '_'), 'memory', false); });
    edge('reg_' + c.slug, 'registry_content', c.slug, 'static', false);
  });
  TOOLS.forEach(function (t) { edge(t.slug, AGENT, t.slug, 'tool', true); });
  edge('eval_engineering_standards', AGENT, 'eval_engineering_standards', 'eval', false);
  CHECKS.forEach(function (c) { edge('e_' + c.slug, c.slug, 'eval_engineering_standards', 'eval', false); });
  edge('output_answer', AGENT, 'output_answer', 'output', true);
  PROTOCOLS.forEach(function (p) { edge('p_' + p.slug, 'registry_content', p.slug, 'static', false); });

  return { nodes:nodes, edges:edges, byslug:byslug, world:WORLD };
}
function r1(n) { return Math.round(n * 10) / 10; }
var LAYOUT = layout();
var NODE = LAYOUT.byslug;

/* Zones are computed from the nodes they hold, so a bracket can never be
   out of date with the layout. */
var ZONE_LABELS = { memory:'memory://', registry:'registry://content', protocols:'protocols',
                    agent:'agent://', tools:'tool://', evaluator:'eval://', output:'artifact://' };
var ZONES = (function () {
  var byZone = {};
  LAYOUT.nodes.forEach(function (n) {
    var z = byZone[n.zone] || (byZone[n.zone] = { key:n.zone, label:ZONE_LABELS[n.zone],
      x0:1e9, y0:1e9, x1:-1e9, y1:-1e9 });
    z.x0 = Math.min(z.x0, n.l); z.y0 = Math.min(z.y0, n.t);
    z.x1 = Math.max(z.x1, n.r); z.y1 = Math.max(z.y1, n.b);
  });
  var zs = Object.keys(byZone).map(function (k) {
    var z = byZone[k], p = PLACE.zonePad;
    return { key:k, label:z.label, x0:z.x0 - p, y0:z.y0 - p, x1:z.x1 + p, y1:z.y1 + p };
  });
  /* A zone label sits inside the top-left corner, in the bracket's own
     padding band, so it can never land on a node. */
  zs.forEach(function (z) { z.labelY = z.y0 + 4; z.labelX = z.x0 + 8; });
  return zs;
})();

/* The bounding box of all content: what the overview camera frames. */
var CONTENT_BOX = (function () {
  var b = { x0:1e9, y0:1e9, x1:-1e9, y1:-1e9 };
  ZONES.forEach(function (z) {
    b.x0 = Math.min(b.x0, z.x0); b.y0 = Math.min(b.y0, z.y0 - PLACE.zoneLabelGap - 12);
    b.x1 = Math.max(b.x1, z.x1); b.y1 = Math.max(b.y1, z.y1);
  });
  return b;
})();
