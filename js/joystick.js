/* KidsStick — floating on-screen thumbstick for phones/tablets (Space Fox Flyer + Block Quest).
   - Touch / pen only (never mouse). The base appears where the thumb lands inside the "zone"; when idle a faint
     stick is drawn at a default spot so kids know where it is. Releasing re-centres it and sends zeros.
   - Tracks one pointerId, so the right-hand buttons / tap-to-mine fingers work at the same time.
   - Reports: x,y (dead-zone-corrected, -1..1), rx,ry (raw, -1..1), mag (0..1 after dead zone), angle (radians, screen space).
   Usage: var s = KidsStick.attach({ root, getZone(rootRect) -> {l,t,r,b}, getIdle(rootRect) -> {x,y}, getRadius(rootRect) });  s.state; s.release(); s.destroy(); */
(function (global) {
  var DEAD = 0.15;
  var SKIP = 'button, a, input, select, textarea, .kl-no-stick, .bq-hotbar, .bq-panel-wrap, .bq-help, .bq-lock';

  function isTouch() {
    var mm = global.matchMedia;
    return !!(('ontouchstart' in global) || (navigator.maxTouchPoints > 0) || (mm && mm('(pointer: coarse)').matches));
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function attach(o) {
    var root = o.root;
    if (!root) return null;
    var st = { active: false, x: 0, y: 0, rx: 0, ry: 0, mag: 0, angle: 0, id: null };
    var cx = 0, cy = 0, R = 52, destroyed = false, lastSig = '';
    root.style.touchAction = 'none';

    var wrap = document.createElement('div'); wrap.className = 'kl-stick idle'; wrap.setAttribute('aria-hidden', 'true');
    var base = document.createElement('div'); base.className = 'kl-stick-base';
    var knob = document.createElement('div'); knob.className = 'kl-stick-knob';
    wrap.appendChild(base); wrap.appendChild(knob); root.appendChild(wrap);

    function rootRect() { return root.getBoundingClientRect(); }
    function visible() { return root.getClientRects().length > 0 && isTouch(); }

    function place(kx, ky) {
      var bs = Math.round(R * 2.5), ks = Math.round(R * 0.95);
      base.style.width = base.style.height = bs + 'px';
      base.style.transform = 'translate(' + Math.round(cx - bs / 2) + 'px,' + Math.round(cy - bs / 2) + 'px)';
      knob.style.width = knob.style.height = ks + 'px';
      knob.style.transform = 'translate(' + Math.round(cx + kx - ks / 2) + 'px,' + Math.round(cy + ky - ks / 2) + 'px)';
    }
    function setOut(dx, dy) {
      var len = Math.hypot(dx, dy), m = Math.min(1, len / R);
      var rx = len > 0 ? dx / len * m : 0, ry = len > 0 ? dy / len * m : 0;
      st.rx = rx; st.ry = ry; st.angle = len > 0 ? Math.atan2(dy, dx) : 0;
      var eff = m < DEAD ? 0 : (m - DEAD) / (1 - DEAD);
      st.mag = eff; st.x = eff * Math.cos(st.angle); st.y = eff * Math.sin(st.angle);
      if (!eff) { st.x = 0; st.y = 0; }
      place(rx * R, ry * R);
    }
    function emit() { if (o.onChange) { try { o.onChange(st); } catch (e) { /* */ } } }

    function refresh() {
      if (destroyed) return;
      var vis = visible();
      wrap.style.display = vis ? 'block' : 'none';
      if (!vis) { if (st.active) release(); return; }
      var rr = rootRect();
      R = Math.round(o.getRadius ? o.getRadius(rr) : 52);
      root.style.setProperty('--kl-stick-r', R + 'px');
      if (!st.active) {
        var idle = o.getIdle ? o.getIdle(rr) : { x: R * 1.6, y: rr.height - R * 1.6 };
        cx = idle.x; cy = idle.y;
        var sig = Math.round(cx) + ',' + Math.round(cy) + ',' + R;
        if (sig !== lastSig) { lastSig = sig; place(0, 0); }
      }
    }
    function release() {
      var was = st.active;
      st.active = false; st.id = null; st.x = st.y = st.rx = st.ry = st.mag = 0;
      wrap.classList.remove('on'); wrap.classList.add('idle');
      lastSig = ''; refresh();
      if (was) emit();
    }

    function inZone(e) {
      var rr = rootRect(), z = o.getZone ? o.getZone(rr) : { l: 0, t: 0, r: rr.width / 2, b: rr.height };
      var px = e.clientX - rr.left, py = e.clientY - rr.top;
      if (px < z.l || px > z.r || py < z.t || py > z.b) return null;
      return { z: z, px: px, py: py };
    }
    function onDown(e) {
      if (destroyed || st.active || e.pointerType === 'mouse' || !visible()) return;
      if (e.target && e.target.closest && e.target.closest(SKIP)) return;
      var hit = inZone(e); if (!hit) return;
      refresh();
      var z = hit.z;
      // keep the whole base inside the zone (and the stage) so it never lands on a button
      cx = clamp(hit.px, z.l + R * 1.25, Math.max(z.l + R * 1.25, z.r - R * 1.25));
      cy = clamp(hit.py, z.t + R * 1.25, Math.max(z.t + R * 1.25, z.b - R * 1.25));
      st.active = true; st.id = e.pointerId;
      wrap.classList.remove('idle'); wrap.classList.add('on');
      e.preventDefault(); e.stopPropagation();
      setOut(hit.px - cx, hit.py - cy);
      emit();
    }
    function onMove(e) {
      if (!st.active || e.pointerId !== st.id) return;
      e.preventDefault(); e.stopPropagation();
      var rr = rootRect();
      setOut(e.clientX - rr.left - cx, e.clientY - rr.top - cy);
      emit();
    }
    function onUp(e) {
      if (!st.active || e.pointerId !== st.id) return;
      e.stopPropagation();
      release();
    }
    function noScroll(e) { if (st.active && e.cancelable) e.preventDefault(); }

    root.addEventListener('pointerdown', onDown, true);
    global.addEventListener('pointermove', onMove, true);
    global.addEventListener('pointerup', onUp, true);
    global.addEventListener('pointercancel', onUp, true);
    root.addEventListener('touchmove', noScroll, { passive: false });
    root.addEventListener('contextmenu', function (e) { if (st.active) e.preventDefault(); });

    var ro = null;
    try { ro = new ResizeObserver(function () { refresh(); }); ro.observe(root); } catch (e) { /* */ }
    var offFs = global.KidsFS && KidsFS.onChange ? KidsFS.onChange(function () { setTimeout(refresh, 30); setTimeout(refresh, 250); }) : null;
    global.addEventListener('orientationchange', refresh);
    global.addEventListener('resize', refresh);
    if (global.visualViewport) global.visualViewport.addEventListener('resize', refresh);
    var timer = setInterval(refresh, 400);
    refresh();

    function destroy() {
      destroyed = true; clearInterval(timer);
      root.removeEventListener('pointerdown', onDown, true);
      global.removeEventListener('pointermove', onMove, true);
      global.removeEventListener('pointerup', onUp, true);
      global.removeEventListener('pointercancel', onUp, true);
      root.removeEventListener('touchmove', noScroll);
      global.removeEventListener('orientationchange', refresh);
      global.removeEventListener('resize', refresh);
      if (global.visualViewport) global.visualViewport.removeEventListener('resize', refresh);
      if (ro) ro.disconnect(); if (offFs) offFs();
      st.active = false; st.x = st.y = st.rx = st.ry = st.mag = 0;
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      root.style.touchAction = '';
    }
    return { state: st, refresh: refresh, release: release, destroy: destroy, el: wrap, dead: DEAD };
  }

  try { if (isTouch()) document.documentElement.classList.add('kl-touch'); } catch (e) { /* */ }
  global.KidsStick = { attach: attach, isTouch: isTouch, DEAD: DEAD };
})(window);
