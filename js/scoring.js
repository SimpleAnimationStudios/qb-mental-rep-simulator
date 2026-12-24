/**
 * scoring.js — v18 Pocket IQ mental-rep scoring (0–100).
 * 60% read & live-openness · 25% decision speed · 15% ball security / situational.
 * Live wide-open credit from openness.js is preserved: a genuinely open throw is
 * always rewarded, even when it is not the textbook primary.
 */
(function (root) {
  const Open = root.QBOpen || (typeof require !== 'undefined' ? require('./openness.js') : null);
  const Timers = root.QBTimers || (typeof require !== 'undefined' ? require('./timers.js') : null);
  const Rating = root.QBRating || (typeof require !== 'undefined' ? require('./rating.js') : null);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const OUTCOMES = ['Touchdown', 'Completion', 'Checkdown', 'Incomplete', 'Interception', 'Sack'];
  const RANKS = [
    { id: 'hof', label: 'Hall of Fame', min: 90 },
    { id: 'pb', label: 'Pro Bowler', min: 80 },
    { id: 'aa', label: 'All-American', min: 70 },
    { id: 'ac', label: 'All-Conference', min: 55 },
    { id: 'st', label: 'Starter', min: 40 },
    { id: 'rk', label: 'Rookie', min: 0 },
  ];
  const TIER_MULT = { youth: 0.82, hs: 0.90, rookie: 0.90, college: 1.00, starter: 1.00, pro: 1.12 };
  const SIT_WEIGHT = { normal: 1, thirdLong: 1.15, redzone: 1.15, twomin: 1.25, blitz: 1.15, fourth: 1.25 };
  const IDEAL_SCALE = { youth: 1.35, hs: 1.15, rookie: 1.15, college: 1.00, starter: 1.00, pro: 0.85 };

  function rankOf(rating) {
    const r = clamp(+rating || 0, 0, 100);
    return RANKS.find((x) => r >= x.min) || RANKS[RANKS.length - 1];
  }

  function isTouchdown(sim, los) {
    const res = sim && sim.result;
    if (!res || res.type !== 'complete') return false;
    const yards = res.yards || 0;
    const line = los != null ? los : 35;
    if (line + yards >= 100) return true;
    if (line >= 80 && yards >= 12) return true;
    const rec = sim.throwInfo && sim.offense.find((p) => p.id === sim.throwInfo.id);
    if (rec && rec.y >= 18 && yards >= 16 && (sim.throwInfo.open && sim.throwInfo.open.sep >= 2.4)) return true;
    return false;
  }

  function biggerOpenAvailable(sim, thrownId) {
    if (!Open) return false;
    const list = Open.openList(sim);
    const rec = sim.offense.find((p) => p.id === thrownId);
    const thrownDepth = rec ? rec.y : 0;
    return list.some((s) => s.id !== thrownId && s.sep >= 2.4 && s.lane >= 1.05 && (sim.offense.find((p) => p.id === s.id) || {}).y > thrownDepth + 4);
  }

  function classify(sim, live, opts) {
    opts = opts || {};
    const res = (sim && sim.result) || {};
    const ti = sim && sim.throwInfo;
    const prog = (sim.play && sim.play.progression) || [];
    const checkId = prog[prog.length - 1];
    if (res.type === 'sack' || !ti) return { outcome: 'Sack', key: 'sack', positive: false };
    if (res.type === 'interception') return { outcome: 'Interception', key: 'int', positive: false };
    if (res.type !== 'complete') return { outcome: 'Incomplete', key: 'incomplete', positive: false };
    if (isTouchdown(sim, opts.los)) return { outcome: 'Touchdown', key: 'td', positive: true };
    const isCd = ti.id === checkId || (sim.offense.find((p) => p.id === ti.id) || {}).read === prog.length - 1;
    if (isCd && (biggerOpenAvailable(sim, ti.id) || (opts.forceCheckdown))) return { outcome: 'Checkdown', key: 'checkdown', positive: true };
    return { outcome: 'Completion', key: 'completion', positive: true };
  }

  function outcomePoints(key) {
    return { td: 100, completion: 78, checkdown: 52, incomplete: 22, int: 4, sack: 0 }[key] || 0;
  }

  function idealWindow(play, tier) {
    const base = (play && (play.idealWindowMs != null ? play.idealWindowMs / 1000 : (play.decisionWindow || play.idealTime))) || 1.6;
    const scale = IDEAL_SCALE[tier] || IDEAL_SCALE.college;
    return +(base * scale).toFixed(3);
  }

  function clutchMul(ctx) {
    const dd = ctx.dd || {};
    const sit = ctx.situation || 'normal';
    if (dd.down === 4 || sit === 'twomin' || sit === 'fourth') return 1.25;
    if (dd.down === 3 || sit === 'thirdLong' || sit === 'redzone' || sit === 'blitz') return 1.15;
    return 1.0;
  }

  function readScore(live, cls) {
    if (cls.key === 'int') return 6;
    if (cls.key === 'sack') return 10;
    if (live && live.wide && cls.positive) return 100; // never punish a genuinely wide-open throw
    if (cls.key === 'td' && live && live.readOk) return 98;
    if (cls.key === 'completion' && live && live.readOk) return live.grade === 'textbook' ? 94 : 90;
    if (cls.key === 'checkdown' && live && live.readOk) return 78;
    if (cls.key === 'checkdown') return 70;
    if (live && (live.grade === 'tight' || live.tight)) return 46;
    if (cls.key === 'incomplete') return live && live.readOk ? 38 : 22;
    if (live && live.readOk) return 72;
    return 18;
  }

  function speedScore(time, window) {
    if (Timers) return Timers.pctOfIdeal(time, window);
    if (!window) return 50;
    return clamp(100 * (1 - Math.abs((time || 0) - window) / Math.max(0.6, window)), 0, 100);
  }

  function securityScore(cls, onTime, streak) {
    let s = 62;
    if (cls.key === 'int') s = 0;
    else if (cls.key === 'sack') s = 8;
    else if (cls.key === 'incomplete') s = 36;
    else if (cls.key === 'checkdown') s = 82;
    else if (cls.positive) s = 90;
    if (onTime && cls.positive) s = Math.min(100, s + 8);
    if (streak >= 1 && cls.positive) s = Math.min(100, s + Math.min(8, streak * 2));
    return s;
  }

  function gradePlay(ctx) {
    const sim = ctx.sim, live = ctx.live || (Open ? Open.gradeThrow(sim, { correct: ctx.textbook }) : { readOk: false });
    const cls = classify(sim, live, ctx);
    const tier = ctx.tier || ctx.diff || 'college';
    const window = ctx.decisionWindow != null ? ctx.decisionWindow : idealWindow(sim.play, tier);
    const time = sim.throwInfo ? sim.throwInfo.time : sim.t;
    const slack = ctx.timingSlack != null ? ctx.timingSlack : 0.35;
    const onTime = Timers ? Timers.onTime(time, window, slack) : Math.abs(time - window) <= slack;
    const readOk = !!(live && live.readOk) || !!(live && live.wide && cls.positive);
    const sit = ctx.situation || 'normal';
    const readPts = readScore(live || {}, cls);
    const speedPts = speedScore(time, window);
    const streak = ctx.streak || 0;
    const secPts = securityScore(cls, onTime, streak);
    let raw = 0.60 * readPts + 0.25 * speedPts + 0.15 * secPts;
    if (cls.key === 'checkdown') raw = Math.max(raw, 52);
    if (live && live.wide && cls.positive) raw = Math.max(raw, 78);
    const streakBonus = readOk && cls.positive ? Math.min(6, streak * 1.5) : 0;
    const onTimeBonus = onTime && cls.positive ? 4 : 0;
    const clutch = ctx.graded === false ? 1 : clutchMul(ctx);
    const points = Math.round(clamp((raw + streakBonus * 0.15 + onTimeBonus * 0.15) * clutch, 0, 100));
    const idealPct = Timers ? Timers.pctOfIdeal(time, window) : speedPts;
    const ratioPct = window ? Math.round(100 * time / window) : 0;
    return {
      outcome: cls.outcome, key: cls.key, positive: cls.positive, readOk,
      time, window, idealWindowMs: Math.round(window * 1000), rawMs: Math.round((time || 0) * 1000),
      onTime, streakBonus, onTimeBonus, points, clutch,
      readPts: Math.round(readPts), speedPts: Math.round(speedPts), secPts: Math.round(secPts),
      idealPct: +idealPct.toFixed(1), ratioPct,
      textbook: ctx.textbook || (live && live.textbook) || null,
      live, situation: sit, tier,
    };
  }

  function sessionScore(plays) {
    const list = plays || [];
    const total = list.reduce((s, p) => s + (p.points || 0), 0);
    const streakBonus = list.reduce((s, p) => s + (p.streakBonus || 0), 0);
    const avgMs = list.length ? list.reduce((s, p) => s + (p.rawMs != null ? p.rawMs : (p.time || 0) * 1000), 0) / list.length : 0;
    return { total, avg: list.length ? total / list.length : 0, streakBonus, n: list.length, avgMs };
  }

  /**
   * Pocket IQ Rating 0–100. Only graded 8-play series (and Daily Challenge) move it.
   * Rolling exponentially weighted average of the last 10 graded series.
   */
  function updateRating(prev, session, opts) {
    opts = opts || {};
    if (opts.practice || opts.graded === false) return { rating: prev, delta: 0, rank: rankOf(prev), skipped: true };
    const plays = session.plays || session.reps || [];
    if (plays.length < 8 && !opts.allowShort) return { rating: prev, delta: 0, rank: rankOf(prev), skipped: true };
    const scored = sessionScore(plays);
    const composite = clamp(scored.avg, 0, 100);
    let next = composite, snap = null;
    if (Rating && !opts.dry) {
      snap = Rating.record({ score: composite, tier: session.tier || session.diff || 'college', avgMs: scored.avgMs, daily: !!session.daily, n: plays.length });
      next = snap.rating;
    } else {
      next = clamp(0.62 * (prev == null ? 50 : prev) + 0.38 * composite, 0, 100);
    }
    const read = plays.length ? plays.filter((p) => p.readOk).length / plays.length : 0;
    const speed = plays.length ? plays.reduce((s, p) => s + (p.idealPct != null ? p.idealPct : (Timers ? Timers.pctOfIdeal(p.time, p.window) : 50)), 0) / plays.length / 100 : 0;
    const outcome = plays.length ? plays.reduce((s, p) => s + outcomePoints(p.key) / 100, 0) / plays.length : 0;
    return {
      rating: +(+next).toFixed(1), delta: +(next - (prev == null ? 50 : prev)).toFixed(1),
      composite: +composite.toFixed(1), rank: rankOf(next), skipped: false, read, speed, outcome, snap,
    };
  }

  const api = { OUTCOMES, RANKS, TIER_MULT, SIT_WEIGHT, IDEAL_SCALE, rankOf, classify, gradePlay, sessionScore, updateRating, isTouchdown, outcomePoints, idealWindow, clutchMul, readScore };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBScore = api;
})(typeof window !== 'undefined' ? window : globalThis);
