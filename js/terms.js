/**
 * terms.js — personal on-field terminology. Renames existing built-in plays,
 * formations, and coverages. Not a custom-play builder.
 */
(function (root) {
  const KEY = 'pocketiq3d.terms.v1';
  const D = () => root.QBData || (typeof require !== 'undefined' ? require('./data.js') : null);

  function blank() { return { plays: {}, formations: {}, coverages: {} }; }
  function load() {
    try {
      const p = JSON.parse((typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null) || 'null');
      return p && typeof p === 'object' ? Object.assign(blank(), p) : blank();
    } catch (e) { return blank(); }
  }
  function save(t) {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(t || blank()));
    return t;
  }

  function alias(kind, id, fallback) {
    const t = load();
    const map = t[kind] || {};
    const v = map[id];
    return (v && String(v).trim()) || fallback || id;
  }
  function playName(play) {
    if (!play) return '';
    const base = (play.name || play.id || '').replace(' (audible)', '');
    return alias('plays', play.id, alias('plays', base, base));
  }
  function formationName(id) {
    const data = D();
    const f = data && data.FORMATIONS && data.FORMATIONS[id];
    return alias('formations', id, (f && f.name) || id);
  }
  function coverageName(id) {
    const data = D();
    const c = data && data.COVERAGES && data.COVERAGES[id];
    return alias('coverages', id, (c && c.name) || id);
  }

  function catalog() {
    const data = D() || { PLAYS: [], FORMATIONS: {}, COVERAGES: {} };
    const plays = [];
    const seen = new Set();
    (data.PLAYS || []).forEach((p) => {
      if ((p.type || 'pass') === 'run') return;
      const key = p.name;
      if (seen.has(key)) return;
      seen.add(key);
      plays.push({ id: p.id, key, name: p.name });
    });
    return {
      plays,
      formations: Object.keys(data.FORMATIONS || {}).map((id) => ({ id, name: data.FORMATIONS[id].name })),
      coverages: Object.keys(data.COVERAGES || {}).map((id) => ({ id, name: data.COVERAGES[id].name })),
    };
  }

  function setAlias(kind, id, value) {
    const t = load();
    if (!t[kind]) t[kind] = {};
    const v = String(value || '').trim().slice(0, 32);
    if (v) t[kind][id] = v; else delete t[kind][id];
    return save(t);
  }

  function exportJSON() { return JSON.stringify({ v: 1, terms: load() }, null, 2); }
  function importJSON(txt) {
    const data = JSON.parse(txt);
    const src = data.terms || data;
    const next = blank();
    ['plays', 'formations', 'coverages'].forEach((k) => {
      if (src[k] && typeof src[k] === 'object') next[k] = src[k];
    });
    return save(next);
  }

  const api = { KEY, load, save, alias, playName, formationName, coverageName, catalog, setAlias, exportJSON, importJSON, blank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBTerms = api;
})(typeof window !== 'undefined' ? window : globalThis);
