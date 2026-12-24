/**
 * analytics.js — local progress, focus areas, multi-profile roster, coach export.
 * Everything stays in localStorage. JSON / CSV export for a coach or parent.
 */
(function (root) {
  const KEY = 'pocketiq.v16.analytics';
  const PROFILE_KEY = 'pocketiq.v16.profiles';
  const ls = () => (typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem: () => {} });

  function blank() {
    return { reps: [], sessions: [], byCoverage: {}, byConcept: {}, byPair: {}, outcomes: { Touchdown: 0, Completion: 0, Checkdown: 0, Incomplete: 0, Interception: 0, Sack: 0 } };
  }
  function load() {
    try { const p = JSON.parse(ls().getItem(KEY)); return p && p.reps ? Object.assign(blank(), p) : blank(); } catch (e) { return blank(); }
  }
  function save(a) { ls().setItem(KEY, JSON.stringify(a)); }

  function bump(map, key, rec) {
    const row = map[key] || { n: 0, correct: 0, time: 0, td: 0, int: 0 };
    row.n++; if (rec.readOk) row.correct++; row.time += rec.time || 0;
    if (rec.outcome === 'Touchdown') row.td++; if (rec.outcome === 'Interception') row.int++;
    map[key] = row;
  }

  function recordRep(rec, graded) {
    const a = load();
    a.reps.push(rec); if (a.reps.length > 400) a.reps.shift();
    if (rec.outcome && a.outcomes[rec.outcome] != null) a.outcomes[rec.outcome]++;
    bump(a.byCoverage, rec.coverage || rec.variant || 'unknown', rec);
    bump(a.byConcept, rec.concept || rec.play || 'unknown', rec);
    const ck = (rec.coverage || 'unknown') + '|' + (rec.concept || rec.play || 'unknown');
    a.byPair = a.byPair || {};
    bump(a.byPair, ck, rec);
    save(a);
    return a;
  }

  function recordSession(sess) {
    const a = load();
    a.sessions.push(sess); if (a.sessions.length > 80) a.sessions.shift();
    save(a);
    return a;
  }

  function avg(arr) { return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0; }

  function dashboard(src) {
    const a = src || load();
    const reps = a.reps || [];
    const thrown = reps.filter((r) => r.time != null);
    const idealPct = thrown.length ? avg(thrown.map((r) => r.idealPct != null ? r.idealPct : 50)) : 0;
    return {
      avgDecision: thrown.length ? +avg(thrown.map((r) => r.time)).toFixed(2) : null,
      idealPct: +idealPct.toFixed(1),
      outcomes: Object.assign({ Touchdown: 0, Completion: 0, Checkdown: 0, Incomplete: 0, Interception: 0, Sack: 0 }, a.outcomes),
      byCoverage: a.byCoverage,
      byConcept: a.byConcept,
      n: reps.length,
      focus: focusAreas(a),
    };
  }

  function weakness(row) {
    if (!row || !row.n) return 0;
    const acc = row.correct / row.n;
    const pace = row.n ? row.time / row.n : 2;
    return (1 - acc) * 0.7 + Math.min(1, Math.max(0, (pace - 1.6) / 1.6)) * 0.3;
  }

  function focusAreas(src) {
    const a = src || load();
    const cov = Object.entries(a.byCoverage || {}).map(([k, row]) => ({ kind: 'coverage', id: k, score: weakness(row), n: row.n, acc: row.n ? row.correct / row.n : 0 }));
    const con = Object.entries(a.byConcept || {}).map(([k, row]) => ({ kind: 'concept', id: k, score: weakness(row), n: row.n, acc: row.n ? row.correct / row.n : 0 }));
    return cov.concat(con).filter((x) => x.n >= 1).sort((x, y) => y.score - x.score).slice(0, 3);
  }

  function heatmap(src) {
    const a = src || load();
    const pairs = a.byPair || {};
    const coverages = [...new Set(Object.keys(pairs).map((k) => k.split('|')[0]))];
    const concepts = [...new Set(Object.keys(pairs).map((k) => k.split('|')[1]))];
    const cells = [];
    coverages.forEach((c) => concepts.forEach((n) => {
      const row = pairs[c + '|' + n];
      if (!row) return;
      cells.push({ coverage: c, concept: n, n: row.n, acc: row.n ? row.correct / row.n : 0, avgMs: row.n ? Math.round(1000 * row.time / row.n) : 0 });
    }));
    return { coverages, concepts, cells };
  }

  function weakestCoverages(limit) {
    const a = load();
    const rows = Object.entries(a.byCoverage || {}).map(([id, row]) => ({ id, n: row.n, acc: row.n ? row.correct / row.n : 0, score: weakness(row) }));
    rows.sort((x, y) => y.score - x.score);
    const out = rows.slice(0, limit || 3).map((r) => r.id);
    const fallback = ['cover3', 'cover2', 'cover4', 'cover1', 'cover0'];
    fallback.forEach((k) => { if (out.length < (limit || 3) && !out.includes(k)) out.push(k); });
    return out.slice(0, limit || 3);
  }

  function profiles() {
    try { return JSON.parse(ls().getItem(PROFILE_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveProfiles(list) { ls().setItem(PROFILE_KEY, JSON.stringify(list)); }
  function upsertProfile(p) {
    const list = profiles();
    const i = list.findIndex((x) => x.id === p.id);
    if (i >= 0) list[i] = Object.assign(list[i], p); else list.push(p);
    saveProfiles(list);
    return list;
  }

  function compareProfiles() {
    return profiles().map((p) => ({
      id: p.id, name: p.name, rating: p.rating || 0, avgDecision: p.avgDecision, coverageAcc: p.coverageAcc,
      td: p.td || 0, int: p.int || 0,
    }));
  }

  function exportJSON(extra) {
    const payload = { v: 16, exportedAt: new Date().toISOString(), analytics: load(), profiles: profiles(), extra: extra || null };
    return JSON.stringify(payload, null, 2);
  }
  function exportCSV() {
    const a = load();
    const rows = [['at', 'play', 'coverage', 'outcome', 'readOk', 'time', 'points', 'tier']];
    (a.reps || []).forEach((r) => rows.push([r.at || '', r.play || '', r.coverage || '', r.outcome || '', r.readOk ? 1 : 0, r.time || '', r.points || '', r.tier || '']));
    return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  }
  function importJSON(txt) {
    const data = JSON.parse(txt);
    if (data.analytics) save(Object.assign(blank(), data.analytics));
    if (data.profiles) saveProfiles(data.profiles);
    return true;
  }

  const api = { KEY, PROFILE_KEY, load, save, recordRep, recordSession, dashboard, focusAreas, heatmap, weakestCoverages, profiles, upsertProfile, compareProfiles, exportJSON, exportCSV, importJSON, blank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBAnalytics = api;
})(typeof window !== 'undefined' ? window : globalThis);
