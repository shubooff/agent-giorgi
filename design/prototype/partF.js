
/* ===================================================================
   Store, camera, pacer, player and choreography.
   =================================================================== */
var state = initialState();
var narrative = '', blocks = [], currentRun = null, pendingApproval = null, lastTrigger = null;
var timers = [], playToken = 0, speed = 1, manualReduced = false, touched = {};
var followMode = 'follow', followPaused = false, stageOpen = false, introPlaying = false;
/* P9 — `state` is the truth, `shown` is what the graph displays. A node's
   status reaches the screen when its packet lands, not when the event lands. */
var shown = { status:{}, tel:{}, chips:{}, checks:{} };
function showNode(slug) {
  if (!state.nodes[slug]) return;
  shown.status[slug] = state.nodes[slug].status;
  shown.tel[slug] = state.nodes[slug].telemetry;
}
function showChip(slug) { shown.chips[slug] = state.chips[slug]; }
function showCheck(slug) { shown.checks[slug] = state.checks[slug]; showNode(slug); }
function showAll() {
  LAYOUT.nodes.forEach(function (n) { showNode(n.slug); });
  Object.keys(state.chips).forEach(showChip);
  Object.keys(state.checks).forEach(function (k) { shown.checks[k] = state.checks[k]; });
}
function statusOf(slug) { return shown.status[slug] !== undefined ? shown.status[slug] : state.nodes[slug].status; }
function telOf(slug) { return shown.tel[slug] !== undefined ? shown.tel[slug] : state.nodes[slug].telemetry; }

var isMobile = function () { return window.matchMedia('(max-width: 767px)').matches; };
var isReduced = function () { return manualReduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
function later(fn, ms) { var id = setTimeout(fn, ms * (1 / speed)); timers.push(id); return id; }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function say(text) { $('live').textContent = text; }

function setSpeed(next) {
  speed = next;
  CSS_DURATION_KEYS.forEach(function (k) {
    document.documentElement.style.setProperty('--duration-' + k, Math.round(BASE_DURATIONS[k] / speed) + 'ms');
  });
  Array.prototype.forEach.call(document.querySelectorAll('.proto .speed'), function (b) {
    b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === speed));
  });
}

/* ===================================================================
   C2 — the camera. ONE critically damped spring over x, y and log-zoom,
   advanced in a single requestAnimationFrame loop. A new target
   retargets the same spring and keeps its velocity; nothing is ever cut.
   =================================================================== */
var DOCK_BAND = 176;
var cam = { x:0, y:0, z:0 }, camTarget = { x:0, y:0, z:0 }, camVel = { x:0, y:0, z:0 };
var camRaf = null, camLast = 0, camSpring = null;
var CAMERA_TRACE = null;                 /* the QA harness sets this to an array */

function viewSize() {
  return { w: shell.clientWidth - (stageOpen && !isMobile() ? TOKENS.size.stageW : 0), h: shell.clientHeight };
}
function camView() { var v = viewSize(); return { w: v.w, h: Math.max(200, v.h - DOCK_BAND) }; }
/* K1: the screen point the agent is pinned to — the centre of the free
   canvas, a little above the middle. */
var camAnchorX = null;      /* set only when the stage opens or closes */
function anchorPoint() {
  var v = camView();
  return { x: camAnchorX === null ? v.w / 2 : camAnchorX, y: v.h * TOKENS.camera.anchorYFraction };
}
function scaleOf(c) { return Math.exp(c.z); }
function writeCam() {
  var s = scaleOf(cam);
  worldEl.style.transform = 'translate(' + cam.x.toFixed(2) + 'px, ' + cam.y.toFixed(2) + 'px) scale(' + s.toFixed(5) + ')';
  updateMinimap();
  if (CAMERA_TRACE) CAMERA_TRACE.push({ t: performance.now(), x: cam.x, y: cam.y, s: s });
}
function camStep(now) {
  var dt = Math.min((now - camLast) / 1000, 1 / 30) * speed;
  camLast = now;
  var sp = camSpring || TOKENS.springCamera;
  var k = sp.stiffness, c = sp.damping, m = sp.mass;
  var sub = Math.max(1, Math.ceil(dt / 0.004)), h = dt / sub, axes = ['x', 'y', 'z'], i, a, axis;
  for (i = 0; i < sub; i++) for (a = 0; a < 3; a++) {
    axis = axes[a];
    camVel[axis] += ((-k * (cam[axis] - camTarget[axis]) - c * camVel[axis]) / m) * h;
    cam[axis] += camVel[axis] * h;
  }
  writeCam();
  if (Math.abs(cam.x - camTarget.x) < 0.15 && Math.abs(cam.y - camTarget.y) < 0.15 &&
      Math.abs(cam.z - camTarget.z) < 0.0004 && Math.abs(camVel.x) < 1.5 &&
      Math.abs(camVel.y) < 1.5 && Math.abs(camVel.z) < 0.004) {
    cam.x = camTarget.x; cam.y = camTarget.y; cam.z = camTarget.z;
    camVel.x = camVel.y = camVel.z = 0;
    writeCam(); camRaf = null; return;
  }
  camRaf = requestAnimationFrame(camStep);
}
function camRun() {
  if (camRaf) { cancelAnimationFrame(camRaf); camRaf = null; }
  camLast = performance.now(); camRaf = requestAnimationFrame(camStep);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', function () {
  if (document.visibilityState !== 'visible') return;
  cam.x = camTarget.x; cam.y = camTarget.y; cam.z = camTarget.z;       // never replay a stale move
  camVel.x = camVel.y = camVel.z = 0;
  if (camRaf) { cancelAnimationFrame(camRaf); camRaf = null; }
  writeCam();
});
function camSetTarget(t, instant, spring) {
  camSpring = spring || null;
  camTarget.x = t.x; camTarget.y = t.y; camTarget.z = t.z;
  if (instant || isReduced()) {
    cam.x = t.x; cam.y = t.y; cam.z = t.z;
    camVel.x = camVel.y = camVel.z = 0;
    if (camRaf) { cancelAnimationFrame(camRaf); camRaf = null; }
    writeCam(); return;
  }
  camRun();
}
function clampScale(s) { return Math.max(TOKENS.camera.minScale, Math.min(TOKENS.camera.maxScale, s)); }

/* Every automatic target is derived from ONE number: the zoom. The agent's
   box centre is pinned to the anchor, so a zoom change never slides the view. */
function targetForZoom(s) {
  var a = NODE[AGENT], p = anchorPoint();
  return { x: p.x - a.cx * s, y: p.y - a.cy * s, z: Math.log(s) };   // the body's centre is the pin
}
function boxOf(slugs) {
  var b = { x0:1e9, y0:1e9, x1:-1e9, y1:-1e9 };
  slugs.forEach(function (sl) {
    var n = NODE[sl]; if (!n) return;
    b.x0 = Math.min(b.x0, n.l); b.y0 = Math.min(b.y0, n.t);
    b.x1 = Math.max(b.x1, n.r); b.y1 = Math.max(b.y1, n.b);
  });
  return b.x1 < b.x0 ? null : b;
}
function unionBox(a, b) {
  if (!a) return b; if (!b) return a;
  return { x0:Math.min(a.x0,b.x0), y0:Math.min(a.y0,b.y0), x1:Math.max(a.x1,b.x1), y1:Math.max(a.y1,b.y1) };
}
/* The largest zoom that still holds `box` around the pinned agent. */
function zoomToHold(box) {
  var v = camView(), a = NODE[AGENT], p = TOKENS.camera.padding, f = TOKENS.camera.anchorYFraction;
  var hx = Math.max(Math.abs(box.x0 - a.cx), Math.abs(box.x1 - a.cx));
  var up = Math.max(1, a.cy - box.y0), down = Math.max(1, box.y1 - a.cy);
  return clampScale(Math.min((v.w / 2 - p) / Math.max(1, hx),
                             (v.h * f - p) / up,
                             (v.h * (1 - f) - p) / down));
}
var ALL_BOX = null;
function idleZoom() {
  if (!ALL_BOX) ALL_BOX = boxOf(LAYOUT.nodes.map(function (n) { return n.slug; }));
  return zoomToHold(ALL_BOX);
}
function idleTarget() { return targetForZoom(idleZoom()); }

/* K2: during a run the camera may only zoom out, at most three times,
   and never for a change under zoomStepMin. */
var runBox = null, runZoom = 1, runSteps = 0;
function resetRunFrame() { runBox = null; runSteps = 0; camAnchorX = null; runZoom = scaleOf(camTarget); }
function holdFrame(slugs) {
  if (followMode !== 'follow' || followPaused || isMobile()) return;
  runBox = unionBox(runBox, boxOf([AGENT].concat(slugs || [])));
  if (!runBox) return;
  var need = zoomToHold(runBox);
  if (need >= runZoom) return;                                   // outward only
  if (need > runZoom * (1 - TOKENS.camera.zoomStepMin)) return;  // not worth a move
  if (runSteps >= TOKENS.camera.maxZoomStepsPerRun) return;
  runZoom = need; runSteps += 1;
  camSetTarget(targetForZoom(runZoom));
}
/* The one coordinated translation: the free area changed, so the anchor did. */
/* The single coordinated shift. The free area changed, so the agent's
   screen point does. Prefer sliding the anchor over zooming out, so the
   11px telemetry keeps its size; zoom only if even that cannot hold the run. */
function reanchor() {
  if (followMode !== 'follow' || followPaused || isMobile()) return;
  var v = camView(), a = NODE[AGENT], z = scaleOf(camTarget), pad = 8;
  camAnchorX = null;
  if (runBox) {
    var left = (a.cx - runBox.x0) * z, right = (runBox.x1 - a.cx) * z;
    if (left + right + pad * 2 > v.w) {                 // cannot hold it: zoom out once
      z = Math.max(TOKENS.camera.minScale, (v.w - pad * 2) / ((runBox.x1 - runBox.x0) || 1));
      runZoom = Math.min(runZoom, z);
      left = (a.cx - runBox.x0) * z; right = (runBox.x1 - a.cx) * z;
    }
    camAnchorX = Math.min(Math.max(v.w / 2, left + pad), v.w - right - pad);
  }
  /* P10: the drawer's own spring, so the two arrive together */
  camSetTarget(targetForZoom(z), false, TOKENS.spring);
}
function recenter() {
  followPaused = false; camAnchorX = null;
  runZoom = idleZoom(); runSteps = 0;
  camSetTarget(idleTarget());
  say('Camera reset to the whole graph.');
}

/* -- minimap: redrawn from the same frame as the camera --------------- */
function updateMinimap() {
  var mm = $('minimap'), sx = parseFloat(mm.dataset.scale || 0);
  if (!sx) return;
  var v = viewSize(), s = scaleOf(cam);
  var el = $('minimap-view');
  el.style.width = Math.max(4, (v.w / s) * sx) + 'px';
  el.style.height = Math.max(4, (v.h / s) * sx) + 'px';
  el.style.transform = 'translate(' + ((-cam.x / s) * sx).toFixed(1) + 'px,' + ((-cam.y / s) * sx).toFixed(1) + 'px)';
}
function paintMinimap() {
  LAYOUT.nodes.forEach(function (n) {
    var d = miniEl[n.slug], lit = '';
    var st = state.nodes[n.slug] ? state.nodes[n.slug].status : 'idle';
    if (n.kind === 'chip') lit = state.chips[n.slug] === 'lit' ? 'memory' : '';
    else if (n.kind === 'check') lit = st === 'pass' ? 'eval' : (st === 'fail' ? 'error' : '');
    else if (st === 'active') lit = n.kind === 'memory' ? 'memory' : (n.kind === 'output' ? 'agent' : 'tool');
    else if (st === 'awaiting-approval' || st === 'error' || st === 'failed') lit = 'error';
    else if (st === 'verified') lit = 'eval';
    if (n.kind === 'agent' && runAttr(state.phase) === 'running') lit = 'agent';
    if (lit) d.setAttribute('data-lit', lit); else d.removeAttribute('data-lit');
  });
}

/* ===================================================================
   Rendering: attributes and text only.
   =================================================================== */
function setAttr(el, k, v) { if (el && el.getAttribute(k) !== String(v)) el.setAttribute(k, v); }
function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
function setHtml(el, h) { if (el && el.innerHTML !== h) el.innerHTML = h; }
function render() {
  setAttr(agentEl, 'data-phase', state.phase);
  setHtml(pillEl, (state.phase === 'AWAITING_APPROVAL' ? ICON_HAND : '') +
          (state.phase === 'FAILED' || state.phase === 'ERROR' ? ICON_TRI : '') + esc(phaseWords(state.phase)));
  setHtml(telemetryEl[AGENT], (state.phase === 'AWAITING_APPROVAL' ? ICON_HAND : '') +
          (state.phase === 'FAILED' || state.phase === 'ERROR' ? ICON_TRI : '') +
          '<span>' + esc(agentFooter(state)) + '</span>');
  railStepEl.forEach(function (el, i) { el.setAttribute('data-status', railStatus(state.phase, i)); });
  setAttr(shell, 'data-run', runAttr(state.phase));
  setAttr($('strip-dot'), 'data-state', runAttr(state.phase) === 'finished'
    ? (state.phase === 'VERIFIED' ? 'verified' : 'failed') : runAttr(state.phase));

  LAYOUT.nodes.forEach(function (n) {
    if (n.slug === AGENT) return;
    var ns = { status: statusOf(n.slug), telemetry: telOf(n.slug) }, el = nodeEl[n.slug], tel = telemetryEl[n.slug];
    if (n.kind === 'chip') {
      var lv = shown.chips[n.slug] !== undefined ? shown.chips[n.slug] : state.chips[n.slug];
      setAttr(chipEl[n.slug], 'data-lit', lv); return;
    }
    if (n.kind === 'check') {
      setAttr(el, 'data-status', ns.status);
      setText(el.querySelector('[data-part="mark"]'), ns.status === 'pass' ? '✓' : (ns.status === 'fail' ? '✗' : '·'));
      setText(tel, ns.telemetry || '');
      return;
    }
    setAttr(el, 'data-status', ns.status);
    if (ioEl[n.slug]) {
      setAttr(ioEl[n.slug].box, 'data-status', ns.status);
      var io = state.io[n.slug];
      ['in', 'out'].forEach(function (k) {
        var line = ioEl[n.slug][k], val = io[k];
        line.querySelector('.ag-io__val').textContent = val || '—';
        if (val) line.setAttribute('data-filled', ''); else line.removeAttribute('data-filled');
      });
    }
    if (tel) {
      if (ns.telemetry) {
        tel.removeAttribute('hidden');
        setHtml(tel, (ns.status === 'error' ? ICON_TRI : (ns.status === 'awaiting-approval' ? ICON_HAND : '')) +
                '<span>' + esc(ns.telemetry) + '</span>');
        tel.setAttribute('data-shown', '');
      } else { tel.removeAttribute('data-shown'); tel.innerHTML = ''; }
    }
    if (edgeEl[n.slug]) {
      if (ns.status === 'active' || ns.status === 'awaiting-approval') edgeEl[n.slug].setAttribute('data-active', '');
      else edgeEl[n.slug].removeAttribute('data-active');
    }
    var li = stepEl[n.slug];
    if (li) {
      li.setAttribute('data-status', ns.status === 'idle' ? 'idle' : (ns.status === 'active' ? 'active' : 'done'));
      li.querySelector('[data-part="telemetry"]').textContent = ns.telemetry || '';
    }
  });
  var al = stepEl[AGENT];
  al.setAttribute('data-status', state.phase === 'IDLE' ? 'idle' : (runAttr(state.phase) === 'running' ? 'active' : 'done'));
  al.querySelector('[data-part="telemetry"]').textContent = phaseWords(state.phase);

  if (pendingApproval) { approvalEl.setAttribute('data-open', ''); approvalEl.setAttribute('aria-hidden', 'false'); }
  else { approvalEl.removeAttribute('data-open'); approvalEl.setAttribute('aria-hidden', 'true'); }
  $('btn-approve').tabIndex = pendingApproval ? 0 : -1;
  $('btn-deny').tabIndex = pendingApproval ? 0 : -1;
  $('btn-cancel').hidden = runAttr(state.phase) !== 'running';
  paintMinimap();
  renderTrace();
}

function setDimmed(on) {
  LAYOUT.nodes.forEach(function (n) {
    if (n.slug === AGENT || n.kind === 'registry' || n.kind === 'protocol') return;
    var el = nodeEl[n.slug], ed = edgeEl[n.slug];
    if (on && !touched[n.slug]) { el.setAttribute('data-dimmed', ''); if (ed) ed.setAttribute('data-dimmed', ''); }
    else { el.removeAttribute('data-dimmed'); if (ed) ed.removeAttribute('data-dimmed'); }
  });
}
function undim(slug) {
  touched[slug] = true;
  if (nodeEl[slug]) nodeEl[slug].removeAttribute('data-dimmed');
  if (edgeEl[slug]) edgeEl[slug].removeAttribute('data-dimmed');
}
function firePacket(edgeId, dir) {
  if (isReduced()) return;
  var el = packetEl[edgeId]; if (!el) return;
  el.removeAttribute('data-run'); void el.offsetWidth; el.setAttribute('data-run', dir);
  later(function () { el.removeAttribute('data-run'); },
        dir === 'heartbeat' ? TOKENS.duration.heartbeat : TOKENS.duration.packet);
}
function fadeOutPackets() {                       /* restart mid-run: nothing snaps */
  Object.keys(packetEl).forEach(function (id) {
    var el = packetEl[id];
    if (!el.hasAttribute('data-run')) return;
    el.setAttribute('data-fading', '');
    setTimeout(function () { el.removeAttribute('data-run'); el.removeAttribute('data-fading'); }, TOKENS.duration.fast);
  });
}

/* -- the stage spring --------------------------------------------------- */
var springRaf = null, stagePos = 1;
function applyStageTransform(x) {
  stagePos = x;
  stage.style.transform = isMobile() ? 'translateY(' + (x * 100) + '%)' : 'translateX(' + (x * 100) + '%)';
}
function springTo(to, done) {
  if (springRaf) cancelAnimationFrame(springRaf);
  var k = TOKENS.spring.stiffness, c = TOKENS.spring.damping, m = TOKENS.spring.mass;
  var x = stagePos, v = 0, last = performance.now(), t0 = last;
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 1 / 30) * speed; last = now;
    var steps = Math.max(1, Math.ceil(dt / 0.002)), h = dt / steps, i;
    for (i = 0; i < steps; i++) { v += ((-k * (x - to) - c * v) / m) * h; x += v * h; }
    applyStageTransform(x);
    if ((Math.abs(x - to) < 0.0008 && Math.abs(v) < 0.02) || now - t0 > TOKENS.duration.stageSettleCap / speed * 1.5) {
      applyStageTransform(to); springRaf = null; done && done(); return;
    }
    springRaf = requestAnimationFrame(frame);
  }
  springRaf = requestAnimationFrame(frame);
}
function openStage(trigger) {
  if (trigger) lastTrigger = trigger;
  if (stageOpen) return;
  stageOpen = true;                                  // before the camera reads viewSize()
  stage.setAttribute('data-stage', 'open');
  shell.setAttribute('data-stage-open', 'true');
  if (isReduced()) applyStageTransform(0); else springTo(0);
  if (isMobile()) { stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-modal', 'true'); }
  /* one coordinated move: the drawer's spring and the camera's run together */
  reanchor();                                        // the single coordinated shift
  later(function () { $('stage-heading').focus({ preventScroll:true }); }, 40);
}
function closeStage() {
  if (!stageOpen || pendingApproval) return;
  stageOpen = false;
  shell.setAttribute('data-stage-open', 'false');
  var finish = function () { stage.setAttribute('data-stage', 'closed'); if (lastTrigger) lastTrigger.focus({ preventScroll:true }); };
  if (isReduced()) { applyStageTransform(1); finish(); } else springTo(1, finish);
  stage.removeAttribute('aria-modal'); stage.removeAttribute('role');
  reanchor();
}

/* -- stage content ------------------------------------------------------ */
function swapStageBody(html) {                     /* cross-fade, never a flash of empty */
  var body = $('stage-body');
  if (isReduced()) { body.innerHTML = html; wireStage(); return; }
  body.setAttribute('data-swapping', '');
  setTimeout(function () {
    body.innerHTML = html;
    wireStage();
    requestAnimationFrame(function () { body.removeAttribute('data-swapping'); });
  }, TOKENS.duration.fast);
}
function renderStage(opts) {
  $('stage-heading').textContent = state.prompt || 'Artifact stage';
  $('stage-badge').textContent = 'Replay · recorded ' + (currentRun ? currentRun.recordedAt : TOKENS.recordedAt);
  var v = $('stage-verdict'), vd = $('stage-verdict-detail');
  if (state.evalChecks) {
    v.innerHTML = state.evalChecks.map(function (c) {
      return '<span data-pass="' + c.pass + '">' + CHECK_WORD[c.name] + ' ' + (c.pass ? '✓' : '✗') + '</span>';
    }).join(' · ');
    v.setAttribute('data-verdict', state.verdict);
    var det = verdictDetail(state.evalChecks);
    vd.innerHTML = det ? ICON_TRI + esc(det) : '';
    vd.hidden = !det;
  } else { v.textContent = ''; v.removeAttribute('data-verdict'); vd.textContent = ''; vd.hidden = true; }
  var html = '';
  if (narrative) html += '<p class="ag-body">' + esc(narrative) + '</p>';
  blocks.forEach(function (b) { html += renderBlock(b); });
  if (state.finished) html += renderWaterfall(state.events, state.totalMs);
  if (opts && opts.fade) swapStageBody(html);
  else { $('stage-body').innerHTML = html; wireStage(); }
  var u = state.usage, foot = [];
  if (u) {
    if (state.totalMs !== null) foot.push(state.totalMs + 'ms');
    if (u.inputTokens !== null && u.outputTokens !== null && (u.inputTokens || u.outputTokens))
      foot.push(u.inputTokens + '/' + u.outputTokens + ' TOK');
    else foot.push('no model ran');
    foot.push(u.steps + (u.steps === 1 ? ' STEP' : ' STEPS'));
  }
  $('stage-foot').textContent = foot.join(' · ');
}
function setBlock(id, b) {
  for (var i = 0; i < blocks.length; i++) if (blocks[i].id === id) { blocks[i] = b; return; }
  blocks.push(b);
}

/* -- trace view ---------------------------------------------------------- */
function renderTrace() {
  var rows = '';
  state.events.forEach(function (e, i) {
    var detail = null;
    if (e.type === 'run-start') detail = { runId:e.runId, mode:e.mode, queryId:e.queryId, prompt:e.prompt };
    else if (e.type === 'tool-call') detail = { callId:e.callId, nodeSlug:e.nodeSlug, tool:e.tool, input:e.input };
    else if (e.type === 'tool-result') detail = { callId:e.callId, summary:e.summary, itemCount:e.itemCount, durationMs:e.durationMs, sourceIds:e.sourceIds };
    else if (e.type === 'tool-error') detail = { callId:e.callId, message:e.message };
    else if (e.type === 'approval-request') detail = { callId:e.callId, approvalId:e.approvalId, draft:e.draft };
    else if (e.type === 'approval-response') detail = { callId:e.callId, approvalId:e.approvalId, approved:e.approved };
    else if (e.type === 'block') detail = { block:e.block.block, id:e.block.id, sourceIds:e.block.sourceIds, sample:e.block.sample };
    else if (e.type === 'eval-result') detail = { verdict:e.verdict, checks:e.checks.map(function (c) { return c.name + (c.pass ? ' ✓' : ' ✗'); }) };
    else if (e.type === 'run-finish') detail = { totalMs:e.totalMs, usage:e.usage };
    else if (e.type === 'run-error') detail = { message:e.message };
    rows += '<div class="ag-trace"><span class="ag-mono-telemetry">#' + i + ' +' + e.atMs + 'ms</span>' +
      '<span class="ag-trace__event">' + esc(e.type) + '</span>' +
      '<pre class="ag-code">' + esc(detail ? JSON.stringify(detail) : '') + '</pre></div>';
  });
  $('trace-rows').innerHTML = rows || '<p class="ag-body ag-muted">No run has been played.</p>';
  var u = state.usage, html = '<h3 class="ag-title">Totals</h3>';
  if (u) {
    html += '<table class="ag-table"><tbody>' +
      '<tr><td>inputTokens</td><td>' + (u.inputTokens !== null ? u.inputTokens : '') + '</td></tr>' +
      '<tr><td>outputTokens</td><td>' + (u.outputTokens !== null ? u.outputTokens : '') + '</td></tr>' +
      '<tr><td>steps</td><td>' + u.steps + '</td></tr>' +
      '<tr><td>finishReason</td><td>' + esc(u.finishReason) + '</td></tr>' +
      '<tr><td>totalMs</td><td>' + state.totalMs + '</td></tr>' +
      (state.dropped > 0 ? '<tr><td>dropped</td><td>' + state.dropped + '</td></tr>' : '') + '</tbody></table>';
    if (state.evalChecks) html += '<table class="ag-table" style="margin-top:var(--space-3)"><thead><tr><th>Check</th><th>Pass</th><th>Detail</th></tr></thead><tbody>' +
      state.evalChecks.map(function (c) { return '<tr><td>' + esc(c.name) + '</td><td>' + (c.pass ? '✓' : '✗') + '</td><td>' + esc(c.detail) + '</td></tr>'; }).join('') + '</tbody></table>';
  } else html += '<p class="ag-body ag-muted">The run has not finished.</p>';
  $('trace-totals').innerHTML = html;
}

/* ===================================================================
   C3 — the pacer. An event is released only when the previous event's
   choreography has had its own tokens' worth of time.
   =================================================================== */
var D = TOKENS.duration;
function choreographyCost(e) {
  switch (e.type) {
    case 'run-start':         return D.dim;
    case 'tool-call':         return TOKENS.delay.afterPill + D.packet + D.status + D.hold;
    case 'tool-result':       return D.packet + D.status + ((e.sourceIds || []).length * D.stagger);
    case 'tool-error':        return D.status + D.fast;
    case 'approval-request':  return D.status + D.fast;
    case 'approval-response': return D.status;
    case 'synthesis-start':   return D.pill;
    case 'text-delta':        return D.fast;
    case 'block':             return D.packet + D.fast;
    case 'eval-result':       return CHECKS.length * D.stagger + D.status;
    case 'run-finish':        return D.evalFlash + D.graphShift;
    case 'run-error':         return D.pill + D.dim;
  }
  return D.fast;
}
function runLengthMs(run) {
  var total = 0;
  for (var i = 0; i < run.events.length - 1; i++) {
    total += Math.max(choreographyCost(run.events[i]),
                      Math.min(run.events[i + 1].atMs - run.events[i].atMs, TOKENS.gapCapMs));
  }
  return total + choreographyCost(run.events[run.events.length - 1]);
}

/* ===================================================================
   apply + choreography
   =================================================================== */
function apply(event) {
  var before = state;
  state = reduce(state, event);
  choreograph(event, before);
  render();
}

function choreograph(e, before) {
  var t = e.type, slug = e.nodeSlug;
  if (t === 'run-start') {
    touched = {}; stopHeartbeat(); showAll(); setDimmed(true); resetRunFrame();
    holdFrame([]);                                     // pinned on the agent
    say('Planning.');
    return;
  }
  if (t === 'tool-call') {
    if (state === before) return;
    /* K2: decide the zoom before the packet leaves. P9: the packet goes
       first and the node lights when it lands. */
    holdFrame([slug]);
    later(function () { undim(slug); firePacket(slug, 'out'); }, TOKENS.delay.afterPill);
    later(function () { showNode(slug); render(); },
          isReduced() ? 0 : TOKENS.delay.afterPill + D.packet);
    return;
  }
  if (t === 'tool-result') {
    if (state === before) return;
    var lit = state.focus.slugs.slice(2);
    holdFrame(lit);
    showNode(slug);                                    // the result shows as the packet leaves
    firePacket(slug, 'back');
    lit.forEach(function (cs, i) {                     // chips light as that packet lands
      later(function () { showChip(cs); undim(cs); render(); },
            isReduced() ? 0 : D.packet + i * D.stagger);
    });
    return;
  }
  if (t === 'approval-request') {
    pendingApproval = { callId:e.callId, approvalId:e.approvalId, draft:e.draft || { name:'', email:'', message:'' } };
    showNode(slug); undim(slug); render();
    holdFrame([slug]);
    later(function () { var a = $('stage-approve') || $('btn-approve'); if (a) a.focus({ preventScroll:true }); }, TOKENS.delay.afterStatus);
    say('Approval needed before anything is sent. Nothing has been sent.');
    return;
  }
  if (t === 'approval-response') {
    pendingApproval = null; showNode(slug || 'tool_contact_dispatch');
    if (e.approved) later(function () { firePacket(slug || 'tool_contact_dispatch', 'out'); }, TOKENS.delay.afterStatus);
    return;
  }
  if (t === 'synthesis-start') { say('Synthesising.'); return; }
  if (t === 'text-delta') { narrative += e.text; renderStage(); return; }
  if (t === 'block') {
    setBlock(e.block.id, e.block);
    firePacket('output_answer', 'out');
    later(function () { showNode('output_answer'); undim('output_answer'); render(); },
          isReduced() ? 0 : D.packet);
    /* the output node is NOT added to the frame: it sits where the stage
       will cover it, and taking it in would cost a 25% zoom-out at exactly
       the moment the answer appears. The stage opening is the feedback. */
    holdFrame([]);
    renderStage();
    later(function () { openStage(lastTrigger); }, D.packet);
    return;
  }
  if (t === 'eval-result') {
    showNode(EVAL_SLUG); undim(EVAL_SLUG);
    var checkSlugs = state.focus.slugs.filter(function (s) { return s.indexOf('check_') === 0; });
    holdFrame(checkSlugs.concat([EVAL_SLUG]));
    /* audit 19: the four verdicts land one at a time, status and all */
    checkSlugs.forEach(function (cs, i) {
      later(function () { showCheck(cs); undim(cs); render(); }, isReduced() ? 0 : i * D.stagger);
    });
    say('The evaluator says ' + e.verdict + '.');
    renderStage();
    return;
  }
  if (t === 'run-finish') {
    evalFlash();
    later(function () {
      touched = {}; showAll(); setDimmed(false);
      renderStage({ fade: true });
      openStage(lastTrigger);
      say('Run finished: ' + phaseWords(state.phase) + '.');
      if (state.phase === 'AWAITING_APPROVAL') later(function () {
        var a = $('stage-approve') || $('btn-approve'); if (a) a.focus({ preventScroll:true });
      }, 80);
      startHeartbeatIfIdle();
    }, TOKENS.delay.afterEvalFlash);
    return;
  }
  if (t === 'run-error') {
    later(function () { touched = {}; showAll(); setDimmed(false); render(); }, TOKENS.delay.afterPill);
    say('The run failed: ' + e.message);
  }
}
function evalFlash() {
  if (isReduced()) return;
  nodeEl['eval_engineering_standards'].animate([{ opacity:1 }, { opacity:0.4 }, { opacity:1 }],
    { duration: D.evalFlash / speed, easing:'cubic-bezier(0.2, 0, 0, 1)' });
}

/* -- the replay player, paced -------------------------------------------- */
function playRun(key, trigger) {
  var run = RUNS[key]; if (!run) return;
  playToken++; var token = playToken;
  clearTimers(); fadeOutPackets();
  if (springRaf) { cancelAnimationFrame(springRaf); springRaf = null; }
  closeReading();
  if (stageOpen) { stageOpen = false; shell.setAttribute('data-stage-open', 'false'); springTo(1, function () { stage.setAttribute('data-stage', 'closed'); }); }
  pendingApproval = null; narrative = ''; blocks = []; touched = {};
  followPaused = false; inspecting = null;
  currentRun = run;
  state = initialState(); render(); renderStage({ fade: true });
  lastTrigger = trigger || null;
  $('mode-badge').textContent = 'Replay · recorded ' + run.recordedAt;
  var i = 0;
  function step() {
    if (token !== playToken) return;
    var e = run.events[i];
    apply(e); i++;
    if (i >= run.events.length) return;
    var gap = Math.max(0, Math.min(run.events[i].atMs - e.atMs, TOKENS.gapCapMs));
    later(step, Math.max(choreographyCost(e), gap));     // C3
  }
  step();
}
function cancelRun() { playToken++; clearTimers(); fadeOutPackets(); $('btn-cancel').hidden = true; say('Run cancelled.'); }

/* -- contact: one step (P2) ----------------------------------------------- */
function contactFormValues() {
  var n = $('cf-name'), em = $('cf-email'), m = $('cf-msg');
  if (!n) return pendingApproval ? pendingApproval.draft : null;
  return { name:n.value.trim(), email:em.value.trim(), message:m.value.trim(), context:'Contact Giorgi' };
}
function contactValid(d) { return !!d && d.name.length > 0 && /.+@.+\..+/.test(d.email) && d.message.length >= 10; }
function syncApproveEnabled() {
  var d = contactFormValues(), ok = !!(pendingApproval && contactValid(d));
  [$('btn-approve'), $('stage-approve')].forEach(function (b) { if (b) b.disabled = !ok; });
  [$('btn-deny'), $('stage-deny')].forEach(function (b) { if (b) b.disabled = !pendingApproval; });
  var hint = $('contact-hint');
  if (hint) hint.textContent = ok ? 'Approve and send posts this to /api/contact.'
    : 'A name, an email and at least ten characters are needed before you can approve.';
}
function approve() {
  if (!pendingApproval) return;
  var d = contactFormValues();
  if (!contactValid(d)) { say('The form is not complete yet.'); return; }
  var p = pendingApproval, started = performance.now();
  apply({ seq: state.events.length, atMs:(state.totalMs || 0) + 400, type:'approval-response',
          callId:p.callId, approvalId:p.approvalId, approved:true });
  setBlock('b_contact', { block:'contact-card', id:'b_contact', sourceIds:[], sample:false,
    state:'awaiting-approval', draft:d, message:null });
  renderStage({ fade: true });
  later(function () {
    var ms = Math.round(performance.now() - started);
    apply({ seq: state.events.length, atMs:(state.totalMs || 0) + 400 + ms, type:'tool-result',
            callId:p.callId, nodeSlug:'tool_contact_dispatch', summary:'sent', itemCount:1, durationMs:ms, sourceIds:[] });
    setBlock('b_contact', { block:'contact-card', id:'b_contact', sourceIds:[], sample:false,
      state:'sent', draft:null, message:'Sent. Giorgi replies by email.' });
    renderStage({ fade: true });
    say('Sent. Giorgi replies by email.');
  }, D.packet);
}
function deny() {
  if (!pendingApproval) return;
  var p = pendingApproval, d = contactFormValues();
  apply({ seq: state.events.length, atMs:(state.totalMs || 0) + 400, type:'approval-response',
          callId:p.callId, approvalId:p.approvalId, approved:false });
  setBlock('b_contact', { block:'contact-card', id:'b_contact', sourceIds:[], sample:false,
    state:'denied', draft:d, message:null });
  renderStage({ fade: true });
  say('Denied. Nothing was sent; your text is still in the form.');
}

/* -- the idle heartbeat ---------------------------------------------------- */
var hbTimer = null;
function startHeartbeatIfIdle() {
  stopHeartbeat();
  if (isReduced() || isMobile()) return;
  var ids = Object.keys(packetEl);
  function tick() {
    if (runAttr(state.phase) === 'running' || isReduced() || isMobile()) return;
    firePacket(ids[Math.floor(Math.random() * ids.length)], 'heartbeat');
    hbTimer = setTimeout(tick, TOKENS.heartbeat.min + Math.random() * (TOKENS.heartbeat.max - TOKENS.heartbeat.min));
  }
  hbTimer = setTimeout(tick, TOKENS.heartbeat.min + Math.random() * (TOKENS.heartbeat.max - TOKENS.heartbeat.min));
}
function stopHeartbeat() { if (hbTimer) { clearTimeout(hbTimer); hbTimer = null; } }
