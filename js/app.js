/* Kids Learning Lab — UI controller */
(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let state = KidsStorage.load();
  let householdDraft = null; // working copy inside Manage kids modal
  let guestSnapshot = null;  // preserved while signed in (sign-out restores guest)

  KidsStorage.bindState(function () { return state; });

  function profile() { return KidsStorage.getProfile(state); }
  function kidGrade() { return KidsStorage.getGrade(state); }
  /** Dad (adult profile) unlocks play time by daily reading instead of the 3-correct quiz. */
  function isDadGate() { return !!(KidsStorage.isReadingGate && KidsStorage.isReadingGate(state)); }

  if (window.KidsLearn) KidsLearn.configure({
    state: function () {
      return { active: state.activeProfile | 0, prefix: KidsStorage.isHousehold(state) && state.uid ? 'hh' + state.uid : 'guest', profiles: state.profiles || [] };
    }
  });

  function persist() {
    KidsStorage.save(state);
    if (window.KidsAuth && KidsAuth.isSignedIn && KidsAuth.isSignedIn() && KidsStorage.isHousehold(state)) {
      KidsAuth.scheduleSave(state);
    }
  }

  const FLIGHT_GATE_SUBJECTS = ['Math', 'Reading', 'Spelling', 'Science'];
  const GATE_QUESTIONS = (window.PlayClock && PlayClock.QUESTIONS) || 3; // correct answers needed to unlock 15 min

  function ensureFlightProgress(fp) {
    const base = fp && typeof fp === 'object' ? fp : {};
    if (!Array.isArray(base.unlockedWorlds)) base.unlockedWorlds = [0];
    if (!base.unlockedWorlds.includes(0)) base.unlockedWorlds.push(0);
    if (typeof base.completed !== 'number') base.completed = 0;
    if (typeof base.bestScore !== 'number') base.bestScore = 0;
    if (typeof base.questionsTowardUnlock !== 'number') base.questionsTowardUnlock = 0;
    if (typeof base.flightLocked !== 'boolean') base.flightLocked = !!base.flightLocked;
    if (!base.lastShipId) base.lastShipId = 'foxjet';
    if (!base.lastUpgrades || typeof base.lastUpgrades !== 'object') {
      base.lastUpgrades = { speed: false, fire: false, shield: false, magnet: false, burst: false };
    }
    if (typeof base.points !== 'number' || base.points < 0) base.points = Math.max(0, Number(base.points) || 0);
    if (!Array.isArray(base.ownedShips)) base.ownedShips = ['scout', 'zippy', 'foxjet'];
    ['scout', 'zippy', 'foxjet'].forEach(id => {
      if (!base.ownedShips.includes(id)) base.ownedShips.push(id);
    });
    if (!base.weaponLevels || typeof base.weaponLevels !== 'object') {
      base.weaponLevels = { damage: 0, firerate: 0, multishot: 0 };
    }
    ['damage', 'firerate', 'multishot'].forEach(k => {
      if (typeof base.weaponLevels[k] !== 'number') base.weaponLevels[k] = 0;
    });
    if (!Array.isArray(base.ownedPerks)) base.ownedPerks = [];
    return base;
  }

  function isFlightGateLocked() {
    const fp = ensureFlightProgress(profile().flight);
    return !!fp.flightLocked;
  }

  function flightGateProgressLabel() {
    const fp = ensureFlightProgress(profile().flight);
    const done = Math.max(0, Math.min(GATE_QUESTIONS, Number(fp.questionsTowardUnlock) || 0));
    return 'Correct: ' + done + '/' + GATE_QUESTIONS;
  }

  /** Only CORRECT answers in gate subjects advance unlock progress. */
  function applyFlightGateAnswer(section, correct) {
    const name = String(section || '');
    const matched = FLIGHT_GATE_SUBJECTS.some(s => s.toLowerCase() === name.toLowerCase());
    if (!matched) return null;
    if (isDadGate()) return null;
    const p = profile();
    const fp = ensureFlightProgress(p.flight);
    if (!fp.flightLocked) {
      p.flight = fp;
      return null;
    }
    // Wrong answers never increment — kid must answer correctly
    if (!correct) {
      p.flight = fp;
      return { questionsTowardUnlock: fp.questionsTowardUnlock || 0, unlocked: false, locked: true, counted: false };
    }
    fp.questionsTowardUnlock = Math.min(
      GATE_QUESTIONS,
      (fp.questionsTowardUnlock || 0) + 1
    );
    let unlocked = false;
    if (fp.questionsTowardUnlock >= GATE_QUESTIONS) {
      fp.flightLocked = false;
      fp.questionsTowardUnlock = 0;
      fp.playSecondsLeft = (window.PlayClock && PlayClock.TOTAL) || 900; // 3 correct unlocks both games and resets the clock to 15:00
      unlocked = true;
    }
    p.flight = fp;
    if (unlocked && window.KidsLearn) {
      var lk = (KidsStorage.isHousehold(state) && state.uid ? 'hh' + state.uid : 'guest') + '_' + (state.activeProfile | 0);
      if (KidsLearn.supported(p.grade, p.adult)) KidsLearn.endRound({ learn: true, owner: lk, grade: p.grade });
    }
    persist();
    updateChrome();
    refreshHubStats();
    if (window.FlightGame && FlightGame.refreshLockUi) FlightGame.refreshLockUi();
    if (window.BlocksGame && BlocksGame.refreshLockUi) BlocksGame.refreshLockUi();
    return { questionsTowardUnlock: fp.questionsTowardUnlock, unlocked: unlocked, locked: fp.flightLocked, counted: true };
  }

  function trackAnswer(section, prompt, correct, detail) {
    const child = profile().name || 'Unknown';
    KidsStorage.logAnswer({
      child: child,
      subject: section,
      prompt: prompt,
      correct: !!correct,
      detail: detail || ''
    });
    // Only correct answers count toward Space Fox Flyer unlock gate (while locked)
    applyFlightGateAnswer(section, !!correct);
    if (KidsStorage.isHousehold(state)) persist();
    updateTrackerCount();
    // Quiet rewrite of linked Excel when File System Access is available
    if (window.KidsTracker && KidsTracker.updateLinkedFileQuiet) {
      KidsTracker.updateLinkedFileQuiet().catch(() => {});
    }
  }

  function updateTrackerCount() {
    const el = $('#tracker-count');
    if (!el) return;
    const n = KidsStorage.answerLogCount ? KidsStorage.answerLogCount() : 0;
    el.textContent = '📊 ' + n;
  }



  /* ---- Pre-K read-aloud (Web Speech) ---- */
  let speakTimer = null;
  let lastSpeakScript = '';

  function isPrek() { return kidGrade() === 'prek'; }

  function cancelReadAloud() {
    if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }
    KidsAudio.cancelSpeak && KidsAudio.cancelSpeak();
  }

  function setReadAloud(script, { auto = true } = {}) {
    lastSpeakScript = String(script || '').replace(/\s+/g, ' ').trim();
    KidsAudio.setSpoken && KidsAudio.setSpoken(lastSpeakScript);
    cancelReadAloud();
    if (!lastSpeakScript) return;
    if (auto && isPrek()) {
      // Short delay so UI paints; voices may load async
      speakTimer = setTimeout(() => {
        speakTimer = null;
        KidsAudio.speak && KidsAudio.speak(lastSpeakScript, { mode: 'sentence' });
      }, 280);
    }
  }

  function replayReadAloud() {
    if (!lastSpeakScript) return;
    cancelReadAloud();
    KidsAudio.speak && KidsAudio.speak(lastSpeakScript, { mode: 'sentence' });
  }

  function choicesPhrase(list) {
    const arr = (list || []).map(c => String(c));
    if (!arr.length) return '';
    if (arr.length === 1) return ` Choices: ${arr[0]}.`;
    return ` Choices: ${arr.slice(0, -1).join(', ')}, or ${arr[arr.length - 1]}.`;
  }


  function showScreen(id) {
    if (id === 'screen-home') cancelReadAloud();
    if (id !== 'screen-dad' && window.DadReading && DadReading.close) DadReading.close();
    if (id !== 'screen-flight' && window.FlightGame && FlightGame.stop) FlightGame.stop();
    if (id !== 'screen-blocks' && window.BlocksGame && BlocksGame.isActive && BlocksGame.isActive()) BlocksGame.stop();
    if (id !== 'screen-blocks3d' && window.Blocks3D && Blocks3D.isActive && Blocks3D.isActive()) Blocks3D.stop();
    $$('.screen').forEach(s => s.classList.remove('active'));
    const el = $('#' + id);
    if (el) el.classList.add('active');
    updateChrome();
  }

  function updateChrome() {
    const p = profile();
    $$('.stars-count').forEach(el => { el.textContent = String(p.stars || 0); });
    renderProfiles();
    const soundBtn = $('#btn-sound');
    if (soundBtn) {
      soundBtn.classList.toggle('active', state.soundOn !== false);
      soundBtn.classList.toggle('sound-toggle', true);
    }
  }

  function renderProfiles() {
    const row = $('#profile-row');
    if (!row) return;
    const signedIn = !!(window.KidsAuth && KidsAuth.isSignedIn && KidsAuth.isSignedIn() && KidsStorage.isHousehold(state));
    const manageBtn = signedIn
      ? `<button type="button" class="profile-edit" id="btn-edit-name" title="Manage kids">👨‍👩‍👧‍👦 Manage</button>`
      : `<button type="button" class="profile-edit" id="btn-edit-name" title="Edit names">✏️ Names</button>`;
    row.innerHTML = state.profiles.map((p, i) => `
      <button type="button" class="profile-chip ${i === state.activeProfile ? 'active' : ''}${KidsStorage.isAdultProfile && KidsStorage.isAdultProfile(p) ? ' profile-dad' : ''}" data-profile="${i}">
        <span class="avatar">${p.avatar}</span>
        <span class="profile-meta">
          <span class="profile-name">${escapeHtml(p.name)}</span>
          <span class="grade-badge">${escapeHtml(KidsStorage.gradeLabel(p.grade))}</span>
        </span>
      </button>
    `).join('') + manageBtn;

    $$('.profile-chip', row).forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeProfile = Number(btn.dataset.profile);
        persist();
        updateChrome();
        refreshHubStats();
        KidsAudio.click();
      });
    });
    if (window.KidsLearn) KidsLearn.mountHome();
    const edit = $('#btn-edit-name');
    if (edit) {
      edit.addEventListener('click', () => {
        if (signedIn) openHouseholdManager();
        else openNameEditor();
      });
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function refreshHubStats() {
    const p = profile();
    const el = $('#hub-stats');
    if (!el) return;
    const stemDone = (p.stem.completed || []).length;
    const grade = KidsStorage.gradeLabel(p.grade);
    el.innerHTML = `
      <div class="stat-pill">👤 <span>${escapeHtml(p.name)}</span> · ${escapeHtml(grade)}</div>
      <div class="stat-pill">⭐ <span>${p.stars || 0}</span></div>
      <div class="stat-pill">⏱️ Play time: <span>${window.PlayClock ? ((p.flight && p.flight.flightLocked) ? "🔒 0:00" : PlayClock.format()) : ""}</span></div>
      <div class="stat-pill">⛏️ Block Quest: <span>${blocksGoalCount()}/${(window.BlocksGame && BlocksGame.GOALS) ? BlocksGame.GOALS.length : 64}</span></div>
      <div class="stat-pill">✈️ Flyer: <span>${(p.flight && p.flight.completed) || 0}</span> · best ${ (p.flight && p.flight.bestScore) || 0 } · 🪙 ${(p.flight && p.flight.points) || 0}${(p.flight && p.flight.flightLocked) ? (isDadGate() ? ' · 🔒 Reading needed' : ' · 🔒 Correct: ' + ((p.flight.questionsTowardUnlock || 0)) + '/' + GATE_QUESTIONS) : ''}</div>
    `;
    renderDadHubCard();
    renderJourneyMap(p);
    updateTrackerCount();
    updateFlightHubHighlight();
  }

  function renderJourneyMap(p) {
    const el = $('#journey-map');
    if (!el || !p) return;
    const completed = p.stem.completed || [];
    const level = p.stem.level || 0;
    const dots = [];
    for (let i = 1; i <= 12; i++) {
      const done = completed.includes(i);
      const current = !done && (i - 1) === level;
      dots.push(`<span class="journey-dot${done ? ' done' : ''}${current ? ' current' : ''}" title="Level ${i}${done ? ' done' : ''}">${done ? '✓' : i}</span>`);
    }
    const subjects = [
      { key: 'typing', emoji: '⌨️', label: 'Typing', count: (p.typing && p.typing.completed) || 0 },
      { key: 'reading', emoji: '📖', label: 'Reading', count: (p.reading && p.reading.completed) || 0 },
      { key: 'spelling', emoji: '✏️', label: 'Spelling', count: (p.spelling && p.spelling.completed) || 0 },
      { key: 'math', emoji: '🔢', label: 'Math', count: p.math[kidGrade()] || 0 },
      { key: 'science', emoji: '🔬', label: 'Science', count: (p.science && p.science.completed) || 0 },
      { key: 'chess', emoji: '♟️', label: 'Chess', count: (p.chess && p.chess.completed) || 0 },
      { key: 'flight', emoji: '✈️', label: 'Flyer', count: (p.flight && p.flight.completed) || 0 }
    ];
    const subjHtml = subjects.map(s => {
      const met = s.count >= 1;
      return `<span class="journey-subj${met ? ' met' : ''}">${met ? '<span class="j-check">✓</span>' : '<span class="j-check" style="opacity:0.35">○</span>'} ${s.emoji} ${s.label} <span class="j-count">${s.count}</span></span>`;
    }).join('');
    el.innerHTML = `
      <h3>🗺️ My learning journey · ${escapeHtml(p.name)}</h3>
      <div class="journey-stem">
        <div class="journey-stem-label">🐵 Monkey Code path · ${completed.length}/12 levels</div>
        <div class="journey-dots" role="img" aria-label="${completed.length} of 12 Monkey Code levels complete">${dots.join('')}</div>
      </div>
      <div class="journey-subjects">${subjHtml}</div>
    `;
  }

  function confettiBurst() {
    const emojis = ['⭐', '🎉', '✨', '🌟', '💫', '🎊'];
    for (let i = 0; i < 18; i++) {
      const el = document.createElement('div');
      el.className = 'confetti';
      el.textContent = emojis[i % emojis.length];
      el.style.left = Math.random() * 100 + 'vw';
      el.style.top = (-10 - Math.random() * 20) + 'vh';
      el.style.animationDelay = (Math.random() * 0.3) + 's';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1400);
    }
  }

  function showModal({ emoji, title, body, stars, primary, secondary }) {
    const overlay = $('#modal');
    $('#modal-emoji').textContent = emoji || '🎉';
    $('#modal-title').textContent = title || 'Nice!';
    $('#modal-body').textContent = body || '';
    const starsEl = $('#modal-stars');
    if (stars) {
      starsEl.textContent = '⭐'.repeat(Math.min(5, stars)) + (stars > 5 ? ` +${stars - 5}` : '');
      starsEl.classList.remove('hidden');
    } else {
      starsEl.classList.add('hidden');
    }
    const btnP = $('#modal-primary');
    const btnS = $('#modal-secondary');
    btnP.textContent = primary?.label || 'OK';
    btnS.textContent = secondary?.label || 'Back';
    btnS.classList.toggle('hidden', !secondary);
    overlay.classList.add('show');

    const cleanup = () => {
      btnP.onclick = null;
      btnS.onclick = null;
      overlay.classList.remove('show');
    };
    btnP.onclick = () => { cleanup(); primary?.fn && primary.fn(); };
    btnS.onclick = () => { cleanup(); secondary?.fn && secondary.fn(); };
  }

  function openNameEditor() {
    const overlay = $('#modal');
    $('#modal-emoji').textContent = '✏️';
    $('#modal-title').textContent = 'Player Names';
    $('#modal-body').innerHTML = state.profiles.map((p, i) =>
      `<div class="edit-row"><label class="edit-grade">${escapeHtml(KidsStorage.gradeLabel(p.grade))}</label>
       <input class="edit-field" data-i="${i}" value="${escapeHtml(p.name)}" maxlength="16" /></div>`
    ).join('');
    $('#modal-stars').classList.add('hidden');
    const btnP = $('#modal-primary');
    const btnS = $('#modal-secondary');
    btnP.textContent = 'Save';
    btnS.textContent = 'Cancel';
    btnS.classList.remove('hidden');
    overlay.classList.add('show');
    btnP.onclick = () => {
      $$('.edit-field', overlay).forEach(inp => {
        const i = Number(inp.dataset.i);
        const fixed = KidsStorage.PROFILE_DEFAULTS[i];
        const v = inp.value.trim() || (fixed ? fixed.name : `Player ${i + 1}`);
        const canon = KidsStorage.canonicalChildName ? KidsStorage.canonicalChildName(v) : v;
        state.profiles[i].name = String(canon).slice(0, 16);
      });
      persist();
      overlay.classList.remove('show');
      updateChrome();
      KidsAudio.star();
    };
    btnS.onclick = () => overlay.classList.remove('show');
  }

  /* ================= AUTH / HOUSEHOLD ================= */

  function truncateEmail(email) {
    const s = String(email || '');
    if (s.length <= 22) return s;
    const at = s.indexOf('@');
    if (at > 0) {
      const local = s.slice(0, at);
      const domain = s.slice(at);
      const shortLocal = local.length > 10 ? local.slice(0, 8) + '…' : local;
      return (shortLocal + domain).slice(0, 28);
    }
    return s.slice(0, 20) + '…';
  }

  function renderAuthChip() {
    const pending = $('#btn-cloud-pending');
    const signIn = $('#btn-google-signin');
    const signed = $('#auth-signed-in');
    const photo = $('#auth-photo');
    const initial = $('#auth-initial');
    const emailEl = $('#auth-email');
    const enabled = !!(window.KidsAuth && KidsAuth.isEnabled && KidsAuth.isEnabled());
    const user = window.KidsAuth && KidsAuth.getUser ? KidsAuth.getUser() : null;

    if (pending) pending.hidden = enabled;
    if (signIn) signIn.hidden = !enabled || !!user;
    if (signed) signed.hidden = !enabled || !user;

    if (user && signed) {
      const em = user.email || user.displayName || 'Signed in';
      if (emailEl) {
        emailEl.textContent = truncateEmail(em);
        emailEl.title = em;
      }
      if (user.photoURL && photo) {
        photo.src = user.photoURL;
        photo.hidden = false;
        if (initial) initial.hidden = true;
      } else {
        if (photo) photo.hidden = true;
        if (initial) {
          initial.hidden = false;
          initial.textContent = (user.displayName || user.email || 'P').charAt(0).toUpperCase();
        }
      }
    }
  }

  function applyState(next, { persistNow = true } = {}) {
    state = next;
    KidsStorage.clampActiveProfile(state);
    if (persistNow) persist();
    updateChrome();
    refreshHubStats();
    renderAuthChip();
  }

  async function onAuthUser(user) {
    renderAuthChip();
    if (!window.KidsAuth || !KidsAuth.isEnabled()) return;

    if (!user) {
      // Sign-out → restore guest snapshot / guest localStorage (never wipe guest)
      if (KidsStorage.isHousehold(state)) {
        const guest = guestSnapshot || KidsStorage.loadGuest();
        guestSnapshot = null;
        applyState(guest, { persistNow: false });
        // Ensure guest key still intact; do not overwrite with household
        KidsStorage.save(guest);
      } else {
        renderAuthChip();
      }
      return;
    }

    // Keep a guest snapshot so sign-out can return without wiping guest data
    if (!KidsStorage.isHousehold(state)) {
      guestSnapshot = KidsStorage.loadGuest();
    }

    try {
      const household = await KidsAuth.adoptHouseholdAfterLogin(user);
      if (household) {
        applyState(household, { persistNow: true });
      }
    } catch (e) {
      console.warn('[KidsAuth] adopt household failed', e);
      const cached = KidsStorage.loadCloudCache(user.uid);
      if (cached) applyState(cached, { persistNow: true });
    }
  }

  async function handleGoogleSignIn() {
    KidsAudio.click();
    if (!KidsAuth.isEnabled()) {
      openCloudHelp();
      return;
    }
    const btn = $('#btn-google-signin');
    if (btn) btn.disabled = true;
    try {
      const r = await KidsAuth.signInWithGoogle();
      if (!r.ok && !r.redirect && !r.cancelled) {
        showModal({
          emoji: '☁️',
          title: 'Sign-in needed a nudge',
          body: r.error || 'Could not sign in with Google. Try again, or continue as guest.',
          primary: { label: 'OK' }
        });
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleSignOut() {
    KidsAudio.click();
    if (window.KidsAuth && KidsAuth.flushSave) KidsAuth.flushSave();
    await KidsAuth.signOut();
    // onAuthUser(null) restores guest
  }

  function openCloudHelp() {
    const overlay = $('#modal-cloud-help');
    if (overlay) overlay.classList.add('show');
  }

  function closeCloudHelp() {
    const overlay = $('#modal-cloud-help');
    if (overlay) overlay.classList.remove('show');
  }

  function openHouseholdManager() {
    if (!KidsStorage.isHousehold(state)) {
      openNameEditor();
      return;
    }
    householdDraft = {
      profiles: state.profiles.map(p => KidsStorage.normalizeProfile(p))
    };
    renderHouseholdList();
    const overlay = $('#modal-household');
    if (overlay) overlay.classList.add('show');
  }

  function closeHouseholdManager() {
    householdDraft = null;
    const overlay = $('#modal-household');
    if (overlay) overlay.classList.remove('show');
  }

  function renderHouseholdList() {
    const list = $('#household-list');
    const countEl = $('#household-count');
    const addBtn = $('#btn-add-kid');
    if (!list || !householdDraft) return;
    const avatars = KidsStorage.AVATAR_CHOICES || [];
    list.innerHTML = householdDraft.profiles.map((p, i) => {
      const picks = avatars.map(a =>
        `<button type="button" class="avatar-pick ${a === p.avatar ? 'selected' : ''}" data-i="${i}" data-avatar="${a}" title="${a}">${a}</button>`
      ).join('');
      return `<div class="household-kid" data-i="${i}">
        <div class="avatar-picker" aria-label="Avatar">${picks}</div>
        <div class="household-kid-fields">
          <input type="text" maxlength="16" data-field="name" data-i="${i}" value="${escapeHtml(p.name)}" placeholder="Name" aria-label="Kid name" />
          <select data-field="grade" data-i="${i}" aria-label="Grade">
            <option value="prek" ${p.grade === 'prek' ? 'selected' : ''}>Pre-K</option>
            <option value="grade2" ${p.grade === 'grade2' ? 'selected' : ''}>Grade 2</option>
            <option value="grade3" ${p.grade === 'grade3' ? 'selected' : ''}>Grade 3</option>
          </select>
        </div>
        <button type="button" class="btn-remove-kid" data-remove="${i}" ${householdDraft.profiles.length <= 1 ? 'disabled' : ''}>Remove</button>
      </div>`;
    }).join('');

    if (countEl) {
      countEl.textContent = `${householdDraft.profiles.length} / ${KidsStorage.MAX_KIDS} kids`;
    }
    if (addBtn) {
      addBtn.disabled = householdDraft.profiles.length >= KidsStorage.MAX_KIDS;
    }

    $$('.avatar-pick', list).forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.i);
        householdDraft.profiles[i].avatar = btn.dataset.avatar;
        renderHouseholdList();
      });
    });
    $$('input[data-field="name"]', list).forEach(inp => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.i);
        householdDraft.profiles[i].name = inp.value;
      });
    });
    $$('select[data-field="grade"]', list).forEach(sel => {
      sel.addEventListener('change', () => {
        const i = Number(sel.dataset.i);
        householdDraft.profiles[i].grade = sel.value;
      });
    });
    $$('[data-remove]', list).forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.remove);
        const kid = householdDraft.profiles[i];
        if (householdDraft.profiles.length <= 1) return;
        if (KidsStorage.kidHasProgress(kid)) {
          const ok = confirm(`Remove ${kid.name || 'this kid'}? They have stars or progress that will be lost from this household.`);
          if (!ok) return;
        }
        householdDraft.profiles.splice(i, 1);
        renderHouseholdList();
      });
    });
  }

  function addKidToDraft() {
    if (!householdDraft) return;
    if (householdDraft.profiles.length >= KidsStorage.MAX_KIDS) return;
    const n = householdDraft.profiles.length + 1;
    const avatars = KidsStorage.AVATAR_CHOICES || ['🦊'];
    householdDraft.profiles.push(KidsStorage.makeBlankKid({
      name: 'Kid ' + n,
      avatar: avatars[n % avatars.length],
      grade: 'prek'
    }));
    renderHouseholdList();
  }

  function saveHouseholdManager() {
    if (!householdDraft) return;
    // Pull latest name values from inputs
    const list = $('#household-list');
    if (list) {
      $$('input[data-field="name"]', list).forEach(inp => {
        const i = Number(inp.dataset.i);
        if (householdDraft.profiles[i]) {
          const v = inp.value.trim() || ('Kid ' + (i + 1));
          householdDraft.profiles[i].name = KidsStorage.canonicalChildName(v).slice(0, 16);
        }
      });
      $$('select[data-field="grade"]', list).forEach(sel => {
        const i = Number(sel.dataset.i);
        if (householdDraft.profiles[i]) householdDraft.profiles[i].grade = sel.value;
      });
    }
    if (!householdDraft.profiles.length) {
      alert('Keep at least one kid.');
      return;
    }
    state.profiles = householdDraft.profiles.map(p => KidsStorage.normalizeProfile(p));
    KidsStorage.clampActiveProfile(state);
    persist();
    closeHouseholdManager();
    updateChrome();
    refreshHubStats();
    KidsAudio.star();
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.();
    }
  }

  function toggleSound() {
    state.soundOn = !state.soundOn;
    persist();
    updateChrome();
    if (!state.soundOn) cancelReadAloud();
    else KidsAudio.click();
  }

  /* ================= TYPING ================= */
  let typingDone = false;
  let typingAwaitEnter = false;

  function openTyping() {
    cancelReadAloud();
    showScreen('screen-typing');
    TypingGame.setLevel(profile().typing.level || 0);
    renderTypingLevels();
    startTypingRound();
  }

  function renderTypingLevels() {
    const wrap = $('#typing-levels');
    wrap.innerHTML = TypingGame.getLevels().map((lv, i) =>
      `<button type="button" class="level-pill ${i === TypingGame.getState().levelIdx ? 'active' : ''}" data-lv="${i}">${lv.name}</button>`
    ).join('');
    $$('.level-pill', wrap).forEach(btn => {
      btn.addEventListener('click', () => {
        TypingGame.setLevel(Number(btn.dataset.lv));
        state.profiles[state.activeProfile].typing.level = Number(btn.dataset.lv);
        persist();
        renderTypingLevels();
        startTypingRound();
        KidsAudio.click();
      });
    });
  }

  function startTypingRound() {
    typingDone = false;
    typingAwaitEnter = false;
    const lv = TypingGame.getLevel();
    $('#typing-hint').textContent = lv.hint;
    TypingGame.renderTarget($('#typing-target'));
    const input = $('#typing-input');
    input.value = '';
    input.disabled = false;
    input.readOnly = false;
    input.focus();
    updateTypingMeta();
    $('#typing-streak').textContent = '';
    $('#typing-feedback').textContent = '';
    $('#typing-feedback').className = 'feedback';
    $('#typing-next-row')?.classList.add('hidden');
    setReadAloud('Type the letters you see.');
  }

  function updateTypingMeta() {
    const s = TypingGame.getState();
    $('#typing-wpm').textContent = String(s.wpm);
    $('#typing-acc').textContent = String(s.accuracy) + '%';
    $('#typing-streak-num').textContent = String(s.streak);
  }

  function onTypingInput(e) {
    if (typingAwaitEnter) return;
    const input = e.target;
    const s0 = TypingGame.getState();
    let val = input.value;
    if (val.length < s0.typed.length) {
      input.value = s0.typed;
      return;
    }
    while (TypingGame.getState().typed.length < val.length && !typingDone) {
      const ch = val[TypingGame.getState().typed.length];
      const res = TypingGame.onKey(ch);
      if (!res) break;
      TypingGame.renderTarget($('#typing-target'));
      updateTypingMeta();
      if (res.ok === false) {
        $('#typing-streak').textContent = 'Keep going!';
        input.value = TypingGame.getState().typed;
        break;
      }
      if (res.streak >= 5 && res.streak % 5 === 0) {
        $('#typing-streak').textContent = `🔥 ${res.streak} streak!`;
      }
      if (res.done) {
        typingDone = true;
        finishTypingRound(res);
        break;
      }
    }
  }

  function finishTypingRound(res) {
    const p = profile();
    p.typing.completed = (p.typing.completed || 0) + 1;
    if (res.wpm > (p.typing.bestWpm || 0)) p.typing.bestWpm = res.wpm;
    let stars = 1;
    if (res.accuracy >= 90) stars++;
    if (res.wpm >= 15) stars++;
    const target = TypingGame.getState().target || '';
    trackAnswer('Typing', target, true, res.wpm + ' WPM · ' + res.accuracy + '%');
    KidsStorage.addStars(state, stars);
    KidsAudio.star();
    confettiBurst();
    typingAwaitEnter = true;
    const input = $('#typing-input');
    // readOnly (not disabled) so Enter still reaches keydown listeners
    input.readOnly = true;
    input.disabled = false;
    input.blur();
    $('#typing-feedback').textContent = `Done! ${res.wpm} WPM · ${res.accuracy}% · +${stars}⭐`;
    $('#typing-feedback').className = 'feedback ok';
    $('#typing-next-row')?.classList.remove('hidden');
    updateChrome();
  }

  function advanceTyping() {
    if (!typingAwaitEnter) return;
    cancelReadAloud();
    TypingGame.nextPrompt();
    startTypingRound();
  }

  /* ================= MATH ================= */
  let mathAwaitEnter = false;
  let mathGateRetry = false;
  let mathAdvanceTimer = null;

  function openMath() {
    cancelReadAloud();
    showScreen('screen-math');
    mathAwaitEnter = false;
    if (mathAdvanceTimer) { clearTimeout(mathAdvanceTimer); mathAdvanceTimer = null; }
    // Grade lock: jump straight into profile grade — no picker
    $('#math-course-pick').classList.add('hidden');
    startMathCourse(kidGrade());
  }

  function startMathCourse(id) {
    MathCourse.start(id);
    mathAwaitEnter = false;
    mathGateRetry = false;
    $('#math-course-pick').classList.add('hidden');
    $('#math-play').classList.remove('hidden');
    const c = MathCourse.COURSES[id];
    $('#math-title').textContent = `${c.emoji} ${c.name}`;
    renderMathProblem();
  }

  function renderMathProblem() {
    const st = MathCourse.getState();
    if (st.round >= st.total) {
      finishMathCourse();
      return;
    }
    mathAwaitEnter = false;
    if (mathAdvanceTimer) { clearTimeout(mathAdvanceTimer); mathAdvanceTimer = null; }
    const prob = st.problem;
    const pct = Math.round((st.round / st.total) * 100);
    $('#math-progress-fill').style.width = pct + '%';
    $('#math-round-label').textContent = `${st.round + 1} / ${st.total} · ⭐ ${st.score}`;
    $('#math-feedback').textContent = '';
    $('#math-feedback').className = 'feedback';
    const teachEl = $('#math-teach');
    if (teachEl) { teachEl.classList.add('hidden'); teachEl.innerHTML = ''; }
    $('#math-next-row')?.classList.add('hidden');

    const prompt = $('#math-prompt');
    const visual = $('#math-visual');
    const choices = $('#math-choices');
    const typedRow = $('#math-typed-row');
    visual.innerHTML = '';
    choices.innerHTML = '';
    typedRow.classList.add('hidden');
    choices.classList.remove('hidden');

    if (prob.compare) {
      prompt.textContent = prob.prompt;
      visual.innerHTML = prob.compare.map(c =>
        `<div style="text-align:center;padding:8px;"><div>${c.visualArr.join('')}</div></div>`
      ).join('<div style="font-size:1.5rem;align-self:center;">vs</div>');
    } else if (prob.bigNumber != null) {
      prompt.textContent = prob.prompt;
      visual.innerHTML = `<div style="font-size:4rem;font-weight:900;color:#7c5cff;">${prob.bigNumber}</div>`;
    } else {
      prompt.textContent = prob.prompt;
      if (prob.visualArr && prob.visualArr.length) {
        visual.innerHTML = prob.visualArr.map(e => `<span>${e}</span>`).join('');
      }
    }

    if (prob.mode === 'typed') {
      choices.classList.add('hidden');
      typedRow.classList.remove('hidden');
      const inp = $('#math-answer-input');
      inp.value = '';
      inp.readOnly = false;
      inp.disabled = false;
      const submitBtn = $('#math-submit');
      if (submitBtn) submitBtn.disabled = false;
      inp.focus();
      $('#math-submit').onclick = () => {
        if (mathAwaitEnter) { advanceMath(); return; }
        submitMath(inp.value);
      };
      inp.onkeydown = (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        e.stopPropagation();
        if (mathAwaitEnter) advanceMath();
        else submitMath(inp.value);
      };
    } else {
      (prob.choices || []).forEach(ch => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-btn';
        btn.textContent = String(ch);
        btn.addEventListener('click', () => {
          if (MathCourse.getState().locked || mathAwaitEnter) return;
          submitMath(ch, btn);
        });
        choices.appendChild(btn);
      });
    }

    let mathScript = String(prob.prompt || '');
    if (prob.bigNumber != null) mathScript += ` The number is ${prob.bigNumber}.`;
    if (prob.mode !== 'typed' && prob.choices && prob.choices.length) {
      mathScript += choicesPhrase(prob.choices);
    } else if (prob.mode === 'typed') {
      mathScript += ' Type your answer.';
    }
    setReadAloud(mathScript);
  }

  function showMathTeach(prob, correct) {
    const el = $('#math-teach');
    if (!el) return;
    const vis = (MathCourse.visualFor || (typeof MathGame !== 'undefined' && MathGame.visualFor))
      ? (MathCourse.visualFor || MathGame.visualFor)(prob, correct)
      : null;
    if (!vis) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('hidden');
    el.innerHTML = `
      <div class="math-teach-title">${escapeHtml(vis.title || 'See why')}</div>
      <div class="math-teach-visual">${vis.html || ''}</div>
      ${vis.hint ? `<div class="math-teach-hint">${escapeHtml(vis.hint)}</div>` : ''}
      <div class="math-teach-answer">Answer: ${escapeHtml(String(correct))}</div>
    `;
  }

  function submitMath(answer, btnEl) {
    const res = MathCourse.check(answer);
    if (!res) return;
    const prob = MathCourse.getState().problem;
    const gateLocked = isFlightGateLocked();
    trackAnswer('Math', (prob && prob.prompt) || 'Math problem', res.ok, 'answer: ' + answer);
    mathGateRetry = false;
    if (btnEl) {
      btnEl.classList.add(res.ok ? 'correct' : 'wrong');
      // While flyer is locked, do not reveal the answer — kid must retry same question
      if (!res.ok && !gateLocked) {
        $$('.choice-btn', $('#math-choices')).forEach(b => {
          if (Number(b.textContent) === Number(res.correct)) b.classList.add('correct');
        });
      }
    }
    if (res.ok) {
      $('#math-feedback').textContent = '⭐ Yes!';
      $('#math-feedback').className = 'feedback ok';
      const teachEl = $('#math-teach');
      if (teachEl) { teachEl.classList.add('hidden'); teachEl.innerHTML = ''; }
    } else if (gateLocked) {
      mathGateRetry = true;
      const teachEl = $('#math-teach');
      if (teachEl) { teachEl.classList.add('hidden'); teachEl.innerHTML = ''; }
      $('#math-feedback').textContent = 'Try again — only correct answers count! (' + flightGateProgressLabel() + ')';
      $('#math-feedback').className = 'feedback bad';
    } else {
      $('#math-feedback').textContent = 'Let\'s see how it works';
      $('#math-feedback').className = 'feedback bad';
      showMathTeach(prob, res.correct);
    }

    mathAwaitEnter = true;
    $('#math-next-row')?.classList.remove('hidden');
    if (mathAdvanceTimer) { clearTimeout(mathAdvanceTimer); mathAdvanceTimer = null; }
    // Manual Next only — give time to review teach visuals / correct answer
    if (res.ok) {
      const stillLocked = isFlightGateLocked();
      if (gateLocked && !stillLocked) {
        $('#math-feedback').textContent = '⭐ Yes! Flight unlocked — tap Next when ready.';
      } else if (gateLocked) {
        $('#math-feedback').textContent = '⭐ Yes! ' + flightGateProgressLabel() + ' — tap Next when ready.';
      } else {
        $('#math-feedback').textContent = '⭐ Yes! Tap Next when ready.';
      }
    } else if (gateLocked) {
      $('#math-feedback').textContent = 'Try again — only correct answers count! (' + flightGateProgressLabel() + ') Tap Next to retry.';
    } else {
      $('#math-feedback').textContent = "Let's see how it works — tap Next when you're ready.";
    }
    // Lock further answers until Next
    $$('.choice-btn', $('#math-choices')).forEach(b => { b.disabled = true; });
    const typedInp = $('#math-answer-input');
    if (typedInp) { typedInp.readOnly = true; }
    const submitBtn = $('#math-submit');
    if (submitBtn) submitBtn.disabled = true;
  }

  function advanceMath() {
    if (!mathAwaitEnter) return;
    mathAwaitEnter = false;
    cancelReadAloud();
    if (mathAdvanceTimer) { clearTimeout(mathAdvanceTimer); mathAdvanceTimer = null; }
    $('#math-next-row')?.classList.add('hidden');
    if (mathGateRetry) {
      mathGateRetry = false;
      MathCourse.retrySame();
      renderMathProblem();
      return;
    }
    MathCourse.next();
    const st = MathCourse.getState();
    if (st.round >= st.total) finishMathCourse();
    else renderMathProblem();
  }

  function finishMathCourse() {
    const st = MathCourse.getState();
    const p = profile();
    const key = st.courseId;
    const stars = Math.max(1, Math.round((st.score / st.total) * 5));
    if ((p.math[key] || 0) < st.score) p.math[key] = st.score;
    KidsStorage.addStars(state, stars);
    confettiBurst();
    KidsAudio.star();
    showModal({
      emoji: '🔢',
      title: 'Math complete!',
      body: `You got ${st.score} / ${st.total} correct.`,
      stars,
      primary: { label: 'Play again', fn: () => startMathCourse(st.courseId) },
      secondary: { label: 'Home', fn: () => { showScreen('screen-home'); refreshHubStats(); } }
    });
    refreshHubStats();
  }

  /* ================= READING ================= */
  let readingAwaitEnter = false;
  let readingGateRetry = false;
  let readingSentences = [];
  let readingSentenceIdx = 0;

  function openReading() {
    cancelReadAloud();
    showScreen('screen-reading');
    readingAwaitEnter = false;
    readingGateRetry = false;
    readingSentences = [];
    readingSentenceIdx = 0;
    ReadingGame.start(kidGrade());
    $('#reading-title').textContent = `📖 Reading · ${KidsStorage.gradeLabel(kidGrade())}`;
    const speak = $('#reading-speak');
    if (speak) speak.title = kidGrade() === 'grade2' ? 'Read to me' : 'Read aloud';
    renderReading();
  }

  function paintReadingAssist() {
    const view = $('#reading-chunk-view');
    const pos = $('#reading-sent-pos');
    if (!view) return;
    if (!readingSentences.length) {
      view.innerHTML = '';
      if (pos) pos.textContent = '';
      return;
    }
    view.innerHTML = readingSentences.map((s, i) => {
      const words = String(s).split(/(\s+)/).map(tok => {
        if (/^\s+$/.test(tok) || !tok) return escapeHtml(tok);
        return `<span class="reading-word" tabindex="0" role="button" data-word="${escapeHtml(tok)}">${escapeHtml(tok)}</span>`;
      }).join('');
      return `<div class="reading-sentence ${i === readingSentenceIdx ? 'active' : ''}" role="button" tabindex="0" data-si="${i}">${words}</div>`;
    }).join('');
    if (pos) pos.textContent = `Sentence ${readingSentenceIdx + 1} / ${readingSentences.length}`;
    $$('.reading-sentence', view).forEach(el => {
      const activate = () => {
        readingSentenceIdx = Number(el.dataset.si) || 0;
        paintReadingAssist();
        KidsAudio.click();
      };
      el.addEventListener('click', (e) => {
        if (e.target.classList.contains('reading-word')) return;
        activate();
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
      });
    });
    $$('.reading-word', view).forEach(el => {
      const speakWord = (e) => {
        e.stopPropagation();
        const w = el.dataset.word || el.textContent;
        KidsAudio.speak && KidsAudio.speak(w, { mode: 'word' });
      };
      el.addEventListener('click', speakWord);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); speakWord(e); }
      });
    });
  }

  function hearCurrentSentence() {
    if (!readingSentences.length) {
      replayReadAloud();
      return;
    }
    const s = readingSentences[readingSentenceIdx] || readingSentences[0];
    KidsAudio.speak && KidsAudio.speak(s, { mode: 'sentence' });
  }

  function shiftReadingSentence(delta) {
    if (!readingSentences.length) return;
    readingSentenceIdx = Math.max(0, Math.min(readingSentences.length - 1, readingSentenceIdx + delta));
    paintReadingAssist();
  }

  function renderReading() {
    const st = ReadingGame.getState();
    if (st.done) {
      finishReading();
      return;
    }
    readingAwaitEnter = false;
    const q = st.question;
    const pct = Math.round((st.round / st.total) * 100);
    $('#reading-progress-fill').style.width = pct + '%';
    $('#reading-round-label').textContent = `${st.round + 1} / ${st.total} · ⭐ ${st.score}`;
    $('#reading-feedback').textContent = '';
    $('#reading-feedback').className = 'feedback';
    $('#reading-next-row')?.classList.add('hidden');

    const showEl = $('#reading-show');
    const passEl = $('#reading-passage');
    const assistEl = $('#reading-assist');
    const prompt = $('#reading-prompt');
    const choices = $('#reading-choices');
    choices.innerHTML = '';
    readingSentences = [];
    readingSentenceIdx = 0;

    if (q.mode === 'prek' || q.mode === 'phonics') {
      passEl.classList.add('hidden');
      if (assistEl) assistEl.classList.add('hidden');
      showEl.classList.remove('hidden');
      showEl.textContent = q.show || '';
      prompt.textContent = q.prompt;
    } else if (q.mode === 'chunked' && q.sentences && q.sentences.length) {
      // Grade 2 early-reader: one sentence at a time + Hear it / word tap
      showEl.classList.remove('hidden');
      showEl.textContent = q.emoji || '';
      passEl.classList.add('hidden');
      if (assistEl) assistEl.classList.remove('hidden');
      readingSentences = q.sentences.slice();
      readingSentenceIdx = 0;
      paintReadingAssist();
      prompt.textContent = `Q${q.qNum}/${q.qTotal}: ${q.prompt}`;
    } else {
      showEl.classList.add('hidden');
      if (assistEl) assistEl.classList.add('hidden');
      passEl.classList.remove('hidden');
      passEl.textContent = q.passage;
      prompt.textContent = `Q${q.qNum}/${q.qTotal}: ${q.prompt}`;
    }

    (q.choices || []).forEach(ch => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.textContent = String(ch);
      btn.addEventListener('click', () => {
        if (ReadingGame.getState().locked || readingAwaitEnter) return;
        submitReading(ch, btn);
      });
      choices.appendChild(btn);
    });

    let readScript = '';
    if (q.mode === 'prek' || q.mode === 'phonics') {
      if (q.prompt) {
        if (q.show) readScript += `Look. `;
        readScript += String(q.prompt);
      } else if (q.show) {
        readScript += String(q.show);
      }
    } else if (q.sentences && q.sentences.length) {
      // Store full passage for header 🔊; grade2 uses Hear-it for one sentence
      readScript += q.sentences.join(' ') + ' ';
      readScript += String(q.prompt || '');
    } else {
      if (q.passage) readScript += `${q.passage} `;
      readScript += String(q.prompt || '');
    }
    readScript += choicesPhrase(q.choices);
    // Pre-K auto; grade2 chunked stays quiet until Hear it (avoid dumping full block)
    const autoSpeak = isPrek();
    setReadAloud(readScript, { auto: autoSpeak });
  }

  function submitReading(answer, btnEl) {
    const res = ReadingGame.check(answer);
    if (!res) return;
    const q = ReadingGame.getState().question;
    const gateLocked = isFlightGateLocked();
    trackAnswer('Reading', (q && (q.prompt || q.show)) || 'Reading', res.ok, 'answer: ' + answer);
    readingGateRetry = false;
    if (btnEl) {
      btnEl.classList.add(res.ok ? 'correct' : 'wrong');
      if (!res.ok && !gateLocked) {
        $$('.choice-btn', $('#reading-choices')).forEach(b => {
          if (b.textContent === String(res.correct)) b.classList.add('correct');
        });
      }
    }
    if (res.ok) {
      const stillLocked = isFlightGateLocked();
      if (gateLocked && !stillLocked) {
        $('#reading-feedback').textContent = '⭐ Yes! Flight unlocked!';
      } else if (gateLocked) {
        $('#reading-feedback').textContent = '⭐ Yes! ' + flightGateProgressLabel();
      } else {
        $('#reading-feedback').textContent = '⭐ Yes!';
      }
      $('#reading-feedback').className = 'feedback ok';
    } else if (gateLocked) {
      readingGateRetry = true;
      $('#reading-feedback').textContent = 'Try again — only correct answers count! (' + flightGateProgressLabel() + ')';
      $('#reading-feedback').className = 'feedback bad';
    } else {
      $('#reading-feedback').textContent = `Answer: ${res.correct}`;
      $('#reading-feedback').className = 'feedback bad';
    }
    readingAwaitEnter = true;
    $('#reading-next-row')?.classList.remove('hidden');
  }

  function advanceReading() {
    if (!readingAwaitEnter) return;
    readingAwaitEnter = false;
    cancelReadAloud();
    if (readingGateRetry) {
      readingGateRetry = false;
      ReadingGame.retrySame();
      renderReading();
      return;
    }
    ReadingGame.next();
    const st = ReadingGame.getState();
    if (st.done) finishReading();
    else renderReading();
  }

  function finishReading() {
    const st = ReadingGame.getState();
    const p = profile();
    if (!p.reading) p.reading = { completed: 0 };
    p.reading.completed = (p.reading.completed || 0) + 1;
    const stars = Math.max(1, Math.round((st.score / st.total) * 4));
    KidsStorage.addStars(state, stars);
    confettiBurst();
    KidsAudio.star();
    showModal({
      emoji: '📖',
      title: 'Reading complete!',
      body: `You got ${st.score} / ${st.total} correct.`,
      stars,
      primary: { label: 'Play again', fn: () => openReading() },
      secondary: { label: 'Home', fn: () => { showScreen('screen-home'); refreshHubStats(); } }
    });
    refreshHubStats();
  }

  /* ================= SPELLING ================= */
  let spellingMemTimer = null;

  function openSpelling() {
    cancelReadAloud();
    showScreen('screen-spelling');
    if (spellingMemTimer) clearTimeout(spellingMemTimer);
    SpellingGame.start(kidGrade());
    $('#spelling-title').textContent = `✏️ Spelling · ${KidsStorage.gradeLabel(kidGrade())}`;
    const spSpeak = $('#spelling-speak');
    if (spSpeak) spSpeak.title = kidGrade() === 'grade2' ? 'Read to me' : 'Read aloud';
    renderSpelling();
  }

  function renderSpelling() {
    const st = SpellingGame.getState();
    $('#spelling-emoji').textContent = st.emoji || '';
    $('#spelling-feedback').textContent = '';
    $('#spelling-feedback').className = 'feedback';
    $('#spelling-next-row')?.classList.add('hidden');
    const input = $('#spelling-input');
    input.value = '';
    input.disabled = false;
    input.readOnly = false;

    const wordEl = $('#spelling-word');
    const scramEl = $('#spelling-scramble');

    if (st.awaitEnter) {
      wordEl.textContent = st.word;
      wordEl.classList.remove('hidden-word', 'model-word');
      scramEl.textContent = '';
      input.readOnly = true;
      input.disabled = false;
      input.blur();
      $('#screen-spelling')?.classList.remove('spelling-correcting');
      $('#spelling-next-row')?.classList.remove('hidden');
      return;
    }

    if (st.correcting) {
      // Should not normally hit via renderSpelling start, but keep scaffold ready
      wordEl.textContent = st.word;
      wordEl.classList.remove('hidden-word');
      wordEl.classList.add('model-word');
      scramEl.textContent = '👀 Copy it';
      $('#spelling-hint').textContent = '🔁 Try again!';
      input.value = '';
      input.disabled = false;
      input.readOnly = false;
      input.focus();
      $('#screen-spelling')?.classList.add('spelling-correcting');
      $('#spelling-next-row')?.classList.add('hidden');
      return;
    }

    // Memorize beat: show word briefly, then hide / show scramble
    wordEl.textContent = st.word;
    wordEl.classList.remove('hidden-word', 'model-word');
    $('#screen-spelling')?.classList.remove('spelling-correcting');
    scramEl.textContent = '';
    $('#spelling-hint').textContent = '👀 Look!';
    input.disabled = true;
    input.readOnly = false;

    const letters = st.word.split('').join(', ');
    setReadAloud(`Look carefully. The word is ${st.word}. ${letters}.`, { auto: isPrek() });

    if (spellingMemTimer) clearTimeout(spellingMemTimer);
    spellingMemTimer = setTimeout(() => {
      SpellingGame.hideWord();
      SpellingGame.beginTyping();
      wordEl.textContent = '•'.repeat(st.word.length);
      wordEl.classList.add('hidden-word');
      scramEl.textContent = kidGrade() === 'prek' ? '' : `Letters: ${st.scrambled}`;
      $('#spelling-hint').textContent = '⌨️ Type it!';
      input.disabled = false;
      input.readOnly = false;
      input.focus();
      // Keep full word on 🔊 replay; only nudge prek to type now
      lastSpeakScript = `Look carefully. The word is ${st.word}. ${letters}. Now type the word.`;
      KidsAudio.setSpoken && KidsAudio.setSpoken(lastSpeakScript);
      if (isPrek()) {
        KidsAudio.cancelSpeak && KidsAudio.cancelSpeak();
        KidsAudio.speak && KidsAudio.speak('Now type the word.', { mode: 'phrase' });
      }
    }, kidGrade() === 'prek' ? 3200 : 1800);
  }

  function submitSpelling() {
    const st = SpellingGame.getState();
    if (st.awaitEnter) {
      advanceSpelling();
      return;
    }
    if (st.phase !== 'typing' && st.phase !== 'hide' && st.phase !== 'show' && st.phase !== 'correcting') return;
    const input = $('#spelling-input');
    const typed = input.value;
    const res = SpellingGame.check(typed);
    if (!res) return;

    const wordEl = $('#spelling-word');

    if (res.correcting && res.stillCorrecting && !res.ok) {
      // First miss OR still wrong during correction — show model, clear, require re-type
      const wasAlreadyCorrecting = st.phase === 'correcting';
      // Only log the initial miss once as incorrect (not every failed retype)
      if (!wasAlreadyCorrecting) {
        trackAnswer('Spelling', 'Spell: ' + (res.correct || st.word), false, 'typed: ' + typed + ' · miss → correcting');
      }
      wordEl.textContent = res.correct;
      wordEl.classList.remove('hidden-word');
      wordEl.classList.add('model-word');
      $('#spelling-scramble').textContent = '👀 Copy it';
      $('#spelling-feedback').textContent = '🔁 Try again!';
      $('#spelling-feedback').className = 'feedback bad';
      $('#spelling-hint').textContent = '⌨️ Type it!';
      input.value = '';
      input.readOnly = false;
      input.disabled = false;
      input.focus();
      $('#screen-spelling')?.classList.add('spelling-correcting');
      $('#spelling-next-row')?.classList.add('hidden');
      return;
    }

    // Success — either first-try or corrected after miss
    const detail = res.correctedAfterMiss
      ? 'typed: ' + typed + ' · corrected after miss'
      : 'typed: ' + typed;
    trackAnswer('Spelling', 'Spell: ' + (res.correct || st.word), true, detail);

    input.readOnly = true;
    input.disabled = false;
    input.blur();
    wordEl.textContent = res.correct;
    wordEl.classList.remove('hidden-word', 'model-word');
    $('#spelling-scramble').textContent = '';
    $('#screen-spelling')?.classList.remove('spelling-correcting');

    const p = profile();
    if (!p.spelling) p.spelling = { completed: 0 };
    p.spelling.completed = (p.spelling.completed || 0) + 1;

    if (res.star) {
      KidsStorage.addStars(state, 1);
      $('#spelling-feedback').textContent = '⭐ Correct! +1⭐';
      $('#spelling-feedback').className = 'feedback ok';
      confettiBurst();
      updateChrome();
    } else {
      // Corrected after miss — advance without star
      $('#spelling-feedback').textContent = 'Nice fix — you typed it the right way!';
      $('#spelling-feedback').className = 'feedback ok';
      updateChrome();
    }
    $('#spelling-next-row')?.classList.remove('hidden');
  }

  function advanceSpelling() {
    const st = SpellingGame.getState();
    if (!st.awaitEnter) return;
    cancelReadAloud();
    SpellingGame.continueNext();
    renderSpelling();
  }

  /* ================= SCIENCE ================= */
  let scienceAwaitEnter = false;
  let scienceGateRetry = false;

  function openScience() {
    cancelReadAloud();
    showScreen('screen-science');
    scienceAwaitEnter = false;
    scienceGateRetry = false;
    ScienceGame.start(kidGrade());
    $('#science-title').textContent = `🔬 Science · ${KidsStorage.gradeLabel(kidGrade())}`;
    const scSpeak = $('#science-speak');
    if (scSpeak) scSpeak.title = kidGrade() === 'grade2' ? 'Read to me' : 'Read aloud';
    renderScience();
  }

  function renderScience() {
    const st = ScienceGame.getState();
    if (st.done) {
      finishScience();
      return;
    }
    scienceAwaitEnter = false;
    const item = st.item;
    const pct = Math.round((st.round / st.total) * 100);
    $('#science-progress-fill').style.width = pct + '%';
    $('#science-round-label').textContent = `${st.round + 1} / ${st.total} · ⭐ ${st.score}`;
    $('#science-feedback').textContent = '';
    $('#science-feedback').className = 'feedback';
    $('#science-next-row')?.classList.add('hidden');
    $('#science-emoji').textContent = item.emoji || '';
    $('#science-theme').textContent = item.theme || 'Discover!';
    $('#science-fact').textContent = item.fact || '';
    $('#science-prompt').textContent = item.q || '';
    const choices = $('#science-choices');
    choices.innerHTML = '';
    (item.choices || []).forEach(ch => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.textContent = String(ch);
      btn.addEventListener('click', () => {
        if (ScienceGame.getState().locked || scienceAwaitEnter) return;
        submitScience(ch, btn);
      });
      choices.appendChild(btn);
    });

    let sciScript = '';
    if (item.theme) sciScript += `${item.theme}. `;
    if (item.fact) sciScript += `${item.fact} `;
    if (item.q) sciScript += String(item.q);
    sciScript += choicesPhrase(item.choices);
    setReadAloud(sciScript);
  }

  function submitScience(answer, btnEl) {
    const res = ScienceGame.check(answer);
    if (!res) return;
    const item = ScienceGame.getState().item;
    const gateLocked = isFlightGateLocked();
    trackAnswer('Science', (item && item.q) || 'Science', res.ok, 'answer: ' + answer);
    scienceGateRetry = false;
    if (btnEl) {
      btnEl.classList.add(res.ok ? 'correct' : 'wrong');
      if (!res.ok && !gateLocked) {
        $$('.choice-btn', $('#science-choices')).forEach(b => {
          if (b.textContent === String(res.correct)) b.classList.add('correct');
        });
      }
    }
    if (res.ok) {
      const stillLocked = isFlightGateLocked();
      if (gateLocked && !stillLocked) {
        $('#science-feedback').textContent = '⭐ Cool! Flight unlocked!';
      } else if (gateLocked) {
        $('#science-feedback').textContent = '⭐ Cool! ' + flightGateProgressLabel();
      } else {
        $('#science-feedback').textContent = '⭐ Cool!';
      }
      $('#science-feedback').className = 'feedback ok';
    } else if (gateLocked) {
      scienceGateRetry = true;
      $('#science-feedback').textContent = 'Try again — only correct answers count! (' + flightGateProgressLabel() + ')';
      $('#science-feedback').className = 'feedback bad';
    } else {
      $('#science-feedback').textContent = `Answer: ${res.correct}`;
      $('#science-feedback').className = 'feedback bad';
    }
    scienceAwaitEnter = true;
    $('#science-next-row')?.classList.remove('hidden');
  }

  function advanceScience() {
    if (!scienceAwaitEnter) return;
    scienceAwaitEnter = false;
    cancelReadAloud();
    if (scienceGateRetry) {
      scienceGateRetry = false;
      ScienceGame.retrySame();
      renderScience();
      return;
    }
    ScienceGame.next();
    const st = ScienceGame.getState();
    if (st.done) finishScience();
    else renderScience();
  }

  function finishScience() {
    const st = ScienceGame.getState();
    const p = profile();
    if (!p.science) p.science = { completed: 0 };
    p.science.completed = (p.science.completed || 0) + 1;
    const stars = Math.max(1, Math.round((st.score / st.total) * 4));
    KidsStorage.addStars(state, stars);
    confettiBurst();
    KidsAudio.star();
    showModal({
      emoji: '🔬',
      title: 'Science explore done!',
      body: `You got ${st.score} / ${st.total} correct.`,
      stars,
      primary: { label: 'Explore again', fn: () => openScience() },
      secondary: { label: 'Home', fn: () => { showScreen('screen-home'); refreshHubStats(); } }
    });
    refreshHubStats();
  }

  /* ================= STEM / Monkey Code ================= */
  function stemCmdMeta() {
    const grade = kidGrade();
    if (StemGame.getCmdMeta) return StemGame.getCmdMeta(grade);
    const by = StemGame.CMD_META_BY_GRADE;
    if (by && by[grade]) return by[grade];
    return StemGame.CMD_META || {};
  }

  function openStem() {
    cancelReadAloud();
    showScreen('screen-stem');
    const screen = $('#screen-stem');
    if (screen) {
      screen.classList.remove('grade-prek', 'grade-grade2', 'grade-grade3');
      screen.classList.add('grade-' + kidGrade());
    }
    const p = profile();
    const startLv = Math.min(p.stem.level || 0, StemGame.LEVELS.length - 1);
    StemGame.loadLevel(startLv);
    renderStem();
  }

  function stemFacingLabel(st, emoji) {
    const word = (st && st.facingWord) || 'RIGHT';
    const arrow = (st && st.facingArrow) || '→';
    const byEmoji = {
      '⬆️': { word: 'UP', arrow: '↑' },
      '➡️': { word: 'RIGHT', arrow: '→' },
      '⬇️': { word: 'DOWN', arrow: '↓' },
      '⬅️': { word: 'LEFT', arrow: '←' }
    };
    const mapped = emoji && byEmoji[emoji];
    const w = mapped ? mapped.word : word;
    const a = mapped ? mapped.arrow : arrow;
    return `🐵 ${a}`;
  }

  function updateStemFacing(emoji) {
    const el = $('#stem-facing');
    if (!el) return;
    const st = StemGame.getState();
    el.textContent = stemFacingLabel(st, emoji || st.facingEmoji);
  }

  function updateStemMax() {
    const st = StemGame.getState();
    const lv = st.level;
    const el = $('#stem-max');
    if (el) el.textContent = `${st.program.length} / ${lv.maxCmds} moves`;
  }

  function updateStemBananas(st) {
    const el = $('#stem-bananas');
    if (!el) return;
    const s = st || StemGame.getState();
    const got = s.bananasCollected != null ? s.bananasCollected : (s.collected ? s.collected.length : 0);
    const total = s.bananasTotal != null ? s.bananasTotal : 0;
    el.textContent = `🍌 ${got} / ${total}`;
  }

  function maybeSpeakStemTip(lv) {
    if (!isPrek() || !lv) return;
    const tip = lv.tip || '';
    const script = tip
      ? `Monkey Code. ${lv.title}. ${tip}`
      : `Monkey Code level ${lv.id}. Tap moves, then press PLAY. Get all bananas, then the chest.`;
    setReadAloud(script, { auto: true });
  }

  function renderStem() {
    const st = StemGame.getState();
    const lv = st.level;
    const screen = $('#screen-stem');
    if (screen) {
      screen.classList.remove('grade-prek', 'grade-grade2', 'grade-grade3');
      screen.classList.add('grade-' + kidGrade());
    }
    $('#stem-level-label').textContent = `Level ${lv.id}: ${lv.title}`;
    $('#stem-tip').textContent = '';
    updateStemMax();
    updateStemFacing(st.facingEmoji);
    updateStemBananas(st);

    const pills = $('#stem-levels');
    const completed = profile().stem.completed || [];
    pills.innerHTML = st.levels.map((l, i) => {
      const done = completed.includes(l.id);
      return `<button type="button" class="level-pill ${i === st.levelIdx ? 'active' : ''}" data-i="${i}">${done ? '✅' : ''} ${l.id}</button>`;
    }).join('');
    $$('.level-pill', pills).forEach(btn => {
      btn.addEventListener('click', () => {
        StemGame.loadLevel(Number(btn.dataset.i));
        renderStem();
        KidsAudio.click();
      });
    });

    const metaMap = stemCmdMeta();
    const pal = $('#stem-palette');
    pal.innerHTML = '';
    const grade = kidGrade();
    lv.allowed.forEach(cmd => {
      const meta = metaMap[cmd] || StemGame.CMD_META[cmd];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cmd-btn' + (meta.cls ? ' ' + meta.cls : '');
      b.title = meta.title || meta.label;
      if (grade === 'grade2' && meta.code) {
        b.innerHTML = `${escapeHtml(meta.label)}<span class="cmd-sub">${escapeHtml(meta.code)}</span>`;
      } else {
        b.textContent = meta.label;
      }
      b.addEventListener('click', () => {
        if (StemGame.addCmd(cmd)) {
          renderStemProgram();
          updateStemMax();
          const fb = $('#stem-feedback');
          if (fb) { fb.textContent = ''; fb.className = 'feedback'; }
        }
      });
      pal.appendChild(b);
    });

    const ifTip = $('#stem-if-tip');
    if (ifTip) ifTip.hidden = !lv.allowed.includes('IF_CLEAR');

    const fb = $('#stem-feedback');
    if (fb) { fb.textContent = ''; fb.className = 'feedback'; }

    renderStemGrid();
    renderStemProgram();
    maybeSpeakStemTip(lv);
  }

  function collectedKeySet(st) {
    const set = {};
    const list = (st && st.collected) || [];
    list.forEach(b => { set[b.r + ',' + b.c] = true; });
    return set;
  }

  function facingDirClass(face) {
    if (face === '⬆️') return 'face-up';
    if (face === '➡️') return 'face-right';
    if (face === '⬇️') return 'face-down';
    if (face === '⬅️') return 'face-left';
    return 'face-right';
  }

  function facingChevron(face) {
    if (face === '⬆️') return '▲';
    if (face === '➡️') return '▶';
    if (face === '⬇️') return '▼';
    if (face === '⬅️') return '◀';
    return '▶';
  }

  function renderStemGrid(highlightRobot, facingEmoji, stepInfo) {
    const st = StemGame.getState();
    const wrap = $('#stem-grid');
    const narrow = window.matchMedia('(max-width: 700px)').matches;
    const cellSize = narrow ? 52 : 48;
    wrap.style.gridTemplateColumns = `repeat(${st.cols}, ${cellSize}px)`;
    const robot = highlightRobot || st.robot;
    const face = facingEmoji || (highlightRobot && highlightRobot.facingEmoji) || st.facingEmoji;
    const collected = stepInfo && stepInfo.collected
      ? (function () {
          const set = {};
          (stepInfo.collected || []).forEach(b => { set[b.r + ',' + b.c] = true; });
          return set;
        })()
      : collectedKeySet(st);
    const executing = !!(stepInfo && stepInfo.status && stepInfo.status !== 'start');

    let html = '';
    for (let r = 0; r < st.rows; r++) {
      for (let c = 0; c < st.cols; c++) {
        const ch = st.grid[r][c];
        let cls = 'cell';
        let content = '';
        if (ch === '#') cls += ' wall';
        else if (ch === 'T' || ch === 'G') {
          cls += ' treasure goal';
          content = '<span class="treasure-emoji">🧰</span>';
        } else if (ch === 'B') {
          if (collected[r + ',' + c]) {
            cls += ' banana-gone';
          } else {
            cls += ' banana';
            content = '<span class="banana-emoji">🍌</span>';
          }
        }
        html += `<div class="${cls}" data-r="${r}" data-c="${c}">${content}</div>`;
      }
    }
    wrap.innerHTML = html;
    const cell = wrap.querySelector(`[data-r="${robot.r}"][data-c="${robot.c}"]`);
    if (cell) {
      const bounce = executing ? ' executing' : '';
      const label = stemFacingLabel(st, face);
      const chevron = facingChevron(face);
      const dirCls = facingDirClass(face);
      cell.classList.add(dirCls);
      cell.innerHTML = `<span class="monkey monkey-face robot${bounce}" title="${label}" aria-label="${label}">` +
        `<span class="monkey-emoji">🐵</span>` +
        `<span class="monkey-heading" aria-hidden="true">${chevron}</span>` +
        `</span>`;
      // Keep DIR emoji available for screen readers via title; also show small face emoji hint in heading row for clarity
      const heading = cell.querySelector('.monkey-heading');
      if (heading && face) {
        heading.textContent = chevron + ' ' + (face || '');
      }
    }
    updateStemFacing(face);
    if (stepInfo) {
      updateStemBananas({
        bananasCollected: stepInfo.collected ? stepInfo.collected.length : (st.bananasTotal - (stepInfo.bananasRemaining || 0)),
        bananasTotal: stepInfo.bananasTotal != null ? stepInfo.bananasTotal : st.bananasTotal
      });
    } else {
      updateStemBananas(st);
    }
  }

  function renderStemProgram(execSrc) {
    const st = StemGame.getState();
    const list = $('#stem-program');
    const metaMap = stemCmdMeta();
    list.innerHTML = '';
    if (!st.program.length) {
      list.innerHTML = '<p class="program-empty">👆 Tap a move</p>';
      return;
    }
    const grade = kidGrade();
    st.program.forEach((cmd, i) => {
      const meta = metaMap[cmd] || StemGame.CMD_META[cmd];
      const chip = document.createElement('div');
      chip.className = 'prog-chip' + (meta.cls ? ' ' + meta.cls : '') + (execSrc === i ? ' executing' : '');
      const label = grade === 'grade3' && meta.code ? meta.code : meta.label;
      chip.innerHTML = `<span class="prog-num">${i + 1}.</span><span class="prog-label">${escapeHtml(label)}</span><button type="button" aria-label="Remove step ${i + 1}">&times;</button>`;
      chip.querySelector('button').addEventListener('click', (e) => {
        e.stopPropagation();
        StemGame.removeCmd(i);
        renderStemProgram();
        updateStemMax();
      });
      list.appendChild(chip);
    });
  }

  function stemFailMessage(result) {
    if (result && result.bumped) {
      return '🐵 Oof! Monkey bumped a rock. Try a new plan.';
    }
    if (result && result.atTreasure && result.bananasLeft > 0) {
      return `🍌 Almost! ${result.bananasLeft} banana${result.bananasLeft === 1 ? '' : 's'} still out there — then the chest.`;
    }
    if (result && result.bananasLeft > 0 && result.missedChest) {
      return '🍌 Monkey missed some bananas (and the chest). Try again!';
    }
    if (result && result.missedChest) {
      return '🧰 Monkey didn’t reach the treasure chest. Keep trying!';
    }
    return 'Oops — try a new plan!';
  }

  async function runStem() {
    const runBtn = $('#stem-run');
    const startBtn = $('#stem-startover');
    const hintBtn = $('#stem-hint');
    if (StemGame.getState().program.length === 0) {
      const fb = $('#stem-feedback');
      fb.textContent = 'Tap a move first, then press PLAY!';
      fb.className = 'feedback bad';
      return;
    }
    runBtn.disabled = true;
    if (startBtn) startBtn.disabled = true;
    if (hintBtn) hintBtn.disabled = true;
    StemGame.resetRobot();
    renderStemGrid();
    const result = await StemGame.run((step) => {
      renderStemProgram(step.srcIndex);
      renderStemGrid(step.robot, step.facingEmoji, step);
    }, 300);
    runBtn.disabled = false;
    if (startBtn) startBtn.disabled = false;
    if (hintBtn) hintBtn.disabled = false;
    renderStemProgram();

    {
      const st0 = StemGame.getState();
      const title = (st0.level && (st0.level.title || ('Level ' + st0.level.id))) || 'Monkey Code';
      let detail = 'did not finish';
      if (result.won) detail = 'bananas + chest';
      else if (result.bumped) detail = 'bumped wall';
      else if (result.atTreasure && result.bananasLeft > 0) detail = 'chest but bananas left';
      else if (result.bananasLeft > 0) detail = 'missed bananas';
      else if (result.missedChest) detail = 'missed chest';
      trackAnswer('Monkey Code', title, !!result.won, detail);
    }

    if (result.won) {
      const st = StemGame.getState();
      const p = profile();
      const id = st.level.id;
      if (!p.stem.completed.includes(id)) p.stem.completed.push(id);
      p.stem.level = Math.max(p.stem.level || 0, st.levelIdx + 1);
      const stars = StemGame.starsForWin ? StemGame.starsForWin(st.program.length) : 2;
      KidsStorage.addStars(state, stars);
      confettiBurst();
      const nextIdx = st.levelIdx + 1;
      const starStr = '⭐'.repeat(stars);
      showModal({
        emoji: '🐵',
        title: 'Bananas caught!',
        body: `Level ${id} complete. ${starStr} (+${stars})`,
        stars,
        primary: {
          label: nextIdx < StemGame.LEVELS.length ? 'Next level' : 'You beat them all!',
          fn: () => {
            if (nextIdx < StemGame.LEVELS.length) {
              StemGame.loadLevel(nextIdx);
              renderStem();
            } else {
              showScreen('screen-home');
              refreshHubStats();
            }
          }
        },
        secondary: {
          label: 'Play again',
          fn: () => { StemGame.clearProgram(); StemGame.resetRobot(); renderStem(); }
        }
      });
      refreshHubStats();
    } else {
      $('#stem-feedback').textContent = stemFailMessage(result);
      $('#stem-feedback').className = 'feedback bad';
      StemGame.resetRobot();
      renderStemGrid();
      setTimeout(() => {
        const fb = $('#stem-feedback');
        if (fb && fb.classList.contains('bad')) { fb.textContent = ''; fb.className = 'feedback'; }
      }, 3200);
    }
  }

  function startOverStem() {
    StemGame.stop();
    StemGame.clearProgram();
    StemGame.resetRobot();
    renderStem();
    const fb = $('#stem-feedback');
    if (fb) { fb.textContent = ''; fb.className = 'feedback'; }
  }

  function hintStem() {
    const st = StemGame.getState();
    const lv = st.level || {};
    const fb = $('#stem-feedback');
    if (!fb) return;
    if (lv.hint) {
      fb.textContent = '💡 ' + lv.hint;
      fb.className = 'feedback ok';
      if (isPrek()) setReadAloud(lv.hint, { auto: true });
    } else {
      fb.textContent = '💡 Try a shorter plan — collect every 🍌 before the 🧰 chest.';
      fb.className = 'feedback ok';
    }
  }


  /* ================= CHESS ================= */
  let chessAwaitEnter = false;

  function openChess() {
    cancelReadAloud();
    showScreen('screen-chess');
    chessAwaitEnter = false;
    ChessGame.startMenu(kidGrade());
    $('#chess-title').textContent = `♟️ Chess · ${KidsStorage.gradeLabel(kidGrade())}`;
    showChessPanel('menu');
    const speak = $('#chess-speak');
    if (speak) speak.title = kidGrade() === 'grade2' ? 'Read to me' : 'Read aloud';
    setReadAloud('Chess. Learn pieces, or try a quiz.', { auto: isPrek() });
  }

  function showChessPanel(which) {
    $('#chess-menu')?.classList.toggle('hidden', which !== 'menu');
    $('#chess-learn')?.classList.toggle('hidden', which !== 'learn');
    $('#chess-quiz')?.classList.toggle('hidden', which !== 'quiz');
  }

  function renderChessBoard(containerId, opts) {
    opts = opts || {};
    const wrap = $('#' + containerId);
    if (!wrap) return;
    const st = ChessGame.getState();
    const highlights = new Set(opts.highlights || []);
    const pieceAt = opts.pieceAt || null; // {f,r,glyph}
    wrap.innerHTML = '';
    st.board.forEach(cell => {
      const div = document.createElement('button');
      div.type = 'button';
      div.className = 'chess-sq' + (cell.dark ? ' dark' : ' light');
      if (highlights.has(cell.key)) div.classList.add('hl');
      if (pieceAt && pieceAt.f === cell.f && pieceAt.r === cell.r) {
        div.classList.add('has-piece');
        div.innerHTML = `<span class="chess-piece">${pieceAt.glyph}</span>`;
      }
      div.dataset.f = String(cell.f);
      div.dataset.r = String(cell.r);
      div.dataset.key = cell.key;
      div.title = cell.key;
      div.setAttribute('aria-label', cell.key);
      if (opts.onTap) {
        div.addEventListener('click', () => opts.onTap(cell.f, cell.r, cell.key));
      }
      wrap.appendChild(div);
    });
  }

  function renderChessLearn() {
    const st = ChessGame.getState();
    const learn = st.learn;
    const piece = learn.piece;
    if (!piece) return;
    showChessPanel('learn');
    const pills = $('#chess-piece-pills');
    pills.innerHTML = st.pieces.map(pc =>
      `<button type="button" class="level-pill ${pc.id === piece.id ? 'active' : ''}" data-pid="${pc.id}">${pc.glyph} ${pc.name}</button>`
    ).join('');
    $$('.level-pill', pills).forEach(btn => {
      btn.addEventListener('click', () => {
        ChessGame.learnSelectPiece(btn.dataset.pid);
        renderChessLearn();
        KidsAudio.click();
      });
    });
    $('#chess-learn-glyph').textContent = piece.glyph;
    $('#chess-learn-name').textContent = piece.name;
    $('#chess-learn-how').textContent = piece.how;
    $('#chess-learn-tip').textContent = piece.tip;
    renderChessBoard('chess-board-learn', {
      highlights: learn.highlights,
      pieceAt: { f: learn.pos.f, r: learn.pos.r, glyph: piece.glyph },
      onTap: (f, r) => {
        ChessGame.learnTapSquare(f, r);
        renderChessLearn();
      }
    });
    setReadAloud(`${piece.name}. ${piece.tip}`, { auto: isPrek() });
    const p = profile();
    if (!p.chess) p.chess = { completed: 0, learned: [] };
    if (!Array.isArray(p.chess.learned)) p.chess.learned = [];
    if (!p.chess.learned.includes(piece.id)) {
      p.chess.learned.push(piece.id);
      persist();
    }
  }

  function startChessIdentify() {
    chessAwaitEnter = false;
    ChessGame.startIdentify(kidGrade());
    showChessPanel('quiz');
    renderChessQuiz();
  }

  function startChessMoves() {
    chessAwaitEnter = false;
    ChessGame.startMovesQuiz(kidGrade());
    showChessPanel('quiz');
    renderChessQuiz();
  }

  function renderChessQuiz() {
    const st = ChessGame.getState();
    const q = st.quiz;
    if (q.done || !q.item) {
      finishChessQuiz();
      return;
    }
    chessAwaitEnter = false;
    $('#chess-next-row')?.classList.add('hidden');
    $('#chess-feedback').textContent = '';
    $('#chess-feedback').className = 'feedback';
    const pct = Math.round((q.round / q.total) * 100);
    $('#chess-progress-fill').style.width = pct + '%';
    $('#chess-quiz-label').textContent = `${q.round + 1} / ${q.total} · ⭐ ${q.score}`;

    const item = q.item;
    $('#chess-quiz-glyph').textContent = item.glyph || '';
    const boardWrap = $('#chess-quiz-board-wrap');
    if (item.kind === 'moves-square' || item.kind === 'moves-mc') {
      boardWrap.classList.remove('hidden');
      const piece = ChessGame.PIECES[item.pieceId];
      renderChessBoard('chess-board-quiz', {
        highlights: [],
        pieceAt: { f: item.pos.f, r: item.pos.r, glyph: piece.glyph }
      });
    } else {
      boardWrap.classList.add('hidden');
    }

    $('#chess-quiz-prompt').textContent = item.prompt;
    const choices = $('#chess-quiz-choices');
    choices.innerHTML = '';
    (q.choices || []).forEach(ch => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.textContent = String(ch);
      btn.addEventListener('click', () => {
        if (ChessGame.getState().quiz.locked || chessAwaitEnter) return;
        submitChessQuiz(ch, btn);
      });
      choices.appendChild(btn);
    });

    setReadAloud(`${item.prompt}. ${choicesPhrase(q.choices)}`, { auto: isPrek() });
  }

  function submitChessQuiz(answer, btnEl) {
    const stBefore = ChessGame.getState();
    const item = stBefore.quiz.item;
    const res = ChessGame.checkQuiz(answer);
    if (!res) return;
    trackAnswer('Chess', (item && item.prompt) || 'Chess', res.ok, 'answer: ' + answer);
    if (btnEl) {
      btnEl.classList.add(res.ok ? 'correct' : 'wrong');
      if (!res.ok) {
        $$('.choice-btn', $('#chess-quiz-choices')).forEach(b => {
          if (b.textContent === String(res.correct)) b.classList.add('correct');
        });
      }
    }
    $('#chess-feedback').textContent = res.ok ? '⭐ Yes!' : `Answer: ${res.correct}`;
    $('#chess-feedback').className = 'feedback ' + (res.ok ? 'ok' : 'bad');
    chessAwaitEnter = true;
    $('#chess-next-row')?.classList.remove('hidden');
  }

  function advanceChessQuiz() {
    if (!chessAwaitEnter) return;
    chessAwaitEnter = false;
    cancelReadAloud();
    ChessGame.nextQuiz();
    const st = ChessGame.getState();
    if (st.quiz.done || !st.quiz.item) finishChessQuiz();
    else renderChessQuiz();
  }

  function finishChessQuiz() {
    const st = ChessGame.getState();
    const p = profile();
    if (!p.chess) p.chess = { completed: 0, learned: [] };
    p.chess.completed = (p.chess.completed || 0) + 1;
    const total = st.quiz.total || 1;
    const stars = Math.max(1, Math.round((st.quiz.score / total) * 4));
    KidsStorage.addStars(state, stars);
    persist();
    confettiBurst();
    KidsAudio.star();
    showModal({
      emoji: '♟️',
      title: 'Chess quiz done!',
      body: `You got ${st.quiz.score} / ${total} correct.`,
      stars,
      primary: { label: 'Try again', fn: () => {
        if (st.mode === 'identify') startChessIdentify();
        else startChessMoves();
      }},
      secondary: { label: 'Chess menu', fn: () => openChess() }
    });
    refreshHubStats();
  }

  /* One document-level Enter for typing / spelling / reading / science / math */
  function onGlobalKeydown(e) {
    if (e.key !== 'Enter') return;
    if ($('#modal')?.classList.contains('show')) return;
    const active = $('.screen.active');
    if (!active) return;
    const id = active.id;
    if (id === 'screen-typing' && typingAwaitEnter) {
      e.preventDefault();
      advanceTyping();
    } else if (id === 'screen-spelling') {
      const st = SpellingGame.getState();
      if (st.awaitEnter) {
        e.preventDefault();
        advanceSpelling();
      } else if (st.phase === 'typing' || st.phase === 'correcting') {
        e.preventDefault();
        submitSpelling();
      }
    } else if (id === 'screen-reading' && readingAwaitEnter) {
      e.preventDefault();
      advanceReading();
    } else if (id === 'screen-science' && scienceAwaitEnter) {
      e.preventDefault();
      advanceScience();
    } else if (id === 'screen-math' && mathAwaitEnter) {
      e.preventDefault();
      advanceMath();
    } else if (id === 'screen-chess' && chessAwaitEnter) {
      e.preventDefault();
      advanceChessQuiz();
    }
  }


  /* ================= Dad's daily reading (adult play-time gate) ================= */
  function renderDadHubCard() {
    const host = $('#hub-stats');
    if (!host) return;
    let card = $('#dad-hub-card');
    if (!isDadGate()) { if (card) card.remove(); return; }
    if (!card) {
      card = document.createElement('button');
      card.type = 'button';
      card.id = 'dad-hub-card';
      card.className = 'dad-hub-card';
      card.addEventListener('click', () => { KidsAudio.click && KidsAudio.click(); openDadReading(); });
      host.parentNode.insertBefore(card, host);
    }
    const locked = isFlightGateLocked();
    const dr = profile().dadRead;
    const started = dr && dr.date === (window.DadReading ? DadReading.dateKey() : '') && dr.step > 0 && !dr.done;
    card.classList.toggle('locked', locked);
    card.innerHTML = `<span class="dad-hub-emoji">📚</span><span class="dad-hub-text"><b>Dad&#8217;s Daily Reading</b>` +
      `<small>${locked ? (started ? 'Continue reading to unlock 15 minutes of play' : 'Read today&#8217;s vocab, history &amp; quote to unlock 15 minutes of play') : 'Vocab · American history · quote of the day'}</small></span>` +
      `<span class="dad-hub-go">${locked ? '🔒' : '▶'}</span>`;
  }

  function openDadReading() {
    if (!window.DadReading) return;
    cancelReadAloud();
    showScreen('screen-dad');
    DadReading.open($('#dad-read-root'), {
      getProfile: () => profile(),
      isLocked: () => isFlightGateLocked(),
      unlock: () => unlockByReading(),
      save: () => persist(),
      onGo: (where) => {
        if (where === 'blocks') openBlocks();
        else if (where === 'flight') openFlight();
        else { showScreen('screen-home'); refreshHubStats(); window.scrollTo(0, 0); }
      }
    });
    window.scrollTo(0, 0);
  }

  /** Finishing all reading cards grants 15 minutes, the same as 3 correct answers do for the kids. */
  function unlockByReading() {
    if (!isDadGate()) return false;
    const p = profile();
    const fp = ensureFlightProgress(p.flight);
    const wasLocked = !!fp.flightLocked;
    if (wasLocked) {
      fp.flightLocked = false;
      fp.questionsTowardUnlock = 0;
      fp.playSecondsLeft = (window.PlayClock && PlayClock.TOTAL) || 900;
    }
    p.flight = fp;
    persist();
    updateChrome();
    if (window.FlightGame && FlightGame.refreshLockUi) FlightGame.refreshLockUi();
    if (window.BlocksGame && BlocksGame.refreshLockUi) BlocksGame.refreshLockUi();
    return wasLocked;
  }

  /* ================= Block Quest ================= */
  function blocksSaveKey() {
    const hh = KidsStorage.isHousehold(state) && state.uid ? 'hh' + state.uid : 'guest';
    return hh + '_' + (state.activeProfile | 0);
  }
  function blocksGoalCount() {
    try {
      const raw = localStorage.getItem('kidsLearningLab_blocks_v1_' + blocksSaveKey());
      if (!raw) return 0;
      const d = JSON.parse(raw);
      return d && d.goals ? Object.keys(d.goals).length : 0;
    } catch (e) { return 0; }
  }
  function openBlocks() {
    cancelReadAloud();
    if (window.FlightGame && FlightGame.stop) FlightGame.stop();
    showScreen('screen-blocks');
    if (!window.BlocksGame) return;
    const kid = (state.profiles && state.profiles[state.activeProfile | 0]) || {};
    BlocksGame.start({
      saveKey: blocksSaveKey(),
      playerName: kid.name || 'Player',
      playerAvatar: kid.avatar || '',
      grade: kidGrade(),
      onStars: (n) => {
        KidsStorage.addStars(state, n);
        updateChrome();
      },
      onGateCorrect: (prompt) => { trackAnswer('Brain break', prompt || 'Brain break', true, 'unlock quiz'); return applyFlightGateAnswer('Math', true); },
      readingGate: false, adult: !!(KidsStorage.isAdultProfile && KidsStorage.isAdultProfile(profile())),
      onGateCorrect: (prompt) => { trackAnswer('Brain break', prompt || 'Brain break', true, 'unlock quiz'); const r = applyFlightGateAnswer('Math', true); if (window.FlightGame && FlightGame.refreshLockUi) FlightGame.refreshLockUi(); return r; },
      onOpenSubject: (subject) => {
        const key = String(subject || '').toLowerCase();
        KidsAudio.click && KidsAudio.click();
        if (window.BlocksGame && BlocksGame.stop) BlocksGame.stop();
        if (key === 'dadread') { openDadReading(); return; }
        if (key === 'math') openMath();
        else if (key === 'reading') openReading();
        else if (key === 'spelling') openSpelling();
        else openScience();
      },
      onExit: () => {
        showScreen('screen-home');
        refreshHubStats();
        window.scrollTo(0, 0);
      }
    });
  }

  function openBlocks3D() {
    cancelReadAloud();
    if (window.FlightGame && FlightGame.stop) FlightGame.stop();
    if (window.BlocksGame && BlocksGame.isActive && BlocksGame.isActive()) BlocksGame.stop();
    showScreen('screen-blocks3d');
    if (!window.Blocks3D) return;
    const kid = (state.profiles && state.profiles[state.activeProfile | 0]) || {};
    Blocks3D.start({
      profiles15: (state.profiles || []).map(pr => ({ name: pr.name, grade: pr.grade, adult: !!pr.adult })),
      onPlayer15: (i) => {
        if (state.profiles && state.profiles[i] && (state.activeProfile | 0) !== i) {
          state.activeProfile = i; persist(); updateChrome(); refreshHubStats();
        }
      },
      saveKey: blocksSaveKey(),
      playerName: kid.name || 'Player',
      grade: kidGrade(),
      adult: !!(KidsStorage.isAdultProfile && KidsStorage.isAdultProfile(profile())),
      onStars: (n) => { KidsStorage.addStars(state, n); updateChrome(); },
      onGateCorrect: (prompt) => { trackAnswer('Brain break', prompt || 'Brain break', true, 'unlock quiz'); return applyFlightGateAnswer('Math', true); },
      onExit: () => { showScreen('screen-home'); refreshHubStats(); window.scrollTo(0, 0); }
    });
  }

  /* ================= Space Fox Flyer ================= */
  function updateFlightHubHighlight() {
    const wrap = $('#hub-flight-wrap');
    if (!wrap) return;
    const g = kidGrade();
    wrap.classList.toggle('recommended', g === 'grade2');
    wrap.classList.toggle('dimmed', g !== 'grade2');
  }

  function openFlight() {
    cancelReadAloud();
    if (window.FlightGame && FlightGame.stop) FlightGame.stop();
    showScreen('screen-flight');
    $('#flight-title').textContent = `✈️ Space Fox Flyer · ${KidsStorage.gradeLabel(kidGrade())}`;
    const speak = $('#flight-speak');
    if (speak) speak.title = kidGrade() === 'grade2' ? 'Read to me' : 'Read aloud';
    const p = profile();
    p.flight = ensureFlightProgress(p.flight);

    FlightGame.start(kidGrade(), {
      getProgress: () => ensureFlightProgress(profile().flight),
      saveProgress: (next) => {
        const fp = ensureFlightProgress(profile().flight);
        const wasLocked = !!fp.flightLocked;
        const prevQ = Math.max(0, Number(fp.questionsTowardUnlock) || 0);
        Object.assign(fp, next || {});
        // Hangar / loadout patches must never clear an active flight lock.
        // Only applyFlightGateAnswer (3 correct) unlocks.
        if (wasLocked && !fp.flightLocked) {
          fp.flightLocked = true;
          if (typeof (next || {}).questionsTowardUnlock !== 'number') {
            fp.questionsTowardUnlock = prevQ;
          }
        }
        if (!Array.isArray(fp.ownedShips)) fp.ownedShips = ['scout', 'zippy', 'foxjet'];
        if (!Array.isArray(fp.ownedPerks)) fp.ownedPerks = [];
        if (!fp.weaponLevels || typeof fp.weaponLevels !== 'object') {
          fp.weaponLevels = { damage: 0, firerate: 0, multishot: 0 };
        }
        if (typeof fp.points !== 'number' || fp.points < 0) fp.points = Math.max(0, Number(fp.points) || 0);
        profile().flight = ensureFlightProgress(fp);
        persist();
        updateChrome();
        refreshHubStats();
      },
      onPrompt: (text) => {
        setReadAloud(text || '', { auto: isPrek() });
      },
      readingGate: false, adult: !!(KidsStorage.isAdultProfile && KidsStorage.isAdultProfile(profile())),
      onOpenSubject: (subject) => {
        const key = String(subject || '').toLowerCase();
        KidsAudio.click && KidsAudio.click();
        if (window.FlightGame && FlightGame.stop) FlightGame.stop();
        if (key === 'dadread') { openDadReading(); return; }
        if (key === 'math') openMath();
        else if (key === 'reading') openReading();
        else if (key === 'spelling') openSpelling();
        else openScience();
      },
      onComplete: (result) => {
        const fp = ensureFlightProgress(profile().flight);
        if (result.completedDelta) fp.completed = (fp.completed || 0) + result.completedDelta;
        if (typeof result.score === 'number' && result.score > (fp.bestScore || 0)) {
          fp.bestScore = result.score;
        }
        if (typeof result.pointsGained === 'number' && result.pointsGained > 0) {
          fp.points = (fp.points || 0) + result.pointsGained;
        }
        if (result.unlockWorld != null && !fp.unlockedWorlds.includes(result.unlockWorld)) {
          fp.unlockedWorlds.push(result.unlockWorld);
        }
        if (result.shipId) fp.lastShipId = result.shipId;
        if (result.upgrades) fp.lastUpgrades = Object.assign({}, result.upgrades);
        // Session timer expiry locks flight until 3 correct answers.
        // lockFlight and timeup both mean the gate — ko/limp-home must not lock.
        if (result.lockFlight || result.timeup) {
          fp.flightLocked = true;
          fp.questionsTowardUnlock = 0;
        }
        profile().flight = fp;
        const stars = result.starsEarned || 0;
        if (stars > 0) KidsStorage.addStars(state, stars);
        persist();
        updateChrome();
        refreshHubStats();
        // Log flight run (does not count toward unlock gate)
        const child = profile().name || 'Unknown';
        KidsStorage.logAnswer({
          child: child,
          subject: 'flight',
          prompt: `${(FlightGame.WORLDS[result.worldId] || {}).name || 'World'} flight`,
          correct: !!result.cleared,
          detail: `score=${result.score};kills=${result.kills || result.rings};stars=${result.stars};points=+${result.pointsGained || 0};bal=${fp.points || 0};timeup=${!!result.timeup}`
        });
        if (KidsStorage.isHousehold(state)) persist();
        updateTrackerCount();
        confettiBurst();
      }
    });
  }

  /* ---- Wire UI ---- */
  function init() {
    // Shared 15-min play clock (Space Fox Flyer + Block Quest) lives on the active kid's flight progress.
    if (window.PlayClock) PlayClock.configure({ getFp: () => ensureFlightProgress(profile().flight), save: () => persist() });
    // Persist migrated defaults once (guest key only)
    persist();
    updateChrome();
    refreshHubStats();
    showScreen('screen-home');
    renderAuthChip();

    $('#btn-fullscreen')?.addEventListener('click', toggleFullscreen);
    $('#btn-sound')?.addEventListener('click', toggleSound);

    $('#btn-cloud-pending')?.addEventListener('click', () => { KidsAudio.click(); openCloudHelp(); });
    $('#cloud-help-ok')?.addEventListener('click', () => { KidsAudio.click(); closeCloudHelp(); });
    $('#btn-google-signin')?.addEventListener('click', handleGoogleSignIn);
    $('#btn-signout')?.addEventListener('click', handleSignOut);
    $('#btn-manage-kids')?.addEventListener('click', () => { KidsAudio.click(); openHouseholdManager(); });
    $('#btn-add-kid')?.addEventListener('click', () => { KidsAudio.click(); addKidToDraft(); });
    $('#household-save')?.addEventListener('click', () => { KidsAudio.click(); saveHouseholdManager(); });
    $('#household-cancel')?.addEventListener('click', () => { KidsAudio.click(); closeHouseholdManager(); });

    if (window.KidsAuth) {
      KidsAuth.onAuthStateChanged(onAuthUser);
      KidsAuth.init();
      renderAuthChip();
    } else {
      renderAuthChip();
    }

    $('#nav-typing')?.addEventListener('click', () => { KidsAudio.click(); openTyping(); });
    $('#nav-math')?.addEventListener('click', () => { KidsAudio.click(); openMath(); });
    $('#nav-reading')?.addEventListener('click', () => { KidsAudio.click(); openReading(); });
    $('#nav-spelling')?.addEventListener('click', () => { KidsAudio.click(); openSpelling(); });
    $('#nav-science')?.addEventListener('click', () => { KidsAudio.click(); openScience(); });
    $('#nav-stem')?.addEventListener('click', () => { KidsAudio.click(); openStem(); });
    $('#nav-chess')?.addEventListener('click', () => { KidsAudio.click(); openChess(); });
    $('#nav-flight')?.addEventListener('click', () => { KidsAudio.click(); openFlight(); });
    $('#nav-blocks')?.addEventListener('click', () => { KidsAudio.click(); openBlocks(); });
    $('#nav-blocks3d')?.addEventListener('click', () => { KidsAudio.click(); openBlocks3D(); });

    $$('.btn-home').forEach(b => b.addEventListener('click', () => {
      KidsAudio.click();
      cancelReadAloud();
      if (window.FlightGame && FlightGame.stop) FlightGame.stop();
      if (window.BlocksGame && BlocksGame.isActive && BlocksGame.isActive()) BlocksGame.stop();
      if (window.Blocks3D && Blocks3D.isActive && Blocks3D.isActive()) Blocks3D.stop();
      showScreen('screen-home');
      refreshHubStats();
    }));

    $('#typing-input')?.addEventListener('input', onTypingInput);
    document.addEventListener('keydown', onGlobalKeydown);

    $('#typing-speak')?.addEventListener('click', () => { KidsAudio.click(); replayReadAloud(); });
    $('#math-speak')?.addEventListener('click', () => { KidsAudio.click(); replayReadAloud(); });
    $('#reading-speak')?.addEventListener('click', () => { KidsAudio.click(); replayReadAloud(); });
    $('#spelling-speak')?.addEventListener('click', () => { KidsAudio.click(); replayReadAloud(); });
    $('#science-speak')?.addEventListener('click', () => { KidsAudio.click(); replayReadAloud(); });

    $('#typing-next')?.addEventListener('click', () => { KidsAudio.click(); advanceTyping(); });
    $('#spelling-next')?.addEventListener('click', () => { KidsAudio.click(); advanceSpelling(); });
    $('#reading-next')?.addEventListener('click', () => { KidsAudio.click(); advanceReading(); });
    $('#reading-sent-prev')?.addEventListener('click', () => { KidsAudio.click(); shiftReadingSentence(-1); });
    $('#reading-sent-next')?.addEventListener('click', () => { KidsAudio.click(); shiftReadingSentence(1); });
    $('#reading-hear-sent')?.addEventListener('click', () => { KidsAudio.click(); hearCurrentSentence(); });
    $('#science-next')?.addEventListener('click', () => { KidsAudio.click(); advanceScience(); });
    $('#math-next')?.addEventListener('click', () => { KidsAudio.click(); advanceMath(); });

    $$('[data-math-course]').forEach(btn => {
      btn.addEventListener('click', () => {
        KidsAudio.click();
        startMathCourse(btn.dataset.mathCourse);
      });
    });

    $('#stem-run')?.addEventListener('click', () => { KidsAudio.click(); runStem(); });
    $('#stem-hint')?.addEventListener('click', () => { KidsAudio.click(); hintStem(); });
    $('#stem-startover')?.addEventListener('click', () => {
      KidsAudio.click();
      startOverStem();
    });

    $('#chess-speak')?.addEventListener('click', () => { KidsAudio.click(); replayReadAloud(); });
    $('#flight-speak')?.addEventListener('click', () => { KidsAudio.click(); replayReadAloud(); });
    $('#chess-nav-learn')?.addEventListener('click', () => {
      KidsAudio.click();
      ChessGame.startLearn(kidGrade());
      renderChessLearn();
      const p = profile();
      if (!p.chess) p.chess = { completed: 0, learned: [] };
      persist();
    });
    $('#chess-nav-identify')?.addEventListener('click', () => { KidsAudio.click(); startChessIdentify(); });
    $('#chess-nav-moves')?.addEventListener('click', () => { KidsAudio.click(); startChessMoves(); });
    $('#chess-learn-next')?.addEventListener('click', () => { KidsAudio.click(); ChessGame.learnNext(); renderChessLearn(); });
    $('#chess-learn-prev')?.addEventListener('click', () => { KidsAudio.click(); ChessGame.learnPrev(); renderChessLearn(); });
    $('#chess-learn-back')?.addEventListener('click', () => { KidsAudio.click(); openChess(); });
    $('#chess-quiz-back')?.addEventListener('click', () => { KidsAudio.click(); openChess(); });
    $('#chess-next')?.addEventListener('click', () => { KidsAudio.click(); advanceChessQuiz(); });

    $('#btn-tracker-download')?.addEventListener('click', async () => {
      KidsAudio.click();
      try {
        const r = await KidsTracker.downloadTracker();
        const note = $('#tracker-note');
        if (note) note.textContent = `Downloaded ${KidsTracker.DOWNLOAD_NAME} (${r.count || 0} rows).`;
      } catch (err) {
        const note = $('#tracker-note');
        if (note) note.textContent = 'Could not build Excel. Check that the SheetJS file is present.';
      }
    });
    $('#btn-tracker-update')?.addEventListener('click', async () => {
      KidsAudio.click();
      const note = $('#tracker-note');
      try {
        const r = await KidsTracker.updateOrPick();
        if (r.aborted) return;
        if (r.note) {
          if (note) note.textContent = r.note;
        } else if (r.ok && r.mode === 'update') {
          if (note) note.textContent = `Excel file updated (${r.count || 0} rows).`;
        } else if (r.ok && r.mode === 'download') {
          if (note) note.textContent = 'Click Download to refresh the spreadsheet.';
        }
      } catch (err) {
        if (note) note.textContent = 'Click Download to refresh the spreadsheet.';
      }
    });
    updateTrackerCount();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
