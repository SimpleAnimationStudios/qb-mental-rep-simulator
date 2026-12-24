/**
 * timers.js — v16 play-specific clocks. Every pass/coverage variant has its own
 * decision window, catch timing, and sack/pressure timer. Difficulty tiers scale
 * defender close speed, route tempo, and the pocket clock.
 */
(function (root) {
  const D = root.QBData || (typeof require !== 'undefined' ? require('./data.js') : null);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const TIERS = {
    youth:   { id: 'youth',   label: 'Youth',        diff: 'youth',   speed: 0.82, tempo: 0.88, window: 1.35, sack: 1.35, react: 0.50, disc: 0.55, disguise: 0,    intMul: 0.45, timingSlack: 0.75, pocketMul: 1.45 },
    hs:      { id: 'hs',      label: 'High School',  diff: 'rookie',  speed: 0.90, tempo: 0.94, window: 1.15, sack: 1.15, react: 0.40, disc: 0.70, disguise: 0,    intMul: 0.60, timingSlack: 0.60, pocketMul: 1.30 },
    college: { id: 'college', label: 'College',      diff: 'starter', speed: 1.00, tempo: 1.00, window: 1.00, sack: 1.00, react: 0.30, disc: 0.82, disguise: 0.40, intMul: 1.00, timingSlack: 0.40, pocketMul: 1.00 },
    pro:     { id: 'pro',     label: 'Pro',          diff: 'pro',     speed: 1.12, tempo: 1.08, window: 0.85, sack: 0.85, react: 0.20, disc: 0.95, disguise: 0.85, intMul: 1.40, timingSlack: 0.25, pocketMul: 0.85 },
  };
  const DIFF_TO_TIER = { youth: 'youth', rookie: 'hs', starter: 'college', pro: 'pro' };

  function tierOf(diffOrTier) {
    if (TIERS[diffOrTier]) return TIERS[diffOrTier];
    return TIERS[DIFF_TO_TIER[diffOrTier] || 'college'];
  }

  const CONCEPT_BASE = {
    screen: { decisionWindow: 0.70, catchTime: 1.05, sackTime: 3.40 },
    hot:    { decisionWindow: 1.10, catchTime: 1.55, sackTime: 2.35 },
    quick:  { decisionWindow: 1.40, catchTime: 1.90, sackTime: 3.50 },
    rhythm: { decisionWindow: 1.80, catchTime: 2.45, sackTime: 3.70 },
    shot:   { decisionWindow: 2.40, catchTime: 3.20, sackTime: 3.90 },
  };

  function conceptKind(play) {
    const n = ((play && play.name) || '') + ' ' + ((play && play.id) || '');
    if (play && play.screen) return 'screen';
    if (/hot|slant|blitz|zero/i.test(n) || (play && (play.pressure === 'ZERO' || play.pressure === 'FIRE'))) return 'hot';
    if (/stick|smash|curl|hitch|quick/i.test(n)) return 'quick';
    if (/vert|post|shot|dagger|flood|sail/i.test(n)) return 'shot';
    return 'rhythm';
  }

  function coverageSackMul(cov, pressure) {
    const v = (cov && (cov.variant || cov.shell)) || '';
    const p = pressure || 'NONE';
    if (p === 'ZERO' || v === 'C0_ZERO') return 0.62;
    if (p === 'FIRE' || p === 'MUG') return 0.74;
    if (p && p !== 'NONE' && p !== 'none') return 0.82;
    return 1;
  }

  function defaultsFor(play, cov) {
    const kind = conceptKind(play);
    const base = CONCEPT_BASE[kind];
    const ideal = play && play.idealTime != null ? play.idealTime : base.decisionWindow;
    return {
      decisionWindow: play && play.decisionWindow != null ? play.decisionWindow : ideal,
      catchTime: play && play.catchTime != null ? play.catchTime : +(ideal + 0.55).toFixed(2),
      sackTime: play && play.sackTime != null ? play.sackTime : +(base.sackTime * coverageSackMul(cov, play && play.pressure)).toFixed(2),
      kind,
    };
  }

  function applyToPlay(play, cov, tier) {
    const t = tierOf(tier);
    const d = defaultsFor(play, cov);
    return {
      decisionWindow: +(d.decisionWindow * t.window).toFixed(2),
      catchTime: +(d.catchTime * t.tempo).toFixed(2),
      sackTime: +(d.sackTime * t.sack).toFixed(2),
      kind: d.kind,
      tier: t.id,
      speed: t.speed,
      tempo: t.tempo,
    };
  }

  function stampPlays(plays) {
    (plays || (D && D.PLAYS) || []).forEach((p) => {
      if (p.type === 'run') return;
      const cov = D && D.COVERAGES[p.coverage];
      const d = defaultsFor(p, cov);
      if (p.decisionWindow == null) p.decisionWindow = d.decisionWindow;
      if (p.idealWindowMs == null) p.idealWindowMs = Math.round((p.idealTime != null ? p.idealTime : d.decisionWindow) * 1000);
      if (p.catchTime == null) p.catchTime = d.catchTime;
      if (p.sackTime == null) p.sackTime = d.sackTime;
      if (p.motion == null) p.motion = /stick|mesh|smash|flood|trips|dagger/i.test((p.name || '') + (p.id || ''));
    });
  }

  function onTime(decisionTime, window, slack) {
    if (decisionTime == null || window == null) return false;
    return Math.abs(decisionTime - window) <= (slack != null ? slack : 0.28);
  }

  function pctOfIdeal(decisionTime, window) {
    if (!window) return 0;
    return clamp(100 * (1 - Math.abs((decisionTime || 0) - window) / Math.max(0.6, window)), 0, 100);
  }

  function ratioOfIdeal(decisionTime, window) {
    if (!window) return 0;
    return +(100 * (decisionTime || 0) / window).toFixed(1);
  }

  const api = { TIERS, DIFF_TO_TIER, tierOf, defaultsFor, applyToPlay, stampPlays, onTime, pctOfIdeal, ratioOfIdeal, coverageSackMul, conceptKind };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBTimers = api;
})(typeof window !== 'undefined' ? window : globalThis);
