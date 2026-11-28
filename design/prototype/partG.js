
/* ===================================================================
   Explore: inspecting a node, the reading view, the palette, the intro.
   =================================================================== */
var inspecting = null;

function inspectHtml(n) {
  var h = '';
  if (n.kind === 'memory') {
    h += '<p class="ag-body ag-muted">' + esc(n.caption) + '</p><div class="ag-card"><h3 class="ag-title">Items</h3>';
    n.items.forEach(function (id) {
      var it = ITEMS[id];
      h += '<div class="inspect-row"><span class="ag-mono-badge ag-muted inspect-row__kind">' + esc(it.kind) + '</span>' +
        '<button class="ag-chip" data-inspect="chip_' + id.replace(/-/g, '_') + '">' + esc(it.title) + '</button>' +
        '<span class="ag-cite inspect-row__id">' + esc(id) + '</span></div>';
    });
    h += '</div>';
  } else if (n.kind === 'chip') {
    var it = ITEMS[n.itemId];
    if (ADRS[n.itemId]) {
      h += renderAdrCard({ block:'adr-card', id:'inspect-' + n.itemId, sourceIds:[n.itemId], sample:true,
        adrs:[ADRS[n.itemId]], defaultVariant:'naive' });
    } else if (CASES[n.itemId]) {
      var c = CASES[n.itemId];
      h += '<div class="ag-card"><span class="ag-tag">Sample</span><span class="ag-cite">' + esc(c.id) + '</span>' +
        '<h3 class="ag-title">' + esc(c.title) + '</h3>' +
        '<p class="ag-body ag-muted">' + esc(c.problem) + '</p>' +
        '<p class="ag-body">' + esc(c.outcome) + '</p><div>' + readBtn('case', c.id) + '</div></div>';
    } else {
      var row = STACK_ROWS.filter(function (r) { return r.id === n.itemId; })[0];
      h += '<div class="ag-card"><span class="ag-tag">Sample</span><h3 class="ag-title">' + esc(it.title) + '</h3>' +
        (row ? '<p class="ag-body ag-muted">' + esc(row.note) + '</p><span class="ag-mono-telemetry">' +
          esc(row.category) + ' · ' + esc(row.depth) + ' · since ' + esc(row.since) + '</span>' : '') + '</div>';
    }
  } else if (n.kind === 'tool') {
    var st = state.nodes[n.slug], io = state.io[n.slug];
    h += '<div class="ag-card"><h3 class="ag-title">' + esc(n.label) + '</h3>' +
      '<p class="ag-body ag-muted">' + esc(n.about) + '</p>' +
      '<table class="ag-table"><tbody>' +
      '<tr><td>name</td><td>' + esc(n.tool) + '</td></tr>' +
      '<tr><td>input</td><td>' + esc(n.inputSig) + '</td></tr>' +
      '<tr><td>output</td><td>' + esc(n.outputSig) + '</td></tr>' +
      '<tr><td>status</td><td>' + esc(st.status) + '</td></tr></tbody></table>' +
      '<span class="ag-mono-badge ag-muted">Last call in this run</span>' +
      '<pre class="ag-code">' + esc('IN  ' + (io.in || '—') + '\nOUT ' + (io.out || '—')) + '</pre></div>';
  } else if (n.kind === 'check') {
    var cs = state.checks[n.slug];
    h += '<div class="ag-card"><h3 class="ag-title">' + esc(n.label) + '</h3>' +
      '<p class="ag-body ag-muted">' + esc(n.about) + '</p>' +
      '<span class="ag-mono-telemetry">' + (cs.status === 'idle' ? 'Not run yet.' :
        (cs.status === 'pass' ? '✓ ' : '✗ ') + esc(cs.detail)) + '</span></div>';
  } else if (n.kind === 'protocol') {
    h += '<div class="ag-card"><h3 class="ag-title">' + esc(n.label) + '</h3>' +
      '<p class="ag-body ag-muted">' + esc(n.about) + '</p>' +
      '<pre class="ag-code" id="inspect-snippet">' + esc(n.snippet) + '</pre>' +
      '<div><button class="ag-btn ag-btn--primary" data-copy="inspect-snippet">Copy</button></div></div>';
  } else if (n.kind === 'registry') {
    h += '<div class="ag-card"><h3 class="ag-title">Content registry</h3>' +
      '<p class="ag-body ag-muted">One validated source. The page, the résumé, the Markdown view, llms.txt and the MCP tools all read it, so a human and a machine never see different content.</p>' +
      '<table class="ag-table"><thead><tr><th>Cluster</th><th>Items</th></tr></thead><tbody>' +
      CLUSTERS.map(function (c) { return '<tr><td>' + esc(c.uri) + '</td><td>' + c.items.length + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  } else if (n.kind === 'evaluator') {
    h += '<div class="ag-card"><h3 class="ag-title">Engineering standards</h3>' +
      '<p class="ag-body ag-muted">Four checks, none of which reads the prose. Each compares the answer with the run that produced it.</p>' +
      '<table class="ag-table"><tbody>' + CHECKS.map(function (c) {
        var cs2 = state.checks[c.slug];
        return '<tr><td>' + esc(c.label) + '</td><td>' + (cs2.status === 'idle' ? '—' : (cs2.status === 'pass' ? '✓' : '✗')) +
               '</td><td>' + esc(cs2.detail || c.about) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  } else if (n.kind === 'output') {
    h += '<div class="ag-card"><h3 class="ag-title">Answer</h3>' +
      '<p class="ag-body ag-muted">Every block the run produced arrives here before the stage draws it.</p>' +
      '<span class="ag-mono-telemetry">' + state.output.count +
      (state.output.count === 1 ? ' block in this run' : ' blocks in this run') + '</span></div>';
  } else {
    h += '<div class="ag-card"><h3 class="ag-title">Giorgi Shubitidze</h3>' +
      '<p class="ag-body ag-muted">Senior solutions architect. Enterprise e-commerce, platform seams and agent harnesses.</p>' +
      '<span class="ag-mono-telemetry">' + esc(agentFooter(state)) + '</span></div>';
  }
  return h;
}

function inspectNode(slug, trigger) {
  var n = NODE[slug]; if (!n) return;
  inspecting = slug;
  $('stage-heading').textContent = n.label;
  $('stage-badge').textContent = 'Inspect · ' + n.uri;
  var v = $('stage-verdict'); v.textContent = ''; v.removeAttribute('data-verdict');
  $('stage-foot').textContent = 'Nothing ran. This is the registry as it stands.';
  swapStageBody(inspectHtml(n));
  openStage(trigger || null);
  if (!isMobile() && followMode === 'follow') {
    /* inspecting is a deliberate look at one node, so it may translate */
    followPaused = true;
    var n2 = NODE[slug], v = camView(), s2 = clampScale(Math.min((v.w - 240) / Math.max(1, n2.w), (v.h - 240) / Math.max(1, n2.h), 1.1));
    camSetTarget({ x: v.w / 2 - (n2.l + n2.w / 2) * s2, y: v.h * TOKENS.camera.anchorYFraction - (n2.t + n2.h / 2) * s2, z: Math.log(s2) });
  }
  say('Inspecting ' + n.uri);
}

/* -- reading view --------------------------------------------------------- */
var readingOpen = false, readingSpringRaf = null, readingPos = 1;
function readingTransform(x) {
  readingPos = x;
  $('reading').style.transform = isMobile() ? 'translateY(' + (x * 100) + '%)' : 'translateX(' + (x * 100) + '%)';
}
function readingSpringTo(to, done) {
  if (readingSpringRaf) cancelAnimationFrame(readingSpringRaf);
  var k = TOKENS.spring.stiffness, c = TOKENS.spring.damping, m = TOKENS.spring.mass;
  var x = readingPos, v = 0, last = performance.now(), t0 = last;
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 1 / 30) * speed; last = now;
    var steps = Math.max(1, Math.ceil(dt / 0.002)), h = dt / steps, i;
    for (i = 0; i < steps; i++) { v += ((-k * (x - to) - c * v) / m) * h; x += v * h; }
    readingTransform(x);
    if ((Math.abs(x - to) < 0.0008 && Math.abs(v) < 0.02) || now - t0 > TOKENS.duration.stageSettleCap / speed * 1.5) {
      readingTransform(to); readingSpringRaf = null; done && done(); return;
    }
    readingSpringRaf = requestAnimationFrame(frame);
  }
  readingSpringRaf = requestAnimationFrame(frame);
}
function openReading(kind, id) {
  var src = kind === 'adr' ? ADRS[id] : CASES[id];
  if (!src || !src.reading) return;
  var r = src.reading;
  var h = '<div class="reading__top"><span class="ag-cite">' + esc(id) + ' · ' + esc(kind) + '</span>' +
    '<button class="stage__close" id="reading-close" aria-label="Close reading view">✕</button></div>' +
    '<h2 class="ag-display" id="reading-heading" tabindex="-1">' + esc(src.title) + '</h2>' +
    '<p class="reading__lede">' + esc(r.lede) + '</p>' +
    '<figure class="reading__fig"><svg viewBox="0 0 640 150" role="img" aria-label="Architecture sketch">' +
      '<rect x="8" y="46" width="130" height="58" rx="8"/><rect x="178" y="46" width="130" height="58" rx="8"/>' +
      '<rect x="348" y="46" width="150" height="58" rx="8"/><rect x="538" y="46" width="94" height="58" rx="8"/>' +
      '<line x1="138" y1="75" x2="178" y2="75"/><line x1="308" y1="75" x2="348" y2="75"/><line x1="498" y1="75" x2="538" y2="75"/>' +
      '<text x="73" y="79" text-anchor="middle">client</text><text x="243" y="79" text-anchor="middle">edge</text>' +
      '<text x="423" y="79" text-anchor="middle">service</text><text x="585" y="79" text-anchor="middle">store</text>' +
    '</svg><figcaption class="ag-mono-telemetry">Sample sketch · the shape the decision applies to.</figcaption></figure>';
  r.sections.forEach(function (s) { h += '<div><h3>' + esc(s.h) + '</h3><p>' + esc(s.p) + '</p></div>'; });
  h += '<div class="figrow">' + r.figures.map(function (f) {
    return '<div class="fig"><span class="ag-tag">Sample</span><span class="fig__value">' + esc(f.value) + '</span>' +
      '<span class="fig__unit">' + esc(f.unit) + '</span><span class="fig__note">' + esc(f.note) + '</span></div>';
  }).join('') + '</div>';
  $('reading-inner').innerHTML = h;
  var rd = $('reading');
  rd.setAttribute('data-open', 'true'); rd.setAttribute('aria-hidden', 'false');
  shell.setAttribute('data-reading', 'open');
  readingOpen = true;
  if (isReduced()) readingTransform(0); else readingSpringTo(0);
  $('reading-close').onclick = closeReading;
  rd.scrollTop = 0; $('reading-fill').style.transform = 'scaleX(0)';
  rd.onscroll = function () {
    var max = rd.scrollHeight - rd.clientHeight;
    $('reading-fill').style.transform = 'scaleX(' + (max > 0 ? Math.min(1, rd.scrollTop / max) : 0).toFixed(3) + ')';
  };
  setTimeout(function () { var hd = $('reading-heading'); if (hd) hd.focus({ preventScroll:true }); }, 40);
  say('Reading ' + src.title);
}
function closeReading() {
  if (!readingOpen) return;
  readingOpen = false;
  var rd = $('reading');
  rd.setAttribute('aria-hidden', 'true');
  shell.setAttribute('data-reading', 'closed');
  var finish = function () { rd.setAttribute('data-open', 'false'); $('stage-heading').focus({ preventScroll:true }); };
  if (isReduced()) { readingTransform(1); finish(); } else readingSpringTo(1, finish);
}

/* -- command palette -------------------------------------------------------- */
var paletteItems = [], paletteFiltered = [], paletteIndex = 0, paletteOpen = false;
function buildPalette() {
  paletteItems = [];
  CHIP_ORDER.forEach(function (k) { paletteItems.push({ kind:'Run', label:RUNS[k].chip, hint:k, go:function () { playRun(k, null); } }); });
  LAYOUT.nodes.forEach(function (n) {
    paletteItems.push({ kind:'Node', label:n.label, hint:n.uri, go:function () { inspectNode(n.slug, null); } });
  });
  Object.keys(ADRS).forEach(function (id) {
    paletteItems.push({ kind:'Decision', label:ADRS[id].title, hint:id, go:function () { openReading('adr', id); } });
  });
  Object.keys(CASES).forEach(function (id) {
    paletteItems.push({ kind:'Case study', label:CASES[id].title, hint:id, go:function () { openReading('case', id); } });
  });
  [['human','Human UI'], ['trace','Agent trace'], ['mcp','MCP']].forEach(function (m) {
    paletteItems.push({ kind:'Mode', label:m[1], hint:'data-mode=' + m[0], go:function () { selectMode($('tab-' + m[0])); } });
  });
  ['follow','still'].forEach(function (f) {
    paletteItems.push({ kind:'Camera', label:'Camera: ' + f, hint:'camera', go:function () { setFollow(f); } });
  });
  paletteItems.push({ kind:'Camera', label:'Recenter', hint:'camera', go:recenter });
  paletteItems.push({ kind:'Page', label:'Resume', hint:'/resume', go:function () { say('The resume page is not part of this prototype.'); } });
}
function renderPalette() {
  var q = $('palette-input').value.trim().toLowerCase();
  paletteFiltered = paletteItems.filter(function (it) {
    return !q || (it.label + ' ' + it.hint + ' ' + it.kind).toLowerCase().indexOf(q) >= 0;
  });
  if (paletteIndex >= paletteFiltered.length) paletteIndex = 0;
  $('palette-list').innerHTML = paletteFiltered.length ? paletteFiltered.map(function (it, i) {
    return '<li class="palette__item" role="option" id="pal-' + i + '" aria-selected="' + (i === paletteIndex) + '">' +
      '<span class="palette__kind">' + esc(it.kind) + '</span>' +
      '<span class="palette__label">' + esc(it.label) + '</span>' +
      '<span class="palette__hint">' + esc(it.hint) + '</span></li>';
  }).join('') : '<li class="palette__empty">Nothing matches.</li>';
  $('palette-input').setAttribute('aria-activedescendant', paletteFiltered.length ? 'pal-' + paletteIndex : '');
  $('palette-count').textContent = paletteFiltered.length + ' of ' + paletteItems.length;
  var sel = $('pal-' + paletteIndex);
  if (sel) sel.scrollIntoView({ block:'nearest' });
}
function openPalette() {
  if (paletteOpen) return;
  paletteOpen = true; paletteIndex = 0;
  $('palette').setAttribute('data-open', '');
  $('palette-input').value = ''; renderPalette();
  $('palette-input').focus({ preventScroll:true });
}
function closePalette() {
  if (!paletteOpen) return;
  paletteOpen = false;
  $('palette').removeAttribute('data-open');
}
function runPalette(i) { var it = paletteFiltered[i]; if (!it) return; closePalette(); it.go(); }

/* -- the opening sequence ---------------------------------------------------- */
var introTimers = [];
function playIntro() {
  var seen = false;
  try { seen = sessionStorage.getItem('ag-intro') === '1'; } catch (err) {}
  if (seen || isReduced() || isMobile()) { camSetTarget(idleTarget(), true); return; }
  try { sessionStorage.setItem('ag-intro', '1'); } catch (err) {}
  introPlaying = true;
  shell.setAttribute('data-assembling', 'true');
  $('intro').setAttribute('data-open', '');
  camSetTarget(targetForZoom(Math.min(1.1, idleZoom() * 1.9)), true);
  var order = LAYOUT.nodes.slice().sort(function (a, b) {
    return Math.hypot(a.cx - AGENT_AT.x, a.cy - AGENT_AT.y) - Math.hypot(b.cx - AGENT_AT.x, b.cy - AGENT_AT.y);
  });
  order.forEach(function (n, i) {
    introTimers.push(setTimeout(function () { nodeEl[n.slug].parentNode.setAttribute('data-arrived', ''); }, 160 + i * 42));
  });
  Object.keys(edgeEl).forEach(function (id, i) {
    introTimers.push(setTimeout(function () { edgeEl[id].setAttribute('data-arrived', ''); }, 240 + i * 24));
  });
  introTimers.push(setTimeout(function () { if (introPlaying) camSetTarget(idleTarget()); }, 700));
  introTimers.push(setTimeout(endIntro, 2800));
}
function endIntro() {
  if (!introPlaying) return;
  introPlaying = false;
  introTimers.forEach(clearTimeout); introTimers = [];
  $('intro').removeAttribute('data-open');
  shell.setAttribute('data-assembling', 'false');       /* every node and edge is visible again */
  LAYOUT.nodes.forEach(function (n) { nodeEl[n.slug].parentNode.setAttribute('data-arrived', ''); });
  Object.keys(edgeEl).forEach(function (id) { edgeEl[id].setAttribute('data-arrived', ''); });
  camSetTarget(idleTarget());
}

/* ===================================================================
   Shell wiring
   =================================================================== */
function setFollow(mode) {
  followMode = mode; followPaused = false;
  shell.setAttribute('data-follow', mode);
  Array.prototype.forEach.call(document.querySelectorAll('.proto .follow'), function (b) {
    b.setAttribute('aria-pressed', String(b.dataset.follow === mode));
  });
  if (mode === 'follow') camSetTarget(idleTarget());
  say(mode === 'follow' ? 'Camera follows the run.' : 'Camera is still.');
}

chipsEl.addEventListener('click', function (ev) {
  var b = ev.target.closest('[data-chip-id]');
  if (b) playRun(b.getAttribute('data-chip-id'), b);
});
$('btn-cancel').onclick = cancelRun;
$('btn-approve').onclick = approve;
$('btn-deny').onclick = deny;
$('stage-close').onclick = closeStage;

nodesEl.addEventListener('click', function (ev) {
  var el = ev.target.closest('[data-node-id]');
  if (el) { ev.stopPropagation(); hidePeek(); inspectNode(el.getAttribute('data-node-id'), el); }
});
nodesEl.addEventListener('keydown', function (ev) {
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  var el = ev.target.closest('[data-node-id]');
  if (el) { ev.preventDefault(); inspectNode(el.getAttribute('data-node-id'), el); }
});
nodesEl.addEventListener('dblclick', function (ev) {
  var el = ev.target.closest('[data-node-id]');
  if (el) {
    followPaused = true;
    var n3 = NODE[el.getAttribute('data-node-id')], v3 = camView();
    var s3 = clampScale(Math.min((v3.w - 240) / Math.max(1, n3.w), (v3.h - 240) / Math.max(1, n3.h), 1.1));
    camSetTarget({ x: v3.w / 2 - (n3.l + n3.w / 2) * s3, y: v3.h * TOKENS.camera.anchorYFraction - (n3.t + n3.h / 2) * s3, z: Math.log(s3) });
  }
});

/* hover peek: a short delay in, none out, and never over its own node */
var peek = $('hoverpeek'), peekTimer = null;
function peekFor(n) {
  if (n.kind === 'chip') return ITEMS[n.itemId].kind + ' · ' + ITEMS[n.itemId].title;
  if (n.kind === 'tool') return n.tool + ' ' + n.inputSig;
  if (n.kind === 'check') return n.about;
  if (n.kind === 'memory') return n.items.length + ' items · ' + n.caption;
  if (n.kind === 'protocol') return n.uri;
  if (n.kind === 'registry') return 'One validated content source';
  if (n.kind === 'output') return 'artifact://answer · the run’s blocks';
  if (n.kind === 'evaluator') return 'Four checks, scored per run';
  return 'agent://giorgi-shubitidze';
}
function hidePeek() { if (peekTimer) { clearTimeout(peekTimer); peekTimer = null; } peek.removeAttribute('data-open'); }
nodesEl.addEventListener('mouseover', function (ev) {
  var el = ev.target.closest('[data-node-id]'); if (!el) return;
  var n = NODE[el.getAttribute('data-node-id')]; if (!n) return;
  if (peekTimer) clearTimeout(peekTimer);
  peekTimer = setTimeout(function () {
    peek.textContent = peekFor(n);
    var r = el.getBoundingClientRect(), sr = shell.getBoundingClientRect();
    peek.setAttribute('data-open', '');
    var pw = peek.offsetWidth, ph = peek.offsetHeight;
    var left = Math.max(8, Math.min(sr.width - pw - 8, r.left - sr.left));
    var above = r.top - sr.top - ph - 8;
    peek.style.left = left + 'px';
    peek.style.top = (above >= 8 ? above : (r.bottom - sr.top + 8)) + 'px';   // never over the node
  }, TOKENS.duration.peekDelay);
});
nodesEl.addEventListener('mouseout', hidePeek);

function wireStage() {
  var body = $('stage-body');
  Array.prototype.forEach.call(body.querySelectorAll('[data-adr]'), function (group) {
    Array.prototype.forEach.call(group.querySelectorAll('[role="tab"]'), function (t) {
      t.onclick = function () {
        Array.prototype.forEach.call(group.querySelectorAll('[role="tab"]'), function (o) {
          var on = o === t;
          o.setAttribute('aria-selected', String(on)); o.tabIndex = on ? 0 : -1;
          document.getElementById(o.getAttribute('aria-controls')).hidden = !on;
        });
      };
    });
  });
  Array.prototype.forEach.call(body.querySelectorAll('[data-read]'), function (b) {
    b.onclick = function () { var p = b.getAttribute('data-read').split(':'); openReading(p[0], p[1]); };
  });
  Array.prototype.forEach.call(body.querySelectorAll('[data-inspect]'), function (b) {
    b.onclick = function () { inspectNode(b.getAttribute('data-inspect'), b); };
  });
  Array.prototype.forEach.call(body.querySelectorAll('[data-copy]'), wireCopy);
  var sa = $('stage-approve'), sd = $('stage-deny');
  if (sa) sa.onclick = approve;
  if (sd) sd.onclick = deny;
  ['cf-name', 'cf-email', 'cf-msg'].forEach(function (id) {
    var el = $(id); if (el) el.addEventListener('input', syncApproveEnabled);
  });
  syncApproveEnabled();
}
function wireCopy(b) {
  b.onclick = function () {
    var el = document.getElementById(b.getAttribute('data-copy'));
    if (!el) return;
    if (navigator.clipboard) navigator.clipboard.writeText(el.textContent).then(function () { say('Copied.'); }, function () {});
    b.textContent = 'Copied';
    setTimeout(function () { b.textContent = 'Copy'; }, 1200);
  };
}
Array.prototype.forEach.call(document.querySelectorAll('.panel [data-copy]'), wireCopy);

var tabs = Array.prototype.slice.call($('mode-tabs').querySelectorAll('[role="tab"]'));
function selectMode(tab) {
  tabs.forEach(function (t) {
    var on = t === tab;
    t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
  });
  shell.setAttribute('data-mode', tab.getAttribute('data-mode'));
}
tabs.forEach(function (t) { t.onclick = function () { selectMode(t); }; });
$('mode-tabs').addEventListener('keydown', function (ev) {
  var i = tabs.indexOf(document.activeElement); if (i < 0) return;
  var n = null;
  if (ev.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
  if (ev.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
  if (ev.key === 'Home') n = tabs[0];
  if (ev.key === 'End') n = tabs[tabs.length - 1];
  if (n) { ev.preventDefault(); selectMode(n); n.focus(); }
});

/* pan with light inertia, zoom smoothed and anchored at the cursor */
(function panzoom() {
  var vp = $('viewport'), dragging = false, sx = 0, sy = 0, ox = 0, oy = 0, moved = false;
  var lastT = 0, vx = 0, vy = 0, lastX = 0, lastY = 0;
  function pause() { followPaused = true; }
  vp.addEventListener('pointerdown', function (e) {
    if (e.target.closest('[data-node-id]')) return;
    dragging = true; moved = false;
    sx = lastX = e.clientX; sy = lastY = e.clientY;
    ox = cam.x; oy = cam.y; vx = vy = 0; lastT = performance.now();
    vp.setAttribute('data-dragging', ''); vp.setPointerCapture(e.pointerId);
  });
  vp.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - sx, dy = e.clientY - sy, now = performance.now();
    if (!moved && Math.abs(dx) + Math.abs(dy) > 3) { moved = true; pause(); }
    if (!moved) return;
    var dt = Math.max(8, now - lastT);
    vx = (e.clientX - lastX) / dt * 1000; vy = (e.clientY - lastY) / dt * 1000;
    lastX = e.clientX; lastY = e.clientY; lastT = now;
    cam.x = camTarget.x = ox + dx; cam.y = camTarget.y = oy + dy;
    camVel.x = camVel.y = 0;
    writeCam();
  });
  ['pointerup', 'pointercancel'].forEach(function (t) {
    vp.addEventListener(t, function () {
      if (!dragging) return;
      dragging = false; vp.removeAttribute('data-dragging');
      if (!moved) return;
      var glide = 0.11;                                  // light inertia, carried by the same spring
      camTarget.x = cam.x + vx * glide; camTarget.y = cam.y + vy * glide;
      camRun();
    });
  });
  vp.addEventListener('wheel', function (e) {
    e.preventDefault(); pause();
    var r = vp.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    var s0 = Math.exp(camTarget.z);
    var wx = (mx - camTarget.x) / s0, wy = (my - camTarget.y) / s0;
    var s = clampScale(s0 * Math.exp(-e.deltaY * 0.0016));
    camTarget.x = mx - wx * s; camTarget.y = my - wy * s; camTarget.z = Math.log(s);
    camRun();                                            // smoothed: the spring eases into it
  }, { passive: false });
})();

window.addEventListener('keydown', function (ev) {
  if (introPlaying) { endIntro(); return; }
  var mod = ev.metaKey || ev.ctrlKey;
  if (mod && (ev.key === 'k' || ev.key === 'K')) { ev.preventDefault(); paletteOpen ? closePalette() : openPalette(); return; }
  if (paletteOpen) {
    if (ev.key === 'Escape') { ev.preventDefault(); closePalette(); return; }
    if (ev.key === 'ArrowDown') { ev.preventDefault(); paletteIndex = Math.min(paletteFiltered.length - 1, paletteIndex + 1); renderPalette(); return; }
    if (ev.key === 'ArrowUp') { ev.preventDefault(); paletteIndex = Math.max(0, paletteIndex - 1); renderPalette(); return; }
    if (ev.key === 'Enter') { ev.preventDefault(); runPalette(paletteIndex); return; }
    return;
  }
  if (ev.key === 'Escape') {
    if (readingOpen) { closeReading(); return; }        /* P13: palette, reading, then stage */
    if (pendingApproval) return;
    closeStage();
  }
});
$('palette-input').addEventListener('input', function () { paletteIndex = 0; renderPalette(); });
$('palette-list').addEventListener('click', function (ev) {
  var li = ev.target.closest('.palette__item'); if (!li) return;
  runPalette(Array.prototype.indexOf.call(li.parentNode.children, li));
});
$('palette-list').addEventListener('mousemove', function (ev) {
  var li = ev.target.closest('.palette__item'); if (!li) return;
  var i = Array.prototype.indexOf.call(li.parentNode.children, li);
  if (i !== paletteIndex) { paletteIndex = i; renderPalette(); }
});
$('palette').addEventListener('pointerdown', function (ev) { if (ev.target === $('palette')) closePalette(); });
$('canvas').addEventListener('pointerdown', function () { if (introPlaying) endIntro(); });

stage.addEventListener('keydown', function (ev) {
  if (ev.key !== 'Tab' || !isMobile() || !stageOpen) return;
  var f = stage.querySelectorAll('button, input, textarea, [tabindex]:not([tabindex="-1"])');
  if (!f.length) return;
  var first = f[0], last = f[f.length - 1];
  if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
  else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
});

Array.prototype.forEach.call(document.querySelectorAll('.proto .follow'), function (b) {
  b.onclick = function () { setFollow(b.dataset.follow); };
});
$('btn-recenter').onclick = recenter;
(function initReduced() {
  var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  var sync = function () {
    var on = isReduced();
    root.setAttribute('data-reduced', String(on));
    $('btn-reduced').setAttribute('aria-pressed', String(on));
    $('btn-reduced').disabled = mq.matches;              // the OS setting wins
    $('btn-reduced').title = mq.matches ? 'Your system asks for reduced motion' : '';
  };
  mq.addEventListener ? mq.addEventListener('change', sync) : mq.addListener(sync);
  sync();
})();
$('btn-reduced').onclick = function () {
  manualReduced = !manualReduced;
  root.setAttribute('data-reduced', String(manualReduced));
  $('btn-reduced').setAttribute('aria-pressed', String(manualReduced));
  if (manualReduced) { stopHeartbeat(); camSetTarget(camTarget, true); } else startHeartbeatIfIdle();
  say(manualReduced ? 'Reduced motion on.' : 'Reduced motion off.');
};
Array.prototype.forEach.call(document.querySelectorAll('.proto .speed'), function (b) {
  b.onclick = function () { setSpeed(Number(b.dataset.speed)); };
});

var resizeTimer = null;
window.addEventListener('resize', function () {
  updateMinimap();
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function () {
    if (followPaused || isMobile()) return;
    if (runAttr(state.phase) === 'running' && runBox) { runZoom = zoomToHold(runBox); camSetTarget(targetForZoom(runZoom)); }
    else camSetTarget(idleTarget());
  }, 120);
});

/* first paint */
setSpeed(1);
applyStageTransform(1);
readingTransform(1);
buildPalette();
render();
renderStage();
camSetTarget(idleTarget(), true);
playIntro();
startHeartbeatIfIdle();
$('kbd-hint').textContent = /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘K' : 'Ctrl K';
(function dockNote() {
  var set = function () {
    $('dock-note').textContent = isMobile()
      ? 'Four recorded runs, played step by step.'
      : 'Four recorded runs, paced for watching. Click any node to inspect it. ' +
        ($('kbd-hint').textContent) + ' for everything.';
  };
  set(); window.addEventListener('resize', set);
})();
</script>
