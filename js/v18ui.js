/**
 * v18ui.js — compact QB mental-rep shell: launch menu, in-game Menu, Settings,
 * wristband, Game-Plan Drill, terminology, progress heatmap, daily challenge,
 * and the 3D key-defender read replay. Player-facing only.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const Score = window.QBScore, Session = window.QBSession, Analytics = window.QBAnalytics;
  const Terms = window.QBTerms, Daily = window.QBDaily, Rating = window.QBRating, Audio = window.QBAudio;
  const PACKS = [
    { id: 'all', label: 'All' },
    { id: 'redzone', label: 'Red Zone' },
    { id: 'thirdLong', label: '3rd & Long' },
    { id: 'twomin', label: '2-Minute' },
    { id: 'blitz', label: 'Blitz' },
  ];
  const TIERS = [
    { id: 'youth', label: 'Youth' },
    { id: 'rookie', label: 'HS' },
    { id: 'starter', label: 'College' },
    { id: 'pro', label: 'Pro' },
  ];
  const PLAN_KEY = 'pocketiq3d.gamePlan';
  const PACK_KEY = 'pocketiq3d.pack';
  const WB_KEY = 'pocketiq3d.wristband';

  const S18 = { pack: 'all', plan: null, keyReplay: null, wbOpen: true, lastGraded: null };

  function Q() { return window.__qb3d; }
  function loadPlan() {
    try { return JSON.parse(localStorage.getItem(PLAN_KEY) || 'null'); } catch (e) { return null; }
  }
  function savePlan(p) { localStorage.setItem(PLAN_KEY, JSON.stringify(p)); S18.plan = p; }
  try { S18.pack = localStorage.getItem(PACK_KEY) || 'all'; } catch (e) {}
  S18.plan = loadPlan();
  try { S18.wbOpen = localStorage.getItem(WB_KEY) !== 'off'; } catch (e) {}

  function ratingNow() {
    if (Rating) return Rating.snapshot();
    return { rating: 50, byTier: {}, delta30: 0, msDelta30: null, history: [] };
  }

  function shellHTML(kind) {
    const snap = ratingNow();
    const daily = Daily ? Daily.status() : { streak: 0, done: false };
    const close = kind === 'launch'
      ? ''
      : `<button type="button" class="ghost piq-close" id="menu-close" data-close="${kind}">✕ Close</button>`;
    const title = kind === 'launch' ? 'Mental reps' : 'Menu';
    return `<div class="piq-shell-inner">
      <header class="piq-top">
        <div>
          <div class="piq-brand">POCKET<span>IQ</span></div>
          <div class="piq-kicker">${title} · read recognition, timing, ball security</div>
        </div>
        <div class="piq-top-right">
          <div class="piq-iq"><small>Pocket IQ</small><b>${Math.round(snap.rating)}</b></div>
          ${close}
        </div>
      </header>
      <div class="piq-lbl">Play Now</div>
      <div class="piq-hero" id="${kind}-hero">
        <button type="button" class="piq-card mental" data-game-mode="mental"><b>Mental Rep</b><span>Unranked practice. Work the progression and review the key defender.</span></button>
        <button type="button" class="piq-card rapid" data-game-mode="rapid"><b>Rapid Fire</b><span>Unranked speed reps. Train release timing under a live rush.</span></button>
        <button type="button" class="piq-card graded" data-game-mode="graded"><b>8-Play Graded</b><span>Ranked series. Updates your Pocket IQ Rating.</span></button>
        <button type="button" class="piq-card daily" data-game-mode="daily"><b>Daily Challenge</b><span>Today's 8 looks. Same card for every QB.</span><em class="piq-streak">${daily.streak || 0} day streak</em></button>
      </div>
      <div class="piq-lbl">Quick Setup</div>
      <div class="piq-setup">
        <div class="piq-pills" data-tiers>${TIERS.map((t) => `<button type="button" class="piq-pill" data-diff="${t.id}">${t.label}</button>`).join('')}</div>
        <div class="piq-pills" data-packs>${PACKS.map((p) => `<button type="button" class="piq-pill" data-pack="${p.id}">${p.label}</button>`).join('')}</div>
        <button type="button" class="piq-pill plan-btn" data-plan>Game-Plan Drill</button>
      </div>
      <nav class="piq-tabs">
        <button type="button" class="piq-tab" data-open="progress">Progress &amp; Heatmap</button>
        <button type="button" class="piq-tab" data-open="terms">My Terminology</button>
        <button type="button" class="piq-tab" data-open="settings">Settings</button>
      </nav>
    </div>`;
  }

  function bindShell(root, kind) {
    if (!root) return;
    root.querySelectorAll('[data-game-mode]').forEach((b) => (b.onclick = () => startMode(b.dataset.gameMode, kind)));
    root.querySelectorAll('[data-diff]').forEach((b) => (b.onclick = () => {
      const sel = $('difficulty'); if (sel) { sel.value = b.dataset.diff; sel.dispatchEvent(new Event('change')); }
      syncShells();
    }));
    root.querySelectorAll('[data-pack]').forEach((b) => (b.onclick = () => {
      S18.pack = b.dataset.pack; localStorage.setItem(PACK_KEY, S18.pack);
      if (window.QB16) { const p = window.QB16.prefs(); p.situation = S18.pack === 'all' ? p.situation : S18.pack; p.seriesMode = S18.pack === 'all' ? 'random' : 'situational'; }
      syncShells();
    }));
    const plan = root.querySelector('[data-plan]'); if (plan) plan.onclick = () => openGamePlan();
    root.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openDrawer(b.dataset.open)));
    const c = root.querySelector('[data-close]'); if (c) c.onclick = () => { if (kind === 'menu') $('menu').hidden = true; };
  }

  function syncShells() {
    const diff = (Q() && Q().state.diff) || 'starter';
    document.querySelectorAll('[data-diff]').forEach((b) => b.classList.toggle('on', b.dataset.diff === diff));
    document.querySelectorAll('[data-pack]').forEach((b) => b.classList.toggle('on', b.dataset.pack === S18.pack));
    document.querySelectorAll('[data-plan]').forEach((b) => b.classList.toggle('on', !!(S18.plan && S18.plan.on)));
    const snap = ratingNow();
    document.querySelectorAll('.piq-iq b').forEach((el) => (el.textContent = Math.round(snap.rating)));
    const daily = Daily ? Daily.status() : { streak: 0 };
    document.querySelectorAll('.piq-streak').forEach((el) => (el.textContent = (daily.streak || 0) + ' day streak'));
    const chip = $('piq-rating'); if (chip) chip.textContent = Math.round(snap.rating);
  }

  function mountLaunch() {
    let h = $('pi-home');
    if (!h) { h = document.createElement('div'); h.id = 'pi-home'; document.body.appendChild(h); }
    h.className = 'piq-screen';
    h.innerHTML = shellHTML('launch');
    h.hidden = false;
    bindShell(h, 'launch');
    syncShells();
  }

  function mountMenu() {
    const m = $('menu'); if (!m) return;
    m.className = 'piq-screen';
    m.innerHTML = shellHTML('menu');
    bindShell(m, 'menu');
    syncShells();
  }

  function hideLaunch() {
    const h = $('pi-home'); if (h) h.hidden = true;
    if (window.PocketHub && window.PocketHub.hideHome) window.PocketHub.hideHome();
  }

  function startMode(mode, from) {
    if (Audio) Audio.unlock();
    hideLaunch();
    if ($('menu')) $('menu').hidden = true;
    closeDrawers();
    if (mode === 'daily') startDaily();
    else if (window.QB16) window.QB16.setGameMode(mode);
    void from;
  }

  function startDaily() {
    const pack = S18.pack === 'all' ? null : S18.pack;
    const series = Daily.build(Daily.today(), { pack: pack || 'all' });
    if (window.QB16) {
      window.QB16.setRapid(false);
      const st = window.QB16.state;
      st.practice = false; st.plays = []; st.streak = 0; st.idx = 0; st.gameMode = 'daily';
      st.series = series;
      st.lockOn = false;
    }
    const q = Q(); if (q && series.plays[0]) q.startPlay(series.plays[0]);
  }

  function openDrawer(name) {
    closeDrawers();
    if (name === 'settings') renderSettings();
    else if (name === 'terms') renderTerms();
    else renderProgress();
  }
  function closeDrawers() {
    ['piq-settings', 'piq-terms', 'piq-progress', 'piq-plan'].forEach((id) => { const el = $(id); if (el) el.hidden = true; });
  }

  function ensure(id, cls) {
    let el = $(id);
    if (!el) { el = document.createElement('section'); el.id = id; el.className = cls || 'piq-screen'; document.body.appendChild(el); }
    return el;
  }

  function renderSettings() {
    const el = ensure('piq-settings');
    const mute = Audio && Audio.muted();
    const icons = localStorage.getItem('pocketiq3d.showReceiverIcons') === 'on';
    const cam = localStorage.getItem('pocketiq3d.camera') || 'pulled';
    el.hidden = false;
    el.innerHTML = `<div class="piq-shell-inner">
      <header class="piq-top"><div><div class="piq-brand">SETTINGS</div><div class="piq-kicker">Camera, audio, and on-field vision</div></div>
        <button type="button" class="ghost piq-close" id="set-close">✕ Close</button></header>
      <div class="piq-set-grid">
        <label class="piq-set"><input type="checkbox" id="set-icons" ${icons ? 'checked' : ''}> Show Receiver Icons</label>
        <label class="piq-set"><input type="checkbox" id="opt-mute" ${mute ? 'checked' : ''}> Audio Mute</label>
        <label class="piq-set">Camera
          <select id="set-cam"><option value="pulled">Behind QB</option><option value="classic">Classic QB view</option><option value="eye">QB eye level</option></select>
        </label>
        <label class="piq-set">Graphics
          <select id="set-gfx"><option value="auto">Auto</option><option value="high">High</option><option value="low">Low</option></select>
        </label>
        <label class="piq-set"><input type="checkbox" id="set-quiz"> Optional pre-snap quiz</label>
        <label class="piq-set"><input type="checkbox" id="opt-wb" ${S18.wbOpen ? 'checked' : ''}> Show QB Wristband pre-snap</label>
      </div>
      <p class="piq-note">Receiver icons stay off by default so you train real-field vision. Tap targets remain active.</p>
    </div>`;
    $('set-close').onclick = () => { el.hidden = true; };
    $('set-cam').value = cam === 'classic' || cam === 'eye' ? cam : 'pulled';
    $('set-cam').onchange = (e) => { localStorage.setItem('pocketiq3d.camera', e.target.value); const s = $('cam-sel'); if (s) s.value = e.target.value; };
    $('set-gfx').value = ['auto', 'high', 'low'].includes(localStorage.getItem('pocketiq3d.graphics')) ? localStorage.getItem('pocketiq3d.graphics') : 'auto';
    $('set-gfx').onchange = (e) => { localStorage.setItem('pocketiq3d.graphics', e.target.value); location.reload(); };
    $('set-icons').onchange = (e) => {
      localStorage.setItem('pocketiq3d.showReceiverIcons', e.target.checked ? 'on' : 'off');
      document.body.classList.toggle('show-rcv-icons', e.target.checked);
      ['opt-icons', 'opt-icons-menu'].forEach((id) => { const old = $(id); if (old) old.checked = e.target.checked; });
    };
    $('opt-mute').onchange = (e) => { if (Audio) Audio.setMute(e.target.checked); };
    $('set-quiz').checked = localStorage.getItem('pocketiq3d.quizMode') === 'on';
    $('set-quiz').onchange = (e) => {
      localStorage.setItem('pocketiq3d.quizMode', e.target.checked ? 'on' : 'off');
      localStorage.setItem('pocketiq3d.gameType', e.target.checked ? 'call' : 'read');
    };
    $('opt-wb').onchange = (e) => { S18.wbOpen = e.target.checked; localStorage.setItem(WB_KEY, S18.wbOpen ? 'on' : 'off'); paintWristband(); };
  }

  function renderTerms() {
    const el = ensure('piq-terms');
    const cat = Terms.catalog();
    const t = Terms.load();
    const row = (kind, item) => `<label class="piq-term"><span>${item.name}</span><input data-kind="${kind}" data-id="${item.id}" value="${(t[kind] && (t[kind][item.id] || t[kind][item.key])) || ''}" placeholder="Your call"></label>`;
    el.hidden = false;
    el.innerHTML = `<div class="piq-shell-inner">
      <header class="piq-top"><div><div class="piq-brand">MY TERMINOLOGY</div><div class="piq-kicker">Rename built-in plays, formations, and coverages to your language</div></div>
        <button type="button" class="ghost piq-close" id="tm-close">✕ Close</button></header>
      <div class="piq-lbl">Plays</div>${cat.plays.map((p) => row('plays', p)).join('')}
      <div class="piq-lbl">Formations</div>${cat.formations.map((p) => row('formations', p)).join('')}
      <div class="piq-lbl">Coverages</div>${cat.coverages.map((p) => row('coverages', p)).join('')}
      <div class="row" style="margin-top:12px">
        <button type="button" class="ghost" id="tm-exp">Export JSON</button>
        <button type="button" class="ghost" id="tm-imp">Import JSON</button>
      </div>
      <textarea id="tm-json" rows="3" placeholder="Personal backup JSON"></textarea>
    </div>`;
    $('tm-close').onclick = () => { el.hidden = true; paintWristband(); applyWhisper(); };
    el.querySelectorAll('input[data-kind]').forEach((inp) => (inp.onchange = () => Terms.setAlias(inp.dataset.kind, inp.dataset.id, inp.value)));
    $('tm-exp').onclick = () => { $('tm-json').value = Terms.exportJSON(); };
    $('tm-imp').onclick = () => { const v = $('tm-json').value.trim(); if (v) { Terms.importJSON(v); renderTerms(); } };
  }

  function seedDemoIfEmpty() {
    const a = Analytics.load();
    if ((a.reps || []).length >= 6) return;
    const demo = [
      { coverage: 'cover3', concept: 'Smash', readOk: true, time: 1.62, outcome: 'Completion', points: 84 },
      { coverage: 'cover3', concept: 'Four Verticals', readOk: false, time: 2.41, outcome: 'Incomplete', points: 28 },
      { coverage: 'cover2', concept: 'Smash', readOk: true, time: 1.88, outcome: 'Touchdown', points: 91 },
      { coverage: 'cover2', concept: 'Stick', readOk: false, time: 2.22, outcome: 'Incomplete', points: 24 },
      { coverage: 'cover4', concept: 'Stick', readOk: true, time: 1.41, outcome: 'Completion', points: 80 },
      { coverage: 'cover1', concept: 'Mesh', readOk: false, time: 2.55, outcome: 'Interception', points: 8 },
      { coverage: 'cover0', concept: 'Hot Slants', readOk: true, time: 1.12, outcome: 'Completion', points: 86 },
      { coverage: 'cover3', concept: 'Flood (Sail)', readOk: false, time: 2.70, outcome: 'Sack', points: 6 },
    ];
    demo.forEach((r) => Analytics.recordRep(Object.assign({ at: new Date().toISOString(), play: r.concept }, r), false));
    if (Rating && Rating.snapshot().n < 2) {
      Rating.record({ score: 62, tier: 'college', avgMs: 1880 });
      Rating.record({ score: 71, tier: 'college', avgMs: 1740 });
      Rating.record({ score: 68, tier: 'college', avgMs: 1690 });
    }
  }

  function renderProgress() {
    seedDemoIfEmpty();
    const el = ensure('piq-progress');
    const snap = ratingNow();
    const heat = Analytics.heatmap();
    const dash = Analytics.dashboard();
    el.hidden = false;
    el.innerHTML = `<div class="piq-shell-inner">
      <header class="piq-top"><div><div class="piq-brand">PROGRESS &amp; HEATMAP</div><div class="piq-kicker">Pocket IQ trend, timing, and coverage × concept reads</div></div>
        <button type="button" class="ghost piq-close" id="pg-close">✕ Close</button></header>
      <div class="piq-statrow">
        <div class="piq-statcard"><small>Pocket IQ</small><b>${Math.round(snap.rating)}</b></div>
        <div class="piq-statcard"><small>30-day rating</small><b class="${snap.delta30 >= 0 ? 'up' : 'dn'}">${snap.delta30 >= 0 ? '+' : ''}${snap.delta30}</b></div>
        <div class="piq-statcard"><small>30-day release</small><b>${snap.msDelta30 == null ? '—' : ((snap.msDelta30 > 0 ? '+' : '') + snap.msDelta30 + ' ms')}</b></div>
        <div class="piq-statcard"><small>Avg decision</small><b>${dash.avgDecision == null ? '—' : dash.avgDecision + 's'}</b></div>
      </div>
      <canvas id="piq-trend" width="640" height="160"></canvas>
      <div class="piq-lbl">Coverage × Concept</div>
      <div id="piq-heat" class="piq-heat"></div>
      <button type="button" class="primary" id="fix-weak">Fix My Weakest Read</button>
    </div>`;
    $('pg-close').onclick = () => { el.hidden = true; };
    drawTrend($('piq-trend'), snap.history);
    drawHeat($('piq-heat'), heat);
    $('fix-weak').onclick = () => {
      const covs = Analytics.weakestCoverages(3);
      closeDrawers(); hideLaunch(); if ($('menu')) $('menu').hidden = true;
      if (window.QB16) {
        window.QB16.setGameMode('mental');
        window.QB16.state.practice = true;
        window.QB16.state.lockOn = false;
      }
      const card = Session.practiceCard({ coverages: covs });
      Q().startPlay(card);
    };
  }

  function drawTrend(cv, history) {
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    ctx.fillStyle = '#101814'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2a3d34'; ctx.beginPath(); ctx.moveTo(36, 12); ctx.lineTo(36, h - 24); ctx.lineTo(w - 12, h - 24); ctx.stroke();
    const pts = (history && history.length) ? history.slice(-10) : [{ score: 50 }, { score: 50 }];
    ctx.strokeStyle = '#1fe08a'; ctx.lineWidth = 2.5; ctx.beginPath();
    pts.forEach((p, i) => {
      const x = 36 + (w - 56) * (pts.length === 1 ? 0 : i / (pts.length - 1));
      const y = 12 + (h - 40) * (1 - (p.score || 0) / 100);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = '#8aa396'; ctx.font = '11px sans-serif'; ctx.fillText('Last graded series', 40, h - 8);
  }

  function drawHeat(root, heat) {
    if (!root) return;
    if (!heat.cells.length) { root.innerHTML = '<p class="piq-note">Complete a few reps to fill the heatmap.</p>'; return; }
    const covs = heat.coverages.slice(0, 8), cons = heat.concepts.slice(0, 8);
    let html = '<table><tr><th></th>' + cons.map((c) => `<th>${c}</th>`).join('') + '</tr>';
    covs.forEach((cv) => {
      html += `<tr><th>${cv}</th>` + cons.map((cn) => {
        const cell = heat.cells.find((x) => x.coverage === cv && x.concept === cn);
        if (!cell) return '<td class="empty">—</td>';
        const hue = Math.round(cell.acc * 120);
        return `<td style="background:hsl(${hue} 55% 22%)">${Math.round(cell.acc * 100)}%<small>${cell.avgMs} ms</small></td>`;
      }).join('') + '</tr>';
    });
    root.innerHTML = html + '</table>';
  }

  function openGamePlan() {
    const el = ensure('piq-plan');
    const plays = Session.passPlays();
    const names = [];
    const seen = new Set();
    plays.forEach((p) => { if (!seen.has(p.name)) { seen.add(p.name); names.push(p); } });
    const covs = Object.keys(window.QBData.COVERAGES);
    const plan = S18.plan || { plays: [], coverages: [], blitzes: ['MUG', 'FIRE'], on: false };
    el.hidden = false;
    el.innerHTML = `<div class="piq-shell-inner">
      <header class="piq-top"><div><div class="piq-brand">GAME-PLAN DRILL</div><div class="piq-kicker">Pick 1–5 concepts and 4–6 coverages or blitzes to rep</div></div>
        <button type="button" class="ghost piq-close" id="gp-close">✕ Close</button></header>
      <div class="piq-lbl">Concepts (1–5)</div>
      <div class="piq-pills wrap" id="gp-plays">${names.map((p) => `<button type="button" class="piq-pill${plan.plays.includes(p.id) || plan.plays.includes(p.name) ? ' on' : ''}" data-play="${p.id}">${Terms.playName(p)}</button>`).join('')}</div>
      <div class="piq-lbl">Coverages / blitz looks (4–6)</div>
      <div class="piq-pills wrap" id="gp-covs">${covs.map((k) => `<button type="button" class="piq-pill${(plan.coverages || []).includes(k) ? ' on' : ''}" data-cov="${k}">${Terms.coverageName(k)}</button>`).join('')}</div>
      <p class="piq-note" id="gp-err"></p>
      <div id="gp-live" class="piq-note"></div>
      <button type="button" class="primary" id="gp-go">Start Game-Plan Drill</button>
    </div>`;
    $('gp-close').onclick = () => { el.hidden = true; };
    el.querySelectorAll('[data-play]').forEach((b) => (b.onclick = () => b.classList.toggle('on')));
    el.querySelectorAll('[data-cov]').forEach((b) => (b.onclick = () => b.classList.toggle('on')));
    $('gp-go').onclick = () => {
      const ps = [...el.querySelectorAll('#gp-plays .on')].map((b) => b.dataset.play);
      const cs = [...el.querySelectorAll('#gp-covs .on')].map((b) => b.dataset.cov);
      if (ps.length < 1 || ps.length > 5) { $('gp-err').textContent = 'Select 1 to 5 concepts.'; return; }
      if (cs.length < 4 || cs.length > 6) { $('gp-err').textContent = 'Select 4 to 6 coverages.'; return; }
      savePlan({ plays: ps, coverages: cs, blitzes: ['MUG', 'FIRE', 'NICK'], on: true });
      closeDrawers(); hideLaunch(); if ($('menu')) $('menu').hidden = true;
      if (window.QB16) { window.QB16.setGameMode('mental'); window.QB16.setLock(false); window.QB16.state.gamePlan = S18.plan; }
      Q().startPlay(Session.gamePlanCard(S18.plan));
      paintPlanLive();
    };
    paintPlanLive();
  }

  function paintPlanLive() {
    const box = $('gp-live'); if (!box || !window.QB16) return;
    const rows = (window.QB16.state.plays || []).filter((p) => p.coverage);
    if (!rows.length) { box.textContent = ''; return; }
    const by = {};
    rows.forEach((r) => {
      const k = r.coverage || 'look';
      by[k] = by[k] || { n: 0, ok: 0, t: 0 };
      by[k].n++; if (r.readOk) by[k].ok++; by[k].t += r.rawMs || (r.time || 0) * 1000;
    });
    box.innerHTML = Object.entries(by).map(([k, v]) => `${k}: ${Math.round(100 * v.ok / v.n)}% · ${Math.round(v.t / v.n)} ms`).join(' · ');
  }

  function keyCue(play, sim) {
    const c = (play && play.conflict) || '';
    if (/FS|safety/i.test(c)) return 'Key: Mike / Field Safety';
    if (/CB|corner/i.test(c)) return 'Key: Corner / Hole player';
    if (/apex|nickel/i.test(c)) return 'Key: Apex / Nickel';
    if (/rat|hook|mike/i.test(c)) return 'Key: Mike / Hook';
    const shell = sim && sim.cov && sim.cov.shell;
    if (shell === 'C0') return 'Key: Mike / Free rusher';
    if (shell === 'C2' || shell === 'C5') return 'Key: Mike / Hole player';
    return 'Key: Mike / Field Safety';
  }

  function progressionText(play) {
    const prog = (play && play.progression) || [];
    if (!prog.length) return '1 · 2 · 3  ·  read it live';
    return prog.slice(0, 3).map((id, i) => `${i + 1} ${id}`).join('  ·  ') + (prog[3] ? '  ·  CD ' + prog[3] : '');
  }

  function paintWristband() {
    const el = $('wristband'); if (!el) return;
    const q = Q(), sim = q && q.state.sim, play = sim && sim.play;
    const pre = sim && sim.phase === 'presnap';
    if (!play || !pre || !S18.wbOpen) { el.hidden = true; return; }
    el.hidden = false;
    const idx = window.QB16 && window.QB16.state.series && !window.QB16.state.practice ? (window.QB16.state.idx + 1) : ((q.state.session && q.state.session.reps) || 0) + 1;
    $('wb-num').textContent = 'PLAY ' + idx;
    $('wb-form').textContent = Terms.formationName(play.formation);
    $('wb-play').textContent = Terms.playName(play);
    $('wb-key').textContent = keyCue(play, sim);
    $('wb-prog').textContent = progressionText(play);
    el.classList.toggle('collapsed', !S18.wbOpen);
  }

  function applyWhisper() {
    const q = Q(), play = q && q.state.sim && q.state.sim.play;
    if (!play || !$('concept')) return;
    $('concept').textContent = `${Terms.playName(play)} · ${Terms.formationName(play.formation)}`;
  }

  function findKeyDefender(sim, play) {
    const defs = (sim && sim.defense) || [];
    const cue = ((play && play.conflict) || '') + ' ' + keyCue(play, sim);
    const pick = (fn) => defs.find(fn);
    if (/FS|safety/i.test(cue)) return pick((d) => d.label === 'FS' || d.id === 'S2' || d.id === 'S1') || pick((d) => d.id === 'M');
    if (/CB|corner/i.test(cue)) return pick((d) => d.id === 'CB1' || d.label === 'C');
    if (/apex|nickel/i.test(cue)) return pick((d) => d.id === 'NB' || d.label === 'N');
    return pick((d) => d.id === 'M' || d.label === 'M') || defs.find((d) => d.job && d.job.type !== 'rush') || defs[0];
  }

  function coachNote(sim, graded, def) {
    const t = (sim.throwInfo && sim.throwInfo.time) || sim.t || 0;
    const win = (graded && graded.window) || 1.6;
    const delta = t - win;
    const sign = delta >= 0 ? '+' : '';
    const who = def ? (def.label === 'M' ? 'Mike' : def.label === 'FS' ? 'Field safety' : def.label || 'Key defender') : 'Key defender';
    const live = graded && graded.live;
    if (graded && graded.key === 'checkdown') return `${who} closed the primary — checkdown opened at ${t.toFixed(1)}s (${sign}${delta.toFixed(2)}s)`;
    if (live && live.wide) return `${who} stayed leveraged away — wide-open window at ${t.toFixed(1)}s (${sign}${delta.toFixed(2)}s)`;
    if (graded && graded.readOk) return `${who} declared late — the open window was ${t.toFixed(1)}s (${sign}${delta.toFixed(2)}s vs target)`;
    return `${who} squeezed the window — release ${t.toFixed(1)}s (${sign}${delta.toFixed(2)}s vs target)`;
  }

  function showKeyReplay(sim, graded) {
    const play = sim.play;
    const def = findKeyDefender(sim, play);
    S18.keyReplay = { defId: def && def.id, t0: Math.max(0, ((sim.throwInfo && sim.throwInfo.time) || 1.6) - 1.6), playing: true };
    if (Q()) {
      Q().state.keyDefId = def && def.id;
      Q().state.keyReplay = true;
    }
    const panel = $('key-replay'); if (!panel) return;
    panel.hidden = false;
    $('kr-note').textContent = coachNote(sim, graded, def);
    $('kr-delta').textContent = graded ? `${graded.ratioPct}% of ideal · ${graded.rawMs} ms` : '';
    if (Q() && Q().startKeyReplay) Q().startKeyReplay();
  }

  function hideKeyReplay() {
    const panel = $('key-replay'); if (panel) panel.hidden = true;
    if (Q()) { Q().state.keyReplay = false; Q().state.keyDefId = null; }
    S18.keyReplay = null;
  }

  function onRep(ev) {
    const { g, play, sim } = ev.detail;
    const q = Q();
    const tier = (q && q.state.diff) || 'college';
    const window = Score.idealWindow(play, tier);
    const graded = Score.gradePlay({
      sim, live: g.live, textbook: g.correct, decisionWindow: window,
      timingSlack: 0.35, tier, situation: (play && play.situation) || 'normal',
      streak: window.QB16 ? window.QB16.state.streak : 0,
      los: q && q.state.dd && q.state.dd.los, dd: q && q.state.dd, graded: !(window.QB16 && window.QB16.state.practice),
    });
    S18.lastGraded = graded;
    const extra = $('res-scoreline');
    if (extra) extra.innerHTML = `Read ${graded.readPts} · Timing ${graded.speedPts} (${graded.ratioPct}% of ideal · ${graded.rawMs} ms) · Security ${graded.secPts} · Rep ${graded.points}`;
    const why = $('res-why');
    if (why) {
      const aliasPlay = Terms.playName(play);
      why.textContent = (g.live && g.live.why ? g.live.why + '. ' : '') + `${aliasPlay}: ${graded.ratioPct}% of ideal time (${graded.rawMs} ms).`;
    }
    if (Audio) {
      Audio.stopHum();
      if (graded.key === 'int' || graded.key === 'sack') Audio.thud();
      else if (graded.readOk && graded.onTime && graded.positive) Audio.confirm();
    }
    const mental = window.QB16 && (window.QB16.state.gameMode === 'mental' || window.QB16.state.practice);
    if (mental || true) showKeyReplay(sim, graded);
    paintPlanLive();
    applyWhisper();
  }

  function onSnap() {
    const wb = $('wristband'); if (wb) wb.hidden = true;
    hideKeyReplay();
    if (Audio) { Audio.unlock(); Audio.snap(); }
  }
  function onThrow() { if (Audio) Audio.release(); }

  function tickPressure() {
    const q = Q(), sim = q && q.state.sim;
    if (!Audio || !sim || sim.phase !== 'live' || sim.throwInfo) { if (Audio) Audio.setPressure(0); return; }
    const sack = sim.sackTime || 3.6;
    Audio.setPressure(Math.max(0, (sim.t / sack) - 0.35) / 0.65);
    requestAnimationFrame(tickPressure);
  }

  function bindReplayUi() {
    const play = $('kr-play'), scrub = $('kr-scrub'), btn = $('replay-read');
    if (play) play.onclick = () => { if (Q() && Q().toggleKeyReplay) Q().toggleKeyReplay(); };
    if (scrub) scrub.oninput = () => { if (Q() && Q().seekKeyReplay) Q().seekKeyReplay(+scrub.value); };
    if (btn) btn.onclick = () => { const q = Q(); if (q && q.state.sim) showKeyReplay(q.state.sim, S18.lastGraded); };
    const wbT = $('wb-toggle'); if (wbT) wbT.onclick = () => { S18.wbOpen = !S18.wbOpen; localStorage.setItem(WB_KEY, S18.wbOpen ? 'on' : 'off'); paintWristband(); };
  }

  function boot() {
    mountMenu();
    bindReplayUi();
    if ($('menu-btn')) $('menu-btn').onclick = () => { mountMenu(); $('menu').hidden = !$('menu').hidden; };
    window.addEventListener('pocketiq:rep', onRep);
    window.addEventListener('pocketiq:snap', onSnap);
    window.addEventListener('pocketiq:throw', onThrow);
    window.addEventListener('pocketiq:play', () => { paintWristband(); applyWhisper(); hideKeyReplay(); });
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => { if (Audio) Audio.unlock(); }, { once: true, passive: true }));
    const params = new URLSearchParams(location.search);
    const auto = params.get('home') === '1' || (!navigator.webdriver && params.get('home') !== '0');
    if (auto) mountLaunch();
    window.QB18 = { mountLaunch, mountMenu, renderSettings, renderProgress, renderTerms, openGamePlan, startDaily, startMode, state: S18, showKeyReplay, hideKeyReplay, paintWristband, syncShells };
    try { window.dispatchEvent(new Event('pocketiq:v18')); } catch (e) {}
    syncShells();
    paintWristband();
    requestAnimationFrame(tickPressure);
  }

  if (window.__qb3d) boot(); else window.addEventListener('pocketiq:ready', boot, { once: true });
})();
