/**
 * daily.js — date-seeded Daily 8-Play Challenge. Same looks for every QB on a
 * calendar day, with zero server cost. Personal streak and bests stay local.
 */
(function (root) {
  const Session = root.QBSession || (typeof require !== 'undefined' ? require('./session.js') : null);
  const KEY = 'pocketiq3d.daily.v1';

  function today(d) {
    const x = d || new Date();
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }

  function rngFrom(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
  }

  function load() {
    try { return Object.assign({ days: {}, streak: 0, last: null, best: {} }, JSON.parse((typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null) || '{}')); }
    catch (e) { return { days: {}, streak: 0, last: null, best: {} }; }
  }
  function save(p) { if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(p)); return p; }

  function build(dateStr, opts) {
    opts = opts || {};
    const day = dateStr || today();
    const rng = rngFrom('pocketiq-daily-' + day);
    const series = Session.buildSeries({ mode: opts.pack && opts.pack !== 'all' ? 'situational' : 'random', situation: opts.pack && opts.pack !== 'all' ? opts.pack : null, rng, daily: true, date: day });
    series.daily = true;
    series.date = day;
    series.graded = true;
    series.practice = false;
    return series;
  }

  function record(dateStr, result) {
    const p = load();
    const day = dateStr || today();
    const prev = p.days[day];
    p.days[day] = Object.assign({ at: new Date().toISOString() }, prev || {}, result || {});
    if (p.last !== day) {
      const y = new Date(day + 'T12:00:00');
      y.setDate(y.getDate() - 1);
      const ymd = today(y);
      p.streak = p.last === ymd ? (p.streak || 0) + 1 : 1;
      p.last = day;
    }
    const tier = (result && result.tier) || 'college';
    const score = result && result.score;
    if (score != null) p.best[tier] = Math.max(p.best[tier] || 0, score);
    save(p);
    return p;
  }

  function shareCard(opts) {
    opts = opts || {};
    const plays = opts.plays || [];
    const grid = plays.map((p) => {
      if (p.key === 'td' || p.key === 'completion') return '🟩';
      if (p.key === 'checkdown') return '🟨';
      if (p.key === 'incomplete') return '⬜';
      return '🟥';
    }).join('');
    const score = opts.score != null ? Math.round(opts.score) : '—';
    const ms = opts.avgMs != null ? Math.round(opts.avgMs) : '—';
    return `Pocket IQ Daily ${opts.date || today()}\n${grid}\nPocket IQ ${score} · avg ${ms} ms\nMental-rep reads · timing · ball security`;
  }

  function status(dateStr) {
    const p = load();
    const day = dateStr || today();
    return { date: day, done: !!p.days[day], streak: p.streak || 0, best: p.best || {}, today: p.days[day] || null };
  }

  const api = { KEY, today, rngFrom, build, record, shareCard, status, load, save };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBDaily = api;
})(typeof window !== 'undefined' ? window : globalThis);
