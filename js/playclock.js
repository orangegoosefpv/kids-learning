/* Shared PLAY CLOCK for Space Fox Flyer + Block Quest.
   - 15 minutes of ACTIVE gameplay per kid profile, combined across both games.
   - Stored on the kid's profile (profile.flight.playSecondsLeft) so it survives reloads / switching games.
   - At 0 it flips the existing flight gate (flightLocked + questionsTowardUnlock): 10 CORRECT answers unlock both games
     and the app resets the clock to 15:00 (see applyFlightGateAnswer in app.js). */
(function (global) {
  'use strict';
  var TOTAL = 15 * 60;
  var WARN_AT = 60;
  var SAVE_EVERY = 4;
  var QUESTIONS = 10;
  var hooks = { getFp: null, save: null };
  var acc = 0;
  var listeners = [];

  function fp() { try { return hooks.getFp ? hooks.getFp() : null; } catch (e) { return null; } }
  function configure(h) { hooks = Object.assign(hooks, h || {}); acc = 0; }
  function save() { acc = 0; try { if (hooks.save) hooks.save(); } catch (e) {} }
  function left() {
    var f = fp();
    if (!f) return TOTAL;
    var v = Number(f.playSecondsLeft);
    if (!isFinite(v) || f.playSecondsLeft == null) return TOTAL;
    return Math.max(0, Math.min(TOTAL, v));
  }
  function isLocked() { var f = fp(); return !!(f && f.flightLocked); }
  function done() { var f = fp(); return f ? Math.max(0, Math.min(QUESTIONS, Number(f.questionsTowardUnlock) || 0)) : 0; }
  function format(sec) {
    sec = Math.max(0, Math.ceil(sec == null ? left() : sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function isLow() { return !isLocked() && left() <= WARN_AT; }
  function onLock(fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; }
  /** Count active gameplay seconds. Returns true if the games are (now) locked. */
  function tick(dt) {
    var f = fp();
    if (!f) return false;
    if (f.flightLocked) return true;
    if (!(dt > 0)) return false;
    var v = left() - dt;
    f.playSecondsLeft = v > 0 ? v : 0;
    acc += dt;
    if (v <= 0) {
      f.playSecondsLeft = 0;
      f.flightLocked = true;
      f.questionsTowardUnlock = 0;
      save();
      listeners.slice().forEach(function (fn) { try { fn(); } catch (e) {} });
      return true;
    }
    if (acc >= SAVE_EVERY) save();
    return false;
  }
  function flush() { if (acc > 0) save(); }
  function reset() { var f = fp(); if (f) { f.playSecondsLeft = TOTAL; save(); } }
  function setLeft(sec) {
    var f = fp(); if (!f) return;
    f.playSecondsLeft = Math.max(0, Math.min(TOTAL, sec));
    if (f.playSecondsLeft <= 0) { f.playSecondsLeft = 0.0001; tick(0.001); } else save();
  }
  global.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });

  global.PlayClock = {
    TOTAL: TOTAL, WARN_AT: WARN_AT, QUESTIONS: QUESTIONS,
    configure: configure, left: left, tick: tick, flush: flush, reset: reset, isLocked: isLocked, isLow: isLow,
    format: format, done: done, onLock: onLock,
    /* test hooks */
    fastForward: function (sec) { return tick(sec); },
    setLeft: setLeft
  };
})(window);
