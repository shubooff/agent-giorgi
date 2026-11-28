
/* ===================================================================
   View. Builds the world, the timeline, the dock and the stage.
   =================================================================== */
var $ = function (id) { return document.getElementById(id); };
var esc = function (s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); };
var root = $('root'), shell = $('shell'), stage = $('stage'), worldEl = $('world');

worldEl.style.setProperty('--ww', WORLD.w);
worldEl.style.setProperty('--wh', WORLD.h);

var svg = $('world-edges');
svg.setAttribute('viewBox', '0 0 ' + WORLD.w + ' ' + WORLD.h);
var packetsEl = $('world-packets'), nodesEl = $('world-nodes'), zonesEl = $('world-zones');
var edgeEl = {}, packetEl = {}, pathEl = {};

/* -- zones: four corner brackets and a mono label -------------------- */
ZONES.forEach(function (z) {
  var k = 26, g = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  var d = [
    'M', z.x0, z.y0 + k, 'L', z.x0, z.y0, 'L', z.x0 + k, z.y0,
    'M', z.x1 - k, z.y0, 'L', z.x1, z.y0, 'L', z.x1, z.y0 + k,
    'M', z.x1, z.y1 - k, 'L', z.x1, z.y1, 'L', z.x1 - k, z.y1,
    'M', z.x0 + k, z.y1, 'L', z.x0, z.y1, 'L', z.x0, z.y1 - k
  ].join(' ');
  g.setAttribute('class', 'ag-zone'); g.setAttribute('d', d);
  svg.appendChild(g);
  var lab = document.createElement('span');
  lab.className = 'zone-label';
  lab.style.left = z.labelX + 'px'; lab.style.top = z.labelY + 'px';
  lab.textContent = z.label;
  zonesEl.appendChild(lab);
});

LAYOUT.edges.forEach(function (e) {
  var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('class', 'ag-edge');
  p.setAttribute('d', e.d);
  p.setAttribute('data-edge-id', e.id);
  p.setAttribute('data-kind', e.kind === 'memory' ? 'memory' : (e.kind === 'tool' ? 'tool' : 'static'));
  svg.appendChild(p);
  edgeEl[e.id] = p;
  pathEl[e.id] = p;
  if (!e.live) return;
  var dot = document.createElement('span');
  dot.className = 'ag-packet';
  dot.setAttribute('data-kind', e.kind === 'memory' ? 'memory' : (e.kind === 'output' ? 'agent' : 'tool'));
  dot.style.offsetPath = "path('" + e.d + "')";
  packetsEl.appendChild(dot);
  packetEl[e.id] = dot;
});

/* -- node markup ------------------------------------------------------ */
function headRow(n) {
  return '<div class="ag-node__head"><h3 class="ag-node__title">' + esc(n.label) + '</h3></div>' +
         '<span class="ag-mono-uri" data-part="uri">' + esc(n.uri) + '</span>';
}
var nodeEl = {}, telemetryEl = {}, pillEl = null, agentEl = null, approvalEl = null;
var railStepEl = [], ioEl = {}, chipEl = {}, checkEl = {};

LAYOUT.nodes.forEach(function (n) {
  var wrap = document.createElement('div');
  wrap.className = 'node-at';
  wrap.style.setProperty('--x', n.x); wrap.style.setProperty('--y', n.y);
  var art = document.createElement(n.kind === 'chip' || n.kind === 'check' ? 'button' : 'article');
  art.setAttribute('role', 'group');
  art.setAttribute('aria-label', n.uri);
  art.setAttribute('data-node-id', n.slug);
  art.setAttribute('data-kind', n.kind);
  art.tabIndex = 0;

  if (n.kind === 'agent') {
    var box = document.createElement('div'); box.className = 'ag-agent';
    art.className = 'ag-node ag-node--agent';
    art.setAttribute('data-phase', 'IDLE');
    art.innerHTML = '<div class="ag-node__head"><span class="ag-dot" data-part="status-dot"></span>' +
      '<span class="ag-node__uri" data-part="uri">' + esc(n.uri) + '</span></div>' +
      '<div class="ag-node__row"><span class="ag-badge" data-part="role-badge">Sr. Solutions Architect</span></div>' +
      '<span class="ag-pill" data-part="phase-pill">IDLE</span>' +
      '<div class="ag-node__footer" data-part="telemetry" data-telemetry></div>';
    box.appendChild(art);
    var rail = document.createElement('div');
    rail.className = 'ag-rail'; rail.setAttribute('data-part', 'rail'); rail.setAttribute('aria-hidden', 'true');
    rail.innerHTML = RAIL.map(function (r, i) {
      return '<span class="ag-rail__step" data-status="idle">' + r.key + '</span>' +
             (i < RAIL.length - 1 ? '<span class="ag-rail__sep"></span>' : '');
    }).join('');
    box.appendChild(rail);
    wrap.appendChild(box);
    railStepEl = Array.prototype.slice.call(rail.querySelectorAll('.ag-rail__step'));
    agentEl = art; pillEl = art.querySelector('[data-part="phase-pill"]');
  } else if (n.kind === 'memory') {
    art.className = 'ag-node ag-node--memory';
    art.setAttribute('data-status', 'idle');
    art.innerHTML = '<span class="ag-node__accent" data-part="accent"></span>' + headRow(n) +
      '<div class="ag-node__telemetry" data-part="telemetry" data-telemetry></div>';
    wrap.appendChild(art);
  } else if (n.kind === 'chip') {
    art.className = 'ag-itemchip';
    art.setAttribute('data-lit', 'idle');
    art.innerHTML = '<span class="ag-node__accent" data-part="accent"></span>' +
      '<span class="ag-itemchip__id">' + esc(n.itemId) + '</span>' +
      '<span class="ag-itemchip__title">' + esc(n.label) + '</span>';
    wrap.appendChild(art);
    chipEl[n.slug] = art;
  } else if (n.kind === 'tool') {
    var tbox = document.createElement('div'); tbox.className = 'ag-tool';
    tbox.setAttribute('data-status', 'idle');
    art.className = 'ag-node ag-node--tool';
    art.setAttribute('data-status', 'idle');
    art.innerHTML = '<span class="ag-node__accent" data-part="accent"></span>' + headRow(n) +
      '<div class="ag-node__telemetry" data-part="telemetry" data-telemetry></div>';
    tbox.appendChild(art);
    var io = document.createElement('div');
    io.className = 'ag-io'; io.setAttribute('data-part', 'io'); io.setAttribute('aria-hidden', 'true');
    io.innerHTML = '<span class="ag-io__line" data-io="in"><span class="ag-io__key">IN</span><span class="ag-io__val">—</span></span>' +
                   '<span class="ag-io__line" data-io="out"><span class="ag-io__key">OUT</span><span class="ag-io__val">—</span></span>';
    tbox.appendChild(io);
    ioEl[n.slug] = { box:tbox, in:io.querySelector('[data-io="in"]'), out:io.querySelector('[data-io="out"]') };
    if (n.tool === 'contact_dispatch') {
      var panel = document.createElement('div');
      panel.className = 'ag-approval';
      panel.setAttribute('data-part', 'approval-panel');
      panel.setAttribute('aria-hidden', 'true');
      panel.innerHTML = '<button class="ag-btn ag-btn--approve" id="btn-approve" tabindex="-1" disabled>Approve and send</button>' +
                        '<button class="ag-btn ag-btn--deny" id="btn-deny" tabindex="-1">Deny</button>';
      tbox.appendChild(panel);
      approvalEl = panel;
    }
    wrap.appendChild(tbox);
  } else if (n.kind === 'evaluator') {
    art.className = 'ag-node ag-node--eval';
    art.setAttribute('data-status', 'idle');
    art.innerHTML = '<span class="ag-node__accent" data-part="accent"></span>' + headRow(n) +
      '<div class="ag-node__telemetry" data-part="telemetry" data-telemetry></div>';
    wrap.appendChild(art);
  } else if (n.kind === 'check') {
    art.className = 'ag-check';
    art.setAttribute('data-status', 'idle');
    art.innerHTML = '<div class="ag-check__head"><span class="ag-check__name">' + esc(n.label) + '</span>' +
      '<span class="ag-check__mark" data-part="mark">·</span></div>' +
      '<span class="ag-check__detail" data-part="telemetry" data-telemetry></span>';
    wrap.appendChild(art);
    checkEl[n.slug] = art;
  } else {
    var cls = n.kind === 'output' ? 'output' : (n.kind === 'registry' ? 'registry' : 'protocol');
    art.className = 'ag-node ag-node--' + cls;
    art.setAttribute('data-status', 'idle');
    art.innerHTML = '<span class="ag-node__accent" data-part="accent"></span>' + headRow(n) +
      '<div class="ag-node__telemetry" data-part="telemetry" data-telemetry></div>';
    wrap.appendChild(art);
  }
  nodesEl.appendChild(wrap);
  nodeEl[n.slug] = art;
  telemetryEl[n.slug] = art.querySelector('[data-part="telemetry"]');
});

/* -- minimap ---------------------------------------------------------- */
var miniEl = {};
(function buildMinimap() {
  var mm = $('minimap'), sx = parseFloat(getComputedStyle(mm).width) / WORLD.w;
  LAYOUT.nodes.forEach(function (n) {
    var d = document.createElement('div');
    d.className = 'minimap__node';
    d.setAttribute('data-kind', n.kind);
    d.style.left = (n.x * sx) + 'px'; d.style.top = (n.y * sx * 1) + 'px';
    d.style.width = Math.max(2, n.w * sx) + 'px'; d.style.height = Math.max(2, n.h * sx) + 'px';
    mm.appendChild(d);
    miniEl[n.slug] = d;
  });
  mm.dataset.scale = sx;
})();

/* -- the timeline / accessible run log -------------------------------- */
var timelineEl = $('timeline'), stepEl = {};
(function buildTimeline() {
  var order = [AGENT].concat(LAYOUT.nodes.filter(function (n) {
    return n.kind === 'memory' || n.kind === 'tool';
  }).map(function (n) { return n.slug; })).concat(['eval_engineering_standards', 'output_answer']);
  order.forEach(function (slug) {
    var n = NODE[slug];
    var li = document.createElement('li');
    li.className = 'ag-step';
    li.setAttribute('data-kind', n.kind === 'evaluator' ? 'evaluator' : n.kind);
    li.setAttribute('data-status', 'idle');
    li.setAttribute('data-node-id', slug);
    li.innerHTML = '<span class="ag-step__fill"></span><span class="ag-step__dot"></span>' +
      '<div class="ag-label">' + esc(n.label) + '</div>' +
      '<div class="ag-mono-uri">' + esc(n.uri) + '</div>' +
      '<div class="ag-mono-telemetry" data-part="telemetry"></div>';
    timelineEl.appendChild(li);
    stepEl[slug] = li;
  });
})();

/* -- the dock's chips and the MCP tool rows --------------------------- */
var chipsEl = $('chips');
CHIP_ORDER.forEach(function (key) {
  var b = document.createElement('button');
  b.className = 'ag-chip';
  b.setAttribute('data-chip-id', key);
  b.textContent = RUNS[key].chip;
  chipsEl.appendChild(b);
});
$('mcp-tools').innerHTML = TOOLS.filter(function (t) { return t.tool !== 'contact_dispatch'; })
  .map(function (t) { return '<tr><td>' + esc(t.tool) + '</td><td>' + esc(t.input) + '</td><td>' + esc(t.output) + '</td></tr>'; }).join('');

/* -- block renderers --------------------------------------------------- */
function tag(sample) { return sample ? '<span class="ag-tag">Sample</span>' : ''; }
function readBtn(kind, id) { return '<button class="ag-btn ag-btn--primary" data-read="' + kind + ':' + id + '">Read</button>'; }

function renderAdrCard(b) {
  var html = '<div class="ag-card" data-region="block-adr">' + tag(b.sample);
  b.adrs.forEach(function (a, i) {
    var gid = b.id + '-' + a.id;
    html += '<div style="display:flex;flex-direction:column;gap:var(--space-3)">' +
      '<span class="ag-cite">' + esc(a.id) + ' · ' + esc(a.date) + ' · ' + esc(a.status) + '</span>' +
      '<h3 class="ag-title">' + esc(a.title) + '</h3>' +
      '<p class="ag-body ag-muted">' + esc(a.context) + '</p>' +
      '<div class="ag-tabs" role="tablist" aria-label="' + esc(a.title) + ' variants" style="align-self:flex-start" data-adr="' + esc(gid) + '">' +
        '<button class="ag-tab" role="tab" id="' + gid + '-t-naive" aria-controls="' + gid + '-p-naive" aria-selected="' + (b.defaultVariant === 'naive') + '" data-variant="naive" tabindex="' + (b.defaultVariant === 'naive' ? '0' : '-1') + '">Naive</button>' +
        '<button class="ag-tab" role="tab" id="' + gid + '-t-enterprise" aria-controls="' + gid + '-p-enterprise" aria-selected="' + (b.defaultVariant === 'enterprise') + '" data-variant="enterprise" tabindex="' + (b.defaultVariant === 'enterprise' ? '0' : '-1') + '">Enterprise</button>' +
      '</div>';
    ['naive', 'enterprise'].forEach(function (v) {
      var d = a[v];
      html += '<div class="adr-tabpanel" role="tabpanel" id="' + gid + '-p-' + v + '" aria-labelledby="' + gid + '-t-' + v + '"' +
        (b.defaultVariant === v ? '' : ' hidden') + '>' +
        '<p class="ag-body">' + esc(d.summary) + '</p>' +
        '<ul class="ag-body ag-muted" style="margin:0;padding-left:var(--space-5);display:flex;flex-direction:column;gap:var(--space-1)">' +
          d.bullets.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<span class="ag-mono-telemetry">COST · ' + esc(d.cost) + '</span></div>';
    });
    html += '<div><span class="ag-mono-badge ag-muted">Consequences</span>' +
      '<ul class="ag-body ag-muted" style="margin:var(--space-2) 0 0;padding-left:var(--space-5);display:flex;flex-direction:column;gap:var(--space-1)">' +
      a.consequences.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '<div>' + readBtn('adr', a.id) + '</div></div>';
    if (i < b.adrs.length - 1) html += '<div style="height:1px;background:var(--color-border-subtle)"></div>';
  });
  return html + '</div>';
}

function renderStackMatrix(b) {
  var html = '<div class="ag-card" data-region="block-stack">' + tag(b.sample) +
    '<h3 class="ag-title">Stack</h3><table class="ag-table">' +
    '<thead><tr><th>Layer</th><th>Choice</th><th>Depth</th><th>Why</th></tr></thead>';
  b.categories.forEach(function (cat) {
    var rows = b.rows.filter(function (r) { return r.category === cat; });
    if (!rows.length) return;
    html += '<tbody>';
    rows.forEach(function (r, i) {
      html += '<tr><td>' + (i === 0 ? '<span class="ag-mono-badge ag-muted">' + esc(cat) + '</span>' : '') + '</td>' +
        '<td>' + esc(r.name) + '<br><span class="ag-mono-telemetry">since ' + esc(r.since) + '</span></td>' +
        '<td><span class="ag-mono-badge">' + esc(r.depth) + '</span></td><td>' + esc(r.note) + '</td></tr>';
    });
    html += '</tbody>';
  });
  return html + '</table></div>';
}

function renderTopologyCard(b) {
  var html = '<div class="ag-card" data-region="block-topology">' + tag(b.sample) +
    '<h3 class="ag-title">' + esc(b.cluster.label) + '</h3>' +
    '<span class="ag-mono-uri">memory://' + esc(b.cluster.id) + '</span>' +
    '<p class="ag-body ag-muted">' + esc(b.cluster.caption) + '</p><div class="topo topo__spine">';
  b.items.forEach(function (it) {
    html += '<div class="topo__row"><span class="ag-mono-badge ag-muted" style="width:76px;flex:none">' + esc(it.kind) + '</span>' +
            '<span class="ag-label">' + esc(it.title) + '</span>' +
            '<span class="ag-cite" style="margin-left:auto">' + esc(it.id) + '</span></div>';
  });
  return html + '</div><span class="ag-mono-telemetry">' + b.items.length + ' items · ' + b.durationMs + 'ms</span></div>';
}

function renderRepoCard(b) {
  var html = '<div class="ag-card" data-region="block-repo">' + tag(b.sample) + '<h3 class="ag-title">Repositories</h3>';
  b.repos.forEach(function (r) {
    html += '<div style="display:flex;flex-direction:column;gap:var(--space-1);padding-top:var(--space-2);border-top:1px solid var(--color-border-subtle)">' +
      '<span class="ag-label">' + esc(r.name) + '</span>' +
      (r.description ? '<span class="ag-body ag-muted">' + esc(r.description) + '</span>' : '') +
      '<span class="ag-mono-telemetry">' + (r.language ? esc(r.language) + ' · ' : '') + r.stars + ' stars · pushed ' + esc(r.pushedAt) + '</span></div>';
  });
  return html + '<span class="ag-mono-telemetry">cached ' + esc(b.fetchedAt) + '</span></div>';
}

/* new: a hairline sequence diagram */
function renderSequence(b) {
  var laneW = 118, top = 34, gap = 42, h = top + b.steps.length * gap + 20;
  var w = b.lanes.length * laneW;
  var s = '<svg class="seq" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(b.title) + '">';
  b.lanes.forEach(function (l, i) {
    var x = i * laneW + laneW / 2;
    s += '<text class="lanehead" x="' + x + '" y="12" text-anchor="middle">' + esc(l) + '</text>' +
         '<line class="lane" x1="' + x + '" y1="20" x2="' + x + '" y2="' + (h - 8) + '"/>';
  });
  b.steps.forEach(function (st, i) {
    var y = top + i * gap + 16;
    var x1 = st.from * laneW + laneW / 2, x2 = st.to * laneW + laneW / 2;
    var dir = x2 > x1 ? 1 : -1;
    s += '<line class="arrow" x1="' + x1 + '" y1="' + y + '" x2="' + (x2 - dir * 5) + '" y2="' + y + '"/>' +
         '<path class="head" d="M ' + x2 + ' ' + y + ' l ' + (-dir * 6) + ' -3.5 l 0 7 z"/>' +
         '<text x="' + ((x1 + x2) / 2) + '" y="' + (y - 7) + '" text-anchor="middle">' + esc(st.label) + '</text>';
  });
  return '<div class="ag-card" data-region="block-sequence">' + tag(b.sample) +
    '<h3 class="ag-title">' + esc(b.title) + '</h3><div style="overflow-x:auto">' + s + '</svg></div></div>';
}

/* new: side-by-side code */
function renderCodeCompare(b) {
  return '<div class="ag-card" data-region="block-code">' + tag(b.sample) +
    '<h3 class="ag-title">' + esc(b.title) + '</h3><div class="codecols">' +
    '<div class="codecol"><span class="ag-mono-badge ag-muted">' + esc(b.naiveLabel) + '</span>' +
      '<pre class="ag-code">' + esc(b.naive) + '</pre></div>' +
    '<div class="codecol"><span class="ag-mono-badge ag-muted">' + esc(b.enterpriseLabel) + '</span>' +
      '<pre class="ag-code">' + esc(b.enterprise) + '</pre></div></div></div>';
}

/* new: the run waterfall, every bar from an event's own fields */
function renderWaterfall(events, totalMs) {
  var rows = waterfall(events);
  if (!rows.length || !totalMs) return '';
  var html = '<div class="ag-card" data-region="block-waterfall"><h3 class="ag-title">Run waterfall</h3>' +
    '<span class="ag-mono-telemetry">One bar per tool call, placed and sized by the events’ own offsets.</span><div class="wf">';
  rows.forEach(function (r) {
    var end = r.endMs === null ? r.startMs : r.endMs;
    var left = (r.startMs / totalMs) * 100, width = Math.max(0.6, ((end - r.startMs) / totalMs) * 100);
    html += '<div class="wf__row"><span class="ag-mono-telemetry">' + esc(NODE[r.nodeSlug] ? NODE[r.nodeSlug].label : r.nodeSlug) + '</span>' +
      '<div class="wf__track"><div class="wf__bar" data-kind="' + (NODE[r.nodeSlug] && NODE[r.nodeSlug].kind === 'memory' ? 'memory' : 'tool') + '" data-state="' + r.state + '"' +
      ' style="left:' + left.toFixed(2) + '%;width:' + width.toFixed(2) + '%"></div></div></div>' +
      '<div class="wf__row"><span></span><span class="ag-mono-telemetry">' + esc(r.tool) + ' · call +' + r.startMs + 'ms · result +' + end + 'ms' +
      (r.durationMs !== null ? ' · ' + r.durationMs + 'ms measured' : '') + '</span></div>';
  });
  return html + '</div><div class="wf__axis"><span>0ms</span><span>' + totalMs + 'ms</span></div></div>';
}

function renderContactCard(b) {
  var d = b.draft || { name:'', email:'', message:'' };
  var html = '<div class="ag-card" data-region="block-contact"><h3 class="ag-title">Contact Giorgi</h3>';
  if (b.state === 'sent') return html + '<div class="ag-status-line ag-status-line--ok">' + esc(b.message || 'Sent.') + '</div></div>';
  if (b.state === 'failed') html += '<div class="ag-status-line ag-status-line--error" id="contact-err">' + ICON_TRI + esc(b.message || 'Could not send. Try again in a minute.') + '</div>';
  if (b.state === 'denied') html += '<div class="ag-status-line ag-muted">Denied. Nothing was sent; the draft is still here.</div>';
  var ro = b.state === 'awaiting-approval' ? ' readonly' : '';
  html += '<div class="ag-field"><label for="cf-name">Name</label><input id="cf-name" value="' + esc(d.name) + '"' + ro + '></div>' +
    '<div class="ag-field"><label for="cf-email">Email</label><input id="cf-email" type="email" value="' + esc(d.email) + '"' + ro + '></div>' +
    '<div class="ag-field"><label for="cf-msg">Message</label><textarea id="cf-msg" rows="4"' + ro + '>' + esc(d.message) + '</textarea></div>' +
    '<div style="display:flex;align-items:center;gap:var(--space-3);flex-wrap:wrap">' +
    '<button class="ag-btn ag-btn--approve" id="stage-approve" style="flex:none;padding:0 var(--space-4)"' +
      (b.state === 'failed' ? ' aria-describedby="contact-err"' : '') + ' disabled>Approve and send</button>' +
    '<button class="ag-btn ag-btn--deny" id="stage-deny" style="flex:none;padding:0 var(--space-4)">Deny</button>' +
    '<span class="ag-mono-telemetry" id="contact-hint">Nothing is sent until you approve it.</span></div></div>';
  return html;
}

function renderBlock(b) {
  if (b.block === 'adr-card') return renderAdrCard(b);
  if (b.block === 'stack-matrix') return renderStackMatrix(b);
  if (b.block === 'topology-card') return renderTopologyCard(b);
  if (b.block === 'repo-card') return renderRepoCard(b);
  if (b.block === 'contact-card') return renderContactCard(b);
  if (b.block === 'sequence-diagram') return renderSequence(b);
  if (b.block === 'code-compare') return renderCodeCompare(b);
  return '';
}
