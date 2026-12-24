/**
 * playbook-builder.js — v16 custom play authoring on top of the existing designer.
 * Duplicate from a template, rename in team terminology, edit routes / speed /
 * decision window / sack clock / progression, preview, save, export, import.
 */
(function (root) {
  const KEY = 'pocketiq3d.customPlays.v1';
  const D = root.QBData;
  const ELIG = ['X', 'H', 'Y', 'Z', 'RB'];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } };
  const save = (a) => localStorage.setItem(KEY, JSON.stringify(a));

  function templates() {
    return (D.PLAYS || []).filter((p) => p.type !== 'run').slice(0, 18).map((p) => ({ id: p.id, name: p.name, formation: p.formation, routes: p.routes, progression: p.progression, idealTime: p.idealTime, sackTime: p.sackTime, coverage: p.coverage }));
  }

  function fromTemplate(id, name) {
    const p = (D.PLAYS || []).find((x) => x.id === id) || templates()[0];
    const order = {};
    ELIG.forEach((e) => { order[e] = 0; });
    (p.progression || []).forEach((e, i) => { order[e] = i + 1; });
    return {
      id: 'c_' + Date.now().toString(36),
      name: name || (p.name + ' (team)'),
      type: 'pass', formation: p.formation, coverage: p.coverage || 'random', pressure: 'NONE', protection: 'BOB',
      routes: Object.assign({ X: 'go', H: 'hitch', Y: 'stick', Z: 'curl', RB: 'check' }, p.routes || {}),
      order, correct: (p.progression || [])[0] || 'H',
      idealTime: p.idealTime || 1.6, decisionWindow: p.decisionWindow || p.idealTime || 1.6,
      sackTime: p.sackTime || 3.6, speed: 1, custom: true, template: p.id,
    };
  }

  function duplicate(play) {
    const c = JSON.parse(JSON.stringify(play));
    c.id = 'c_' + Date.now().toString(36);
    c.name = (play.name || 'Play') + ' copy';
    return c;
  }

  function toEnginePlay(c) {
    if (root.QBCustom && root.QBCustom.toPlay) {
      const play = root.QBCustom.toPlay(c);
      play.decisionWindow = c.decisionWindow || c.idealTime;
      play.sackTime = c.sackTime;
      play.speed = c.speed || 1;
      play.catchTime = (c.decisionWindow || c.idealTime || 1.6) + 0.55;
      return play;
    }
    return c;
  }

  function exportJSON() { return JSON.stringify(load(), null, 2); }
  function importJSON(txt) {
    const arr = [].concat(JSON.parse(txt));
    const lib = load();
    arr.forEach((p) => { if (!p || !p.name) return; p.custom = true; if (!p.id) p.id = 'c_' + Math.random().toString(36).slice(2, 8); const i = lib.findIndex((q) => q.id === p.id); if (i >= 0) lib[i] = p; else lib.push(p); });
    save(lib);
    return lib.length;
  }

  function previewSim(c) {
    const play = toEnginePlay(c);
    if (!root.QBEngine) return null;
    return root.QBEngine.createSim(play, () => 0.5, { seed: 4, disguise: 0, _probe: true });
  }

  const api = { KEY, templates, fromTemplate, duplicate, toEnginePlay, exportJSON, importJSON, previewSim, load, save };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBBuilder = api;
})(typeof window !== 'undefined' ? window : globalThis);
