/**
 * session.js — v16 8-play graded Series vs unlimited Practice.
 * Random / Adaptive / Situational / Custom playbook. Practice never moves rating.
 */
(function (root) {
  const D = root.QBData || (typeof require !== 'undefined' ? require('./data.js') : null);
  const Analytics = root.QBAnalytics || (typeof require !== 'undefined' ? require('./analytics.js') : null);
  const SERIES_LEN = 8;

  const MODES = [
    { id: 'random', label: 'Random Series', desc: 'Eight varied concepts and coverages.' },
    { id: 'adaptive', label: 'Targeted Series', desc: 'Weights the looks and concepts where your timing or accuracy is weakest.' },
    { id: 'situational', label: 'Situational Series', desc: '3rd & long, red zone, two-minute, or blitz pressure.' },
    { id: 'custom', label: 'Custom Playbook', desc: 'Reps from saved or coach-imported plays.' },
  ];
  const SITUATIONS = [
    { id: 'thirdLong', label: '3rd & Long', down: 3, togo: 11, los: 42 },
    { id: 'redzone', label: 'Red Zone', down: 1, togo: 8, los: 86 },
    { id: 'twomin', label: '2-Minute', down: 2, togo: 7, los: 48 },
    { id: 'blitz', label: 'Blitz Pressure', down: 2, togo: 6, los: 35, pressure: true },
  ];

  function passPlays() { return (D.PLAYS || []).filter((p) => (p.type || 'pass') !== 'run'); }
  function covKeys() { return Object.keys(D.COVERAGES || {}); }

  function shuffle(a, rng) {
    const r = rng || Math.random, out = a.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  function weightPick(items, weightFn, rng) {
    const r = rng || Math.random;
    const w = items.map((it) => Math.max(0.05, weightFn(it)));
    const sum = w.reduce((s, v) => s + v, 0);
    let x = r() * sum;
    for (let i = 0; i < items.length; i++) { x -= w[i]; if (x <= 0) return items[i]; }
    return items[items.length - 1];
  }

  function applyLook(play, coverage, pressure) {
    const p = Object.assign({}, play, { coverage: coverage || play.coverage, pressure: pressure || play.pressure || 'NONE' });
    return p;
  }

  function situationOf(id) { return SITUATIONS.find((s) => s.id === id) || SITUATIONS[0]; }

  const CLUTCH_SCRIPT = [
    { situation: 'normal', down: 1, togo: 10, los: 28 },
    { situation: 'normal', down: 2, togo: 7, los: 34 },
    { situation: 'thirdLong', down: 3, togo: 11, los: 42 },
    { situation: 'normal', down: 1, togo: 10, los: 47 },
    { situation: 'redzone', down: 1, togo: 8, los: 86 },
    { situation: 'thirdLong', down: 3, togo: 6, los: 61 },
    { situation: 'twomin', down: 2, togo: 7, los: 48 },
    { situation: 'fourth', down: 4, togo: 3, los: 72 },
  ];

  function clutchDd(i, sit, rng) {
    if (sit) return { down: sit.down, togo: sit.togo, los: sit.los, situation: sit.id };
    const row = CLUTCH_SCRIPT[i % CLUTCH_SCRIPT.length];
    const jitter = Math.floor((rng() - 0.5) * 4);
    return { down: row.down, togo: Math.max(1, row.togo + jitter), los: clampLos(row.los + jitter), situation: row.situation };
  }
  function clampLos(v) { return Math.max(8, Math.min(92, v)); }

  function buildSeries(opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const mode = opts.mode || 'random';
    const plays = [];
    const pool = (opts.playPool && opts.playPool.length) ? opts.playPool : passPlays();
    const covs = (opts.coverages && opts.coverages.length) ? opts.coverages : covKeys();
    const sit = opts.situation ? situationOf(opts.situation) : null;
    const focus = (Analytics && Analytics.focusAreas()) || [];
    const custom = opts.customPlays || [];

    for (let i = 0; i < SERIES_LEN; i++) {
      let play;
      if (mode === 'custom' && custom.length) play = custom[i % custom.length];
      else if (mode === 'adaptive' && focus.length) {
        play = weightPick(pool, (p) => {
          const hit = focus.find((f) => (f.kind === 'concept' && (p.name === f.id || p.id === f.id)) || (f.kind === 'coverage' && (p.coverage === f.id || ((D.COVERAGES[p.coverage] || {}).name === f.id))));
          return hit ? 3.2 : 1;
        }, rng);
      } else play = pool[Math.floor(rng() * pool.length)] || pool[0];

      let coverage = play.coverage, pressure = play.pressure || 'NONE';
      if (mode === 'random' || mode === 'adaptive' || mode === 'situational' || mode === 'daily' || opts.daily) {
        coverage = covs[Math.floor(rng() * covs.length)];
        if (mode === 'adaptive' && focus.length) {
          const weak = focus.find((f) => f.kind === 'coverage');
          if (weak && D.COVERAGES[weak.id]) coverage = weak.id;
          else if (weak) {
            const found = covs.find((k) => (D.COVERAGES[k].name === weak.id) || D.COVERAGES[k].variant === weak.id);
            if (found) coverage = found;
          }
        }
      }
      if ((sit && sit.pressure) || (opts.blitzes && opts.blitzes.length)) {
        const poolB = (opts.blitzes && opts.blitzes.length) ? opts.blitzes : ['FIVE', 'SIX', 'MUG', 'FIRE'];
        pressure = poolB[Math.floor(rng() * poolB.length)];
      }
      const card = applyLook(play, coverage, pressure);
      const dd = clutchDd(i, sit, rng);
      card.situation = sit ? sit.id : dd.situation;
      card.dd = { down: dd.down, togo: dd.togo, los: dd.los };
      plays.push(card);
    }
    return { mode, situation: sit && sit.id, plays, len: SERIES_LEN, graded: true, practice: false, daily: !!opts.daily, date: opts.date || null };
  }

  function lockCard(play, opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const covs = (opts.coverages && opts.coverages.length) ? opts.coverages : covKeys();
    const coverage = covs[Math.floor(rng() * covs.length)] || (play && play.coverage);
    let pressure = (play && play.pressure) || 'NONE';
    if (opts.blitzes && opts.blitzes.length && rng() < 0.55) pressure = opts.blitzes[Math.floor(rng() * opts.blitzes.length)];
    return applyLook(play, coverage, pressure);
  }

  function gamePlanCard(plan, opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const ids = (plan && plan.plays) || [];
    const pool = passPlays().filter((p) => ids.includes(p.id) || ids.includes(p.name));
    const src = pool.length ? pool : passPlays();
    const play = src[Math.floor(rng() * src.length)];
    return lockCard(play, { rng, coverages: plan && plan.coverages, blitzes: plan && plan.blitzes });
  }

  function practiceCard(opts) {
    opts = opts || {};
    const pool = passPlays();
    const concept = opts.concept;
    const covs = (opts.coverages && opts.coverages.length) ? opts.coverages : covKeys();
    const plays = concept ? pool.filter((p) => p.name === concept || p.id === concept) : pool;
    const src = (plays.length ? plays : pool);
    const play = src[Math.floor((opts.rng || Math.random)() * src.length)];
    const coverage = covs[Math.floor((opts.rng || Math.random)() * covs.length)];
    return applyLook(play, coverage, opts.pressure || play.pressure);
  }

  function hudLabel(series, index) {
    if (!series || series.practice) return 'PRACTICE';
    const n = Math.min(SERIES_LEN, (index || 0) + 1);
    return `PLAY ${n}/${SERIES_LEN}`;
  }

  const api = { SERIES_LEN, MODES, SITUATIONS, buildSeries, practiceCard, lockCard, gamePlanCard, hudLabel, passPlays, situationOf, CLUTCH_SCRIPT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBSession = api;
})(typeof window !== 'undefined' ? window : globalThis);
