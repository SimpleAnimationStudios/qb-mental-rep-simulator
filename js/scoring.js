/**
 * scoring.js — v16 Pocket IQ Rating, graded outcomes, streak / on-time bonuses.
 * Live wide-open credit from openness.js is preserved: a genuinely open throw is a
 * correct read even when it is not the textbook primary.
 */
(function (root) {
  const Open = root.QBOpen || (typeof require !== 'undefined' ? require('./openness.js') : null);
  const Timers = root.QBTimers || (typeof require !== 'undefined' ? require('./timers.js') : null);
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
  const SIT_WEIGHT = { normal: 1, thirdLong: 1.12, redzone: 1.15, twomin: 1.18, blitz: 1.14 };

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
    const thrown = list.find((s) => s.id === thrownId);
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

  function gradePlay(ctx) {
    const sim = ctx.sim, live = ctx.live || (Open ? Open.gradeThrow(sim, { correct: ctx.textbook }) : { readOk: false });
    const cls = classify(sim, live, ctx);
    const window = ctx.decisionWindow != null ? ctx.decisionWindow : (sim.play && (sim.play.decisionWindow || sim.play.idealTime)) || 1.6;
    const time = sim.throwInfo ? sim.throwInfo.time : sim.t;
    const slack = ctx.timingSlack != null ? ctx.timingSlack : 0.35;
    const onTime = Timers ? Timers.onTime(time, window, slack) : Math.abs(time - window) <= slack;
    const readOk = !!live.readOk;
    const tier = ctx.tier || ctx.diff || 'college';
    const sit = ctx.situation || 'normal';
    const readPts = readOk ? 34 : (cls.positive ? 16 : 6);
    const speedPts = Timers ? Math.round(22 * Timers.pctOfIdeal(time, window) / 100) : 12;
    const outPts = Math.round(outcomePoints(cls.key) * 0.28);
    let raw = readPts + speedPts + outPts;
    if (cls.key === 'checkdown') raw = Math.max(raw, 48); // never marked an error
    const streak = ctx.streak || 0;
    const streakBonus = readOk && cls.positive ? Math.min(12, streak * 2) : 0;
    const onTimeBonus = onTime && cls.positive ? 6 : 0;
    const mult = (TIER_MULT[tier] || 1) * (SIT_WEIGHT[sit] || 1);
    const points = Math.round(clamp((raw + streakBonus + onTimeBonus) * mult, 0, 130));
    return {
      outcome: cls.outcome, key: cls.key, positive: cls.positive, readOk,
      time, window, onTime, streakBonus, onTimeBonus, points,
      textbook: ctx.textbook || live.textbook || null,
      live, situation: sit, tier,
    };
  }

  function sessionScore(plays) {
    const list = plays || [];
    const total = list.reduce((s, p) => s + (p.points || 0), 0);
    const streakBonus = list.reduce((s, p) => s + (p.streakBonus || 0), 0);
    return { total, avg: list.length ? total / list.length : 0, streakBonus, n: list.length };
  }

  /**
   * Pocket IQ Rating 0–100. Only graded 8-play games move the rating.
   * Transparent matrix: read, decision speed, tier, situation, outcome.
   */
  function updateRating(prev, session, opts) {
    opts = opts || {};
    if (opts.practice || opts.graded === false) return { rating: prev, delta: 0, rank: rankOf(prev), skipped: true };
    const plays = session.plays || session.reps || [];
    if (plays.length < 8 && !opts.allowShort) return { rating: prev, delta: 0, rank: rankOf(prev), skipped: true };
    const read = plays.length ? plays.filter((p) => p.readOk).length / plays.length : 0;
    const speed = plays.length ? plays.reduce((s, p) => s + (Timers ? Timers.pctOfIdeal(p.time, p.window) : 50), 0) / plays.length / 100 : 0;
    const outcome = plays.length ? plays.reduce((s, p) => s + outcomePoints(p.key) / 100, 0) / plays.length : 0;
    const tier = TIER_MULT[session.tier || session.diff || 'college'] || 1;
    const sit = plays.length ? plays.reduce((s, p) => s + (SIT_WEIGHT[p.situation] || 1), 0) / plays.length : 1;
    const composite = clamp(100 * (0.38 * read + 0.22 * speed + 0.40 * outcome) * (0.88 + 0.12 * tier) * (0.92 + 0.08 * sit), 0, 100);
    const next = clamp(0.62 * (prev == null ? 50 : prev) + 0.38 * composite, 0, 100);
    return { rating: +next.toFixed(1), delta: +(next - (prev == null ? 50 : prev)).toFixed(1), composite: +composite.toFixed(1), rank: rankOf(next), skipped: false, read, speed, outcome };
  }

  const api = { OUTCOMES, RANKS, TIER_MULT, SIT_WEIGHT, rankOf, classify, gradePlay, sessionScore, updateRating, isTouchdown, outcomePoints };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBScore = api;
})(typeof window !== 'undefined' ? window : globalThis);
