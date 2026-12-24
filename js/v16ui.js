/**
 * v16ui.js — HUD, 8-play series chrome, motion, What-If inspector, Training Hub.
 * Talks to the sim through window.__qb3d. Never forces pre-snap prediction forms.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const Score = window.QBScore, Session = window.QBSession, Analytics = window.QBAnalytics;
  const WhatIf = window.QBWhatIf, Lab = window.QBLab, Builder = window.QBBuilder, Timers = window.QBTimers;
  const KEY = 'pocketiq.v16';

  function load() {
    try { return Object.assign({ rating: 50, seriesMode: 'random', situation: 'thirdLong', practice: false, readKey: false, profile: 'QB 1' }, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return { rating: 50, seriesMode: 'random', situation: 'thirdLong', practice: false, readKey: false, profile: 'QB 1' }; }
  }
  function save(p) { localStorage.setItem(KEY, JSON.stringify(p)); }
  let P = load();
  const S = { series: null, idx: 0, plays: [], streak: 0, practice: false, lockOn: false, lockBase: null, rapidTimer: 0, rapidHold: false };
  const RAPID_KEY = 'pocketiq3d.rapidFire', LOCK_KEY = 'pocketiq3d.lockPlay', LOCK_ID = 'pocketiq3d.lockPlayId';
  const rapidOn = () => localStorage.getItem(RAPID_KEY) === 'on';
  function setRapid(on) {
    localStorage.setItem(RAPID_KEY, on ? 'on' : 'off');
    syncChrome();
  }
  try { if (localStorage.getItem(RAPID_KEY) == null) localStorage.setItem(RAPID_KEY, 'off'); } catch (e) {}
  try { if (localStorage.getItem(LOCK_KEY) == null) localStorage.setItem(LOCK_KEY, 'off'); } catch (e) {}

  function Q() { return window.__qb3d; }

  function showScorebug() {
    const el = $('scorebug'); if (!el) return;
    if (S.practice) { el.hidden = false; el.textContent = S.lockOn ? 'PRACTICE LOCK' : 'PRACTICE'; return; }
    if (S.series) { el.hidden = false; el.textContent = Session.hudLabel(S.series, S.idx); return; }
    el.hidden = true;
  }

  function updateShellChip() {
    const chip = $('shell-chip'); if (chip) chip.hidden = true;
  }

  function updateFreeChip() {
    const chip = $('free-chip'); if (chip) chip.hidden = true;
  }

  function updateReadKey() {
    const chip = $('readkey-chip'), q = Q(), sim = q && q.state.sim;
    if (!chip) return;
    const show = P.readKey && S.practice && sim;
    if (!show) { chip.hidden = true; return; }
    chip.hidden = false;
    chip.textContent = 'Read key · ' + ((sim.play && sim.play.conflict) || 'conflict defender');
  }

  function updateMotionBtn() {
    const b = $('motion-btn'); if (b) b.hidden = true;
  }

  function sendMotion() {
    // v17: on-screen MOTION is removed; random/broken pre-snap motion stays off.
  }

  function updatePocket() {
    const el = $('pocket-clock'), q = Q(), sim = q && q.state.sim;
    if (!el || !sim || sim.phase === 'presnap') { if (el) el.hidden = true; return; }
    const win = (sim.play && (sim.play.decisionWindow || sim.play.idealTime)) || 1.6;
    const t = sim.throwInfo ? sim.throwInfo.time : sim.t;
    el.hidden = false;
    const late = t > win + 0.15;
    el.textContent = late ? 'Pocket · late' : (t > win - 0.2 ? 'Pocket · window' : 'Pocket');
    el.className = late ? 'late' : (t > win - 0.25 ? 'win' : '');
  }

  function dismissWhatIf() {
    const panel = $('whatif'); if (panel) panel.hidden = true;
    const list = $('whatif-list'); if (list && !($('result') && !$('result').hidden)) list.innerHTML = '';
  }

  function cancelRapid() {
    if (S.rapidTimer) { clearTimeout(S.rapidTimer); S.rapidTimer = 0; }
    S.rapidHold = false;
    const ban = $('rapid-banner'); if (ban) ban.hidden = true;
    const res = $('result'); if (res) res.classList.remove('rapid-hide');
  }

  function pauseRapid(showCard) {
    cancelRapid();
    if (showCard && $('result')) { $('result').hidden = false; $('result').classList.remove('rapid-hide'); }
  }

  function playById(id) {
    if (!id) return null;
    const pool = (window.QBData && window.QBData.PLAYS) || [];
    return pool.find((p) => p.id === id) || null;
  }

  function captureLockBase() {
    const q = Q(); if (!q) return null;
    const orig = q.state.orig || (q.state.sim && q.state.sim.play);
    if (!orig) return null;
    return playById(orig.id) || orig;
  }

  function enterPracticeLock() {
    S.practice = true; P.practice = true; save(P);
    S.series = { practice: true, graded: false, mode: 'practice', lock: true };
    showScorebug(); syncChrome();
  }

  function setLock(on) {
    S.lockOn = !!on;
    localStorage.setItem(LOCK_KEY, S.lockOn ? 'on' : 'off');
    if (S.lockOn) {
      S.lockBase = captureLockBase();
      if (S.lockBase) localStorage.setItem(LOCK_ID, S.lockBase.id || '');
      if (S.series && !S.practice) enterPracticeLock();
    } else {
      S.lockBase = null; localStorage.removeItem(LOCK_ID);
    }
    syncChrome();
  }

  function lockedCard() {
    if (!S.lockOn) return null;
    const base = S.lockBase || captureLockBase();
    if (!base) return null;
    S.lockBase = base;
    return Session.lockCard(base);
  }

  function syncChrome() {
    const lock = $('lock-play');
    if (lock) { lock.classList.toggle('on', !!S.lockOn); lock.setAttribute('aria-pressed', S.lockOn ? 'true' : 'false'); lock.textContent = S.lockOn ? 'Locked' : 'Lock Play'; }
    const rapid = $('rapid-btn');
    if (rapid) { rapid.classList.toggle('on', rapidOn()); rapid.setAttribute('aria-pressed', rapidOn() ? 'true' : 'false'); }
    const mode = S.gameMode || (S.series && !S.practice ? 'graded' : (rapidOn() ? 'rapid' : (S.practice ? 'mental' : '')));
    document.querySelectorAll('#menu-series [data-game-mode]').forEach((b) => b.classList.toggle('on', b.dataset.gameMode === mode));
    document.querySelectorAll('#menu-tiers [data-diff]').forEach((b) => b.classList.toggle('on', b.dataset.diff === ((Q() && Q().state.diff) || 'starter')));
    ['opt-rapid', 'opt-rapid-menu'].forEach((id) => { const el = $(id); if (el) el.checked = rapidOn(); });
    const lockMenu = $('opt-lock-menu'); if (lockMenu) lockMenu.checked = !!S.lockOn;
    showScorebug();
  }

  function setGameMode(mode) {
    S.gameMode = mode;
    if (mode === 'rapid') { setRapid(true); startSeries({ practice: true, mode: P.seriesMode }); }
    else if (mode === 'graded') { setRapid(false); startSeries({ practice: false, mode: P.seriesMode }); }
    else { setRapid(false); startSeries({ practice: true, mode: P.seriesMode }); }
    const menu = $('menu'); if (menu) menu.hidden = true;
  }

  function startSeries(opts) {
    opts = opts || {};
    dismissWhatIf(); cancelRapid();
    P.practice = !!opts.practice; P.seriesMode = opts.mode || P.seriesMode; save(P);
    S.practice = !!opts.practice; S.plays = []; S.streak = 0; S.idx = 0;
    S.gameMode = S.practice ? (rapidOn() ? 'rapid' : 'mental') : 'graded';
    if (S.practice) {
      S.series = { practice: true, graded: false, mode: 'practice' };
    } else {
      const custom = (window.QBCustom && window.QBCustom.load && window.QBCustom.load()) || [];
      S.series = Session.buildSeries({ mode: P.seriesMode, situation: P.seriesMode === 'situational' ? P.situation : null, customPlays: custom.map((c) => window.QBCustom.toPlay(c)) });
    }
    showScorebug(); syncChrome();
    nextCard();
  }

  function nextCard() {
    const q = Q(); if (!q) return;
    dismissWhatIf();
    const locked = lockedCard();
    if (locked) { q.startPlay(locked); showScorebug(); return; }
    const plan = S.gamePlan || (window.QB18 && window.QB18.state && window.QB18.state.plan);
    if (plan && plan.on && Session.gamePlanCard) { q.startPlay(Session.gamePlanCard(plan)); showScorebug(); return; }
    if (S.practice) {
      const card = Session.practiceCard({ concept: window.PocketHub && window.PocketHub.S && window.PocketHub.S.active && window.PocketHub.S.active.practice && window.PocketHub.S.active.practice.concept });
      q.startPlay(card); showScorebug(); return;
    }
    if (!S.series) return;
    if (S.idx >= S.series.plays.length) { showSeriesSummary(); return; }
    const card = S.series.plays[S.idx];
    q.startPlay(card);
    if (card.dd && q.state) q.state.dd = card.dd;
    showScorebug();
  }

  function beforeNext() {
    dismissWhatIf();
    cancelRapid();
    if (S.lockOn) { nextCard(); return true; }
    if (S.practice) { nextCard(); return true; }
    if (S.series && !S.practice) {
      if (S.idx >= Session.SERIES_LEN) { showSeriesSummary(); return true; }
      nextCard(); return true;
    }
    return false;
  }

  function nextForced() {
    return lockedCard() || undefined;
  }

  function showSeriesSummary() {
    const box = $('series-summary'); if (!box) return;
    dismissWhatIf(); cancelRapid();
    if ($('result')) $('result').hidden = true;
    const scored = Score.sessionScore(S.plays);
    const tier = (window.QBTimers && window.QBTimers.tierOf((Q() && Q().state.diff) || 'starter').id) || 'college';
    const daily = !!(S.series && S.series.daily);
    const upd = Score.updateRating(P.rating, { plays: S.plays, tier, daily }, { graded: !S.practice, practice: S.practice });
    if (!upd.skipped) { P.rating = upd.rating; save(P); }
    if (daily && window.QBDaily) window.QBDaily.record(S.series.date, { score: scored.avg, avgMs: scored.avgMs, tier });
    const rank = Score.rankOf(P.rating);
    const rows = S.plays.map((p, i) => `<tr><td>${i + 1}</td><td><span class="piq-badge-out ${p.key}">${p.outcome}</span></td><td>${p.ratioPct != null ? p.ratioPct + '% · ' : ''}${Math.round((p.rawMs != null ? p.rawMs : (p.time || 0) * 1000))} ms</td><td>${p.points}</td><td><button class="ghost tiny" data-replay="${i}">Replay</button></td></tr>`).join('');
    const share = daily && window.QBDaily ? window.QBDaily.shareCard({ plays: S.plays, score: scored.avg, avgMs: scored.avgMs, date: S.series.date }) : '';
    box.hidden = false;
    box.innerHTML = `<div class="ph"><span>${daily ? 'DAILY CHALLENGE' : '8-PLAY SUMMARY'}</span></div>
      <p>Series rating <b>${Math.round(scored.avg)}</b> · Pocket IQ <b>${Math.round(P.rating)}</b> · ${rank.label} · avg ${Math.round(scored.avgMs)} ms</p>
      <table class="piq-sum"><tr><th>#</th><th>Outcome</th><th>Release</th><th>Pts</th><th></th></tr>${rows}</table>
      ${share ? `<pre id="share-card" class="piq-note">${share}</pre><button class="ghost" id="share-copy">Copy share card</button>` : ''}
      <div class="row"><button class="primary" id="series-again">Again</button><button class="ghost" id="series-home">Close</button></div>`;
    Analytics.recordSession({ at: new Date().toISOString(), rating: P.rating, total: scored.total, rank: rank.label, n: S.plays.length, graded: !S.practice });
    Analytics.upsertProfile({ id: P.profile, name: P.profile, rating: P.rating, avgDecision: Analytics.dashboard().avgDecision, coverageAcc: null, td: Analytics.dashboard().outcomes.Touchdown, int: Analytics.dashboard().outcomes.Interception });
    $('series-again').onclick = () => { box.hidden = true; if (daily && window.QB18) window.QB18.startDaily(); else startSeries({ practice: S.practice, mode: P.seriesMode }); };
    const cp = $('share-copy'); if (cp) cp.onclick = () => { try { navigator.clipboard.writeText(share); } catch (e) {} };
    $('series-home').onclick = () => { box.hidden = true; };
    box.querySelectorAll('[data-replay]').forEach((b) => (b.onclick = () => { const q = Q(); if (q) { q.state.replay = null; $('replay-btn').click(); } }));
    const chip = $('piq-rating'); if (chip) chip.textContent = Math.round(P.rating);
  }

  function onRep(ev) {
    const { rec, g, play, sim, thrown } = ev.detail;
    const live = g.live;
    const graded = Score.gradePlay({
      sim, live, textbook: g.correct, decisionWindow: (play && (play.decisionWindow || play.idealTime)) || g.ideal,
      timingSlack: 0.35, tier: (Q() && Q().state.diff) || 'college', situation: (play && play.situation) || 'normal',
      streak: S.streak, los: Q() && Q().state.dd && Q().state.dd.los, dd: Q() && Q().state.dd, graded: !S.practice,
      decisionWindow: Score.idealWindow(play, (Q() && Q().state.diff) || 'college'),
    });
    if (graded.readOk && graded.positive) S.streak++; else S.streak = 0;
    const row = Object.assign({ play: play && play.id, concept: play && play.name, coverage: sim.cov && (sim.cov.variant || sim.cov.shell), thrown, at: new Date().toISOString(), idealPct: Timers.pctOfIdeal(graded.time, graded.window) }, graded);
    S.plays.push(row);
    if (!S.practice) Analytics.recordRep(row, true); else Analytics.recordRep(row, false);
    const out = $('res-outcome');
    if (out) { out.textContent = graded.outcome.toUpperCase() + (sim.result && sim.result.yards && graded.key !== 'sack' ? ' +' + sim.result.yards : ''); out.className = graded.key === 'td' || graded.key === 'completion' || graded.key === 'checkdown' ? 'complete' : (graded.key === 'incomplete' ? 'incomplete' : 'sack'); }
    const why = $('res-why');
    if (why && graded.readOk && thrown && g.correct && thrown !== g.correct) why.textContent = (live && live.why ? live.why + '. ' : '') + 'Textbook progression is ' + ((play.progression || []).join(' → ') || g.correct) + '.';
    if (why && play && play.conflict) why.textContent = (why.textContent || '') + ' Conflict defender: ' + play.conflict + '.';
    renderWhatIf(sim);
    S.idx++;
    showScorebug();
    const nb = $('next-btn');
    if (nb && S.series && !S.practice) nb.firstChild.textContent = S.idx >= Session.SERIES_LEN ? 'Series summary ' : 'Next play ';
    maybeRapid(graded);
  }

  function maybeRapid(graded) {
    if (!rapidOn() || !graded) return;
    const good = graded.key === 'td' || graded.key === 'completion' || graded.key === 'checkdown';
    if (!good) return;
    const ban = $('rapid-banner'), res = $('result');
    if (res) { res.classList.add('rapid-hide'); }
    if (ban) {
      ban.hidden = false;
      $('rapid-out').textContent = (graded.outcome || 'Read') + ' · ' + (graded.points || 0) + ' pts';
      $('rapid-meta').textContent = (graded.time != null ? graded.time.toFixed(2) + 's release' : '');
    }
    S.rapidHold = false;
    if (S.rapidTimer) clearTimeout(S.rapidTimer);
    S.rapidTimer = setTimeout(() => {
      S.rapidTimer = 0;
      if (S.rapidHold) return;
      cancelRapid();
      const q = Q(); if (q && q.goNext) q.goNext();
    }, 1500);
  }

  function renderWhatIf(sim) {
    const list = $('whatif-list'); if (!list || !WhatIf) return;
    const alts = WhatIf.inspectAll(sim, { los: Q() && Q().state.dd && Q().state.dd.los });
    list.innerHTML = '<div class="lbl">What-If · other receivers at release</div>' + alts.map((a) =>
      `<button class="ghost small whatif-alt" data-id="${a.id}"><b>${a.id}</b> ${a.outcome} · sep ${(+a.sep).toFixed(1)} · lane ${(+a.lane).toFixed(1)} · close ${(+a.closing).toFixed(1)}</button>`).join('');
    list.querySelectorAll('.whatif-alt').forEach((b) => (b.onclick = () => inspectAlt(sim, b.dataset.id)));
  }

  function inspectAlt(sim, id) {
    const panel = $('whatif'); if (!panel) return;
    const a = WhatIf.project(sim, id, { los: Q() && Q().state.dd && Q().state.dd.los });
    panel.hidden = false;
    document.body.classList.add('inspect-rcv');
    panel.innerHTML = `<div class="ph"><span>WHAT-IF · ${id}</span><button class="ghost small" id="whatif-x">✕</button></div>
      <p>If you had thrown to <b>${id}</b> at release:</p>
      <p>Projected <b>${a.outcome}</b> · separation ${(+a.sep).toFixed(1)} yd · lane ${(+a.lane).toFixed(1)} yd · closing ${(+a.closing).toFixed(1)} yd/s</p>
      <p class="piq-small">${a.why || ''}</p>`;
    $('whatif-x').onclick = () => { panel.hidden = true; document.body.classList.remove('inspect-rcv'); };
    const q = Q(); if (q) { q.state.replay = null; $('replay-btn').click(); }
  }

  function openHub(tab) {
    const d = $('hub-drawer'); if (!d) return;
    d.hidden = false;
    d.querySelectorAll('[data-hub]').forEach((b) => b.classList.toggle('on', b.dataset.hub === tab));
    const body = $('hub-body');
    if (tab === 'lab' || tab === 'book') { body.innerHTML = Lab.renderLab(tab === 'book' ? 'book' : 'lab'); Lab.bindLab(body); }
    else if (tab === 'board') body.innerHTML = renderBoard();
    else body.innerHTML = renderBuilder();
    bindBoard(body); bindBuilder(body);
  }

  function renderBoard() {
    const dash = Analytics.dashboard();
    const focus = dash.focus || [];
    const ranks = Score.rankOf(P.rating);
    const prof = Analytics.compareProfiles();
    return `<div class="piq-lab">
      <div class="piq-card"><div class="piq-lbl">Pocket IQ Rating</div><div class="pi-rating">${Math.round(P.rating)}</div><div>${ranks.label}</div></div>
      <div class="piq-card"><div class="piq-lbl">Analytics</div>
        <p>Avg decision ${dash.avgDecision == null ? '—' : dash.avgDecision + 's'} · ${dash.idealPct}% of ideal window</p>
        <p>TD ${dash.outcomes.Touchdown} · Comp ${dash.outcomes.Completion} · CD ${dash.outcomes.Checkdown} · Inc ${dash.outcomes.Incomplete} · INT ${dash.outcomes.Interception} · Sack ${dash.outcomes.Sack}</p>
      </div>
      <div class="piq-card"><div class="piq-lbl">Focus areas</div>
        ${focus.map((f) => `<div>${f.kind}: <b>${f.id}</b> · ${(f.acc * 100).toFixed(0)}% (${f.n})</div>`).join('') || '<p>Play a series to unlock focus areas.</p>'}
        <button class="primary" id="train-weak">Train Weak Spots</button>
      </div>
      <div class="piq-card"><div class="piq-lbl">Roster</div>
        <table class="piq-sum"><tr><th>QB</th><th>IQ</th><th>Dec</th><th>TD</th><th>INT</th></tr>
        ${(prof.length ? prof : [{ name: P.profile, rating: P.rating, avgDecision: dash.avgDecision, td: dash.outcomes.Touchdown, int: dash.outcomes.Interception }]).map((p) => `<tr><td>${p.name}</td><td>${Math.round(p.rating || 0)}</td><td>${p.avgDecision || '—'}</td><td>${p.td || 0}</td><td>${p.int || 0}</td></tr>`).join('')}
        </table>
        <label>Profile name <input id="prof-name" value="${P.profile}"></label>
      </div>
      <div class="row"><button class="ghost" id="exp-json">Export JSON</button><button class="ghost" id="exp-csv">Export CSV</button><button class="ghost" id="imp-json">Import JSON</button></div>
      <textarea id="coach-io" rows="4" style="width:100%"></textarea>
    </div>`;
  }

  function bindBoard(body) {
    const tw = body.querySelector('#train-weak');
    if (tw) tw.onclick = () => {
      const f = (Analytics.focusAreas()[0]) || { kind: 'coverage', id: 'cover3' };
      P.practice = true; save(P); S.practice = true;
      const cov = (window.QBData.COVERAGES[f.id] && f.id) || Object.keys(window.QBData.COVERAGES).find((k) => window.QBData.COVERAGES[k].name === f.id || window.QBData.COVERAGES[k].variant === f.id) || 'cover3';
      const card = Session.practiceCard({ concept: f.kind === 'concept' ? f.id : null, coverages: [cov] });
      Q().startPlay(card); $('hub-drawer').hidden = true;
    };
    const name = body.querySelector('#prof-name');
    if (name) name.onchange = () => { P.profile = name.value.slice(0, 24) || 'QB 1'; save(P); Analytics.upsertProfile({ id: P.profile, name: P.profile, rating: P.rating }); };
    const dump = (txt, file, type) => { const t = body.querySelector('#coach-io'); t.value = txt; try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type })); a.download = file; a.click(); } catch (e) {} };
    const ej = body.querySelector('#exp-json'); if (ej) ej.onclick = () => dump(Analytics.exportJSON({ rating: P.rating }), 'pocketiq-coach-report.json', 'application/json');
    const ec = body.querySelector('#exp-csv'); if (ec) ec.onclick = () => dump(Analytics.exportCSV(), 'pocketiq-coach-report.csv', 'text/csv');
    const ij = body.querySelector('#imp-json'); if (ij) ij.onclick = () => { const t = body.querySelector('#coach-io'); if (!t.value.trim()) { t.focus(); return; } Analytics.importJSON(t.value); openHub('board'); };
  }

  function renderBuilder() {
    const tpls = Builder.templates();
    const lib = Builder.load();
    return `<div class="piq-lab"><div class="piq-lbl">Start from a template</div>
      <select id="b-tpl">${tpls.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')}</select>
      <button class="ghost" id="b-dup">Duplicate template</button>
      <div id="b-form"></div>
      <div class="piq-lbl">Saved (${lib.length})</div>
      ${lib.map((p, i) => `<div class="row"><span>${p.name}</span><button class="ghost tiny" data-edit="${i}">Edit</button><button class="ghost tiny" data-run="${i}">Preview 3D</button></div>`).join('') || '<i>none yet</i>'}
      <div class="row"><button class="ghost" id="b-exp">Export</button><button class="ghost" id="b-imp">Import</button></div>
      <textarea id="b-json" rows="3" style="width:100%"></textarea></div>`;
  }

  function bindBuilder(body) {
    let cur = Builder.fromTemplate((body.querySelector('#b-tpl') || {}).value);
    const form = body.querySelector('#b-form');
    const draw = () => {
      if (!form) return;
      form.innerHTML = `<label>Team name <input id="b-name" value="${cur.name}"></label>
        <label>Decision window <input id="b-win" type="number" step="0.1" value="${cur.decisionWindow || cur.idealTime || 1.6}"></label>
        <label>Sack time <input id="b-sack" type="number" step="0.1" value="${cur.sackTime || 3.6}"></label>
        <label>Speed <input id="b-spd" type="number" step="0.05" min="0.7" max="1.3" value="${cur.speed || 1}"></label>
        ${['X', 'H', 'Y', 'Z', 'RB'].map((id) => `<label>${id} route <select data-rt="${id}">${Object.keys(window.QBData.ROUTES).map((r) => `<option${(typeof cur.routes[id] === 'string' ? cur.routes[id] : '') === r ? ' selected' : ''}>${r}</option>`).join('')}</select>
          order <input data-ord="${id}" type="number" min="0" max="4" value="${cur.order[id] || 0}" style="width:48px"></label>`).join('')}
        <div class="row"><button class="primary" id="b-save">Save</button><button class="ghost" id="b-prev">Preview 3D</button></div>`;
      form.querySelector('#b-name').oninput = (e) => (cur.name = e.target.value);
      form.querySelector('#b-win').oninput = (e) => (cur.decisionWindow = cur.idealTime = +e.target.value);
      form.querySelector('#b-sack').oninput = (e) => (cur.sackTime = +e.target.value);
      form.querySelector('#b-spd').oninput = (e) => (cur.speed = +e.target.value);
      form.querySelectorAll('[data-rt]').forEach((s) => (s.onchange = () => (cur.routes[s.dataset.rt] = s.value)));
      form.querySelectorAll('[data-ord]').forEach((s) => (s.onchange = () => (cur.order[s.dataset.ord] = +s.value)));
      form.querySelector('#b-save').onclick = () => { const lib = Builder.load(); const i = lib.findIndex((p) => p.id === cur.id); if (i >= 0) lib[i] = cur; else lib.push(cur); Builder.save(lib); openHub('build'); };
      form.querySelector('#b-prev').onclick = () => { Q().startPlay(Builder.toEnginePlay(cur)); $('hub-drawer').hidden = true; };
    };
    draw();
    const dup = body.querySelector('#b-dup'); if (dup) dup.onclick = () => { cur = Builder.fromTemplate(body.querySelector('#b-tpl').value); draw(); };
    body.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => { cur = Builder.load()[+b.dataset.edit]; draw(); }));
    body.querySelectorAll('[data-run]').forEach((b) => (b.onclick = () => { Q().startPlay(Builder.toEnginePlay(Builder.load()[+b.dataset.run])); $('hub-drawer').hidden = true; }));
    const ex = body.querySelector('#b-exp'); if (ex) ex.onclick = () => { body.querySelector('#b-json').value = Builder.exportJSON(); };
    const im = body.querySelector('#b-imp'); if (im) im.onclick = () => { const t = body.querySelector('#b-json'); if (t.value.trim()) { Builder.importJSON(t.value); openHub('build'); } };
  }

  function tick() {
    updateShellChip(); updateFreeChip(); updateReadKey(); updateMotionBtn(); updatePocket();
    const chip = $('piq-rating'); if (chip) chip.textContent = Math.round(P.rating);
    requestAnimationFrame(tick);
  }

  function boot() {
    const chip = $('piq-rating'); if (chip) chip.textContent = Math.round(P.rating);
    if ($('hub-btn')) $('hub-btn').onclick = () => openHub('lab');
    if ($('hub-close')) $('hub-close').onclick = () => { $('hub-drawer').hidden = true; };
    document.querySelectorAll('#hub-tabs [data-hub]').forEach((b) => (b.onclick = () => openHub(b.dataset.hub)));
    if ($('whatif-btn')) $('whatif-btn').onclick = () => { pauseRapid(true); const q = Q(); if (q && q.state.sim) renderWhatIf(q.state.sim); };
    if ($('replay-btn')) $('replay-btn').addEventListener('click', () => pauseRapid(true));
    if ($('rapid-pause')) $('rapid-pause').onclick = () => pauseRapid(true);
    if ($('opt-readkey')) { $('opt-readkey').checked = !!P.readKey; $('opt-readkey').onchange = (e) => { P.readKey = e.target.checked; save(P); }; }
    ['opt-rapid', 'opt-rapid-menu'].forEach((id) => { const el = $(id); if (el) el.onchange = (e) => setRapid(e.target.checked); });
    if ($('opt-lock-menu')) $('opt-lock-menu').onchange = (e) => setLock(e.target.checked);
    document.querySelectorAll('#menu-series [data-game-mode]').forEach((b) => (b.onclick = () => setGameMode(b.dataset.gameMode)));
    document.querySelectorAll('#menu-tiers [data-diff]').forEach((b) => (b.onclick = () => { const sel = $('difficulty'); if (sel) { sel.value = b.dataset.diff; sel.dispatchEvent(new Event('change')); } syncChrome(); }));
    if ($('menu-lab')) $('menu-lab').onclick = () => { $('menu').hidden = true; openHub('lab'); };
    if ($('menu-book')) $('menu-book').onclick = () => { $('menu').hidden = true; openHub('book'); };
    if ($('menu-export')) $('menu-export').onclick = () => { $('menu').hidden = true; openHub('board'); };
    window.addEventListener('pocketiq:rep', onRep);
    if (localStorage.getItem(LOCK_KEY) === 'on') { S.lockOn = true; S.lockBase = playById(localStorage.getItem(LOCK_ID)) || captureLockBase(); }
    syncChrome();
    window.QB16 = { startSeries, showSeriesSummary, openHub, sendMotion, state: S, prefs: () => P, dismissWhatIf, cancelRapid, beforeNext, nextForced, setLock, setRapid, rapidOn, setGameMode };
    tick();
  }

  if (window.__qb3d) boot(); else window.addEventListener('pocketiq:ready', boot, { once: true });
})();
