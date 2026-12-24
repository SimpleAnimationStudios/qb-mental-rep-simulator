/**
 * rating.js — persistent Pocket IQ Rating (0–100).
 * Exponentially weighted rolling average of the last 10 graded 8-play series,
 * plus per-tier ratings and a 30-day rating / reaction-time delta.
 */
(function (root) {
  const KEY = 'pocketiq3d.rating.v18';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function blank() {
    return { history: [], byTier: { youth: [], hs: [], college: [], pro: [] }, rating: 50, updatedAt: null };
  }
  function load() {
    try {
      const p = JSON.parse((typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null) || 'null');
      return p && p.history ? Object.assign(blank(), p) : blank();
    } catch (e) { return blank(); }
  }
  function save(p) { if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(p)); return p; }

  function ewma(list) {
    const last = (list || []).slice(-10);
    if (!last.length) return 50;
    let num = 0, den = 0, w = 1;
    for (let i = last.length - 1; i >= 0; i--) {
      num += w * (+last[i].score || 0);
      den += w;
      w *= 0.82;
    }
    return clamp(num / den, 0, 100);
  }

  function record(session) {
    const p = load();
    const row = {
      at: session.at || new Date().toISOString(),
      score: clamp(+session.score || 0, 0, 100),
      tier: session.tier || 'college',
      avgMs: session.avgMs != null ? session.avgMs : null,
      daily: !!session.daily,
      n: session.n || 8,
    };
    p.history.push(row);
    if (p.history.length > 80) p.history.shift();
    const tier = row.tier;
    if (!p.byTier[tier]) p.byTier[tier] = [];
    p.byTier[tier].push(row);
    if (p.byTier[tier].length > 40) p.byTier[tier].shift();
    p.rating = +ewma(p.history).toFixed(1);
    p.updatedAt = row.at;
    save(p);
    return snapshot(p);
  }

  function daysAgo(n) {
    const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString();
  }

  function snapshot(src) {
    const p = src || load();
    const rating = +ewma(p.history).toFixed(1);
    const cutoff = daysAgo(30);
    const recent = p.history.filter((h) => h.at >= cutoff);
    const older = p.history.filter((h) => h.at < cutoff);
    const rating30 = recent.length ? ewma(recent) : rating;
    const prev30 = older.length ? ewma(older) : rating;
    const msNow = avg(recent.map((h) => h.avgMs).filter((v) => v != null));
    const msPrev = avg(older.map((h) => h.avgMs).filter((v) => v != null));
    const byTier = {};
    Object.keys(p.byTier || {}).forEach((t) => { byTier[t] = +ewma(p.byTier[t]).toFixed(1); });
    return {
      rating,
      byTier,
      history: p.history.slice(),
      delta30: +(rating30 - prev30).toFixed(1),
      ms30: msNow,
      msDelta30: msNow != null && msPrev != null ? +(msNow - msPrev).toFixed(0) : null,
      n: p.history.length,
    };
  }

  function avg(a) { return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; }

  const api = { KEY, load, save, record, snapshot, ewma, blank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBRating = api;
})(typeof window !== 'undefined' ? window : globalThis);
