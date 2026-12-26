/* KidsFS — shared fullscreen helper for the games.
   Native Fullscreen API (+ webkit prefix) on the game container, with a CSS "pseudo-fullscreen"
   fallback (fixed, inset 0, 100dvh) for iOS Safari / any browser that refuses element fullscreen.
   A container that is fullscreen gets the class .kl-fs (and .kl-pseudo-fs in the fallback). */
(function (global) {
  var doc = document;
  var pseudoEl = null;
  var tracked = [];
  var buttons = [];
  var listeners = [];

  function nativeEl() { return doc.fullscreenElement || doc.webkitFullscreenElement || null; }
  function canNative(el) {
    if (!el) return false;
    if (doc.fullscreenEnabled === false || doc.webkitFullscreenEnabled === false) return false;
    return !!(el.requestFullscreen || el.webkitRequestFullscreen);
  }
  function isActive(el) { return !!el && (nativeEl() === el || pseudoEl === el); }
  function isPseudo(el) { return !!el && pseudoEl === el; }
  function anyActive() { return !!nativeEl() || !!pseudoEl; }

  function track(el) { if (el && tracked.indexOf(el) < 0) tracked.push(el); }

  function sync() {
    tracked.forEach(function (el) {
      var on = isActive(el);
      el.classList.toggle('kl-fs', on);
      el.classList.toggle('kl-pseudo-fs', isPseudo(el));
    });
    doc.body.classList.toggle('kl-pseudo-fs-on', !!pseudoEl);
    doc.body.classList.toggle('kl-fs-on', anyActive());
    buttons.forEach(function (b) {
      var on = isActive(b._target());
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var t = on ? 'Exit fullscreen' : 'Fullscreen';
      b.title = t; b.setAttribute('aria-label', t);
    });
    listeners.slice().forEach(function (fn) { try { fn(); } catch (e) { /* */ } });
    try { doc.dispatchEvent(new CustomEvent('klfschange')); } catch (e) { /* */ }
  }

  function enterPseudo(el) {
    if (pseudoEl && pseudoEl !== el) pseudoEl.classList.remove('kl-fs', 'kl-pseudo-fs');
    pseudoEl = el;
    sync();
    try { global.scrollTo(0, 0); } catch (e) { /* */ }
  }

  function lockLandscape() {
    try {
      if (global.screen && screen.orientation && screen.orientation.lock) {
        var lp = screen.orientation.lock('landscape');
        if (lp && lp.catch) lp.catch(function () { /* not supported / not allowed */ });
      }
    } catch (e) { /* */ }
  }
  function unlockOrientation() {
    try { if (global.screen && screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* */ }
  }

  function enter(el) {
    if (!el || isActive(el)) return Promise.resolve();
    lockLandscape();
    track(el);
    if (canNative(el)) {
      var p;
      try { p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); } catch (e) { enterPseudo(el); return Promise.resolve(); }
      if (p && p.then) return p.then(function () { sync(); }, function () { enterPseudo(el); });
      return Promise.resolve();
    }
    enterPseudo(el);
    return Promise.resolve();
  }

  function exit(el) {
    unlockOrientation();
    var done = Promise.resolve();
    if (pseudoEl && (!el || pseudoEl === el)) { pseudoEl = null; sync(); }
    var ne = nativeEl();
    if (ne && (!el || ne === el)) {
      try {
        var p = (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
        if (p && p.catch) done = p.catch(function () { /* */ });
      } catch (e) { /* */ }
    }
    return done;
  }

  function toggle(el) { return isActive(el) ? exit(el) : enter(el); }

  function onNativeChange() { sync(); if (!nativeEl() && !pseudoEl) unlockOrientation(); }
  doc.addEventListener('fullscreenchange', onNativeChange);
  doc.addEventListener('webkitfullscreenchange', onNativeChange);
  // Esc leaves the pseudo-fullscreen (native fullscreen handles Esc itself).
  doc.addEventListener('keydown', function (e) {
    if (pseudoEl && (e.key === 'Escape' || e.code === 'Escape')) { e.stopPropagation(); exit(pseudoEl); }
  }, true);

  var SVG_ENTER = '<svg class="kl-fs-i kl-fs-i-enter" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SVG_EXIT = '<svg class="kl-fs-i kl-fs-i-exit" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /** Wire a button to a fullscreen target (element or getter). onAfter runs after each click (restore keyboard focus). */
  function bindButton(btn, target, onAfter) {
    var get = typeof target === 'function' ? target : function () { return target; };
    btn._target = get;
    btn.classList.add('kl-fs-btn');
    if (!btn.querySelector('svg')) btn.innerHTML = SVG_ENTER + SVG_EXIT;
    btn.type = 'button';
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var el = get();
      track(el);
      Promise.resolve(toggle(el)).then(function () { if (onAfter) onAfter(isActive(el)); });
      if (onAfter) onAfter(isActive(el));
    });
    if (buttons.indexOf(btn) < 0) buttons.push(btn);
    track(get());
    sync();
    return btn;
  }
  function unbindButton(btn) { var i = buttons.indexOf(btn); if (i >= 0) buttons.splice(i, 1); }
  function onChange(fn) { listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }

  global.KidsFS = {
    enter: enter, exit: exit, toggle: toggle, isActive: isActive, isPseudo: isPseudo,
    canNative: canNative, bindButton: bindButton, unbindButton: unbindButton, onChange: onChange, sync: sync
  };
})(window);
