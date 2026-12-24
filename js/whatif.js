/**
 * whatif.js — alternate-read inspector. After a rep, re-simulate throwing to any
 * unselected receiver at the same release time and report the projected outcome.
 */
(function (root) {
  const E = () => root.QBEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const Open = root.QBOpen || (typeof require !== 'undefined' ? require('./openness.js') : null);
  const Score = root.QBScore || (typeof require !== 'undefined' ? require('./scoring.js') : null);

  function cloneOpts(sim) {
    return Object.assign({}, sim.opts || {}, { seed: (sim.opts && sim.opts.seed) || 7, disguise: 0 });
  }

  function project(sim, targetId, opts) {
    const Eng = E();
    if (!Eng || !sim) return null;
    const tThrow = sim.throwInfo ? sim.throwInfo.time : Math.min(sim.t, 1.6);
    const play = sim.play;
    const probe = Eng.createSim(play, () => 0.5, cloneOpts(sim));
    if (sim.motion && sim.motion.done && root.QBMotion) {
      // Motion already changed alignments; keep the live coverage picture by copying start spots.
    }
    Eng.snap(probe);
    while (probe.t < tThrow - 1e-6 && probe.phase === 'live') Eng.step(probe, 1 / 60);
    const rec = probe.offense.find((p) => p.id === targetId);
    const snap = rec && Open ? Open.snapshot(probe, rec) : null;
    if (probe.phase !== 'live') {
      return { id: targetId, outcome: 'Sack', sep: 0, lane: 0, closing: 0, why: 'Pocket already collapsed at that release.' };
    }
    if (!rec) return { id: targetId, outcome: 'Incomplete', why: 'Receiver not on the field.' };
    Eng.throwTo(probe, targetId, { type: (sim.throwInfo && sim.throwInfo.passType) || 'touch' });
    while (probe.phase === 'flight') Eng.step(probe, 1 / 60);
    const live = Open ? Open.gradeThrow(probe, { correct: play.correct }) : { readOk: false };
    const cls = Score ? Score.classify(probe, live, opts || {}) : { outcome: probe.result && probe.result.type };
    return {
      id: targetId,
      outcome: cls.outcome,
      key: cls.key,
      sep: snap ? snap.sep : (probe.result && probe.result.sepAtCatch) || 0,
      lane: snap ? snap.lane : 9,
      closing: snap ? snap.closing : 0,
      result: probe.result && probe.result.type,
      yards: probe.result && probe.result.yards,
      readOk: !!live.readOk,
      why: live.why || '',
    };
  }

  function inspectAll(sim, opts) {
    const thrown = sim.throwInfo && sim.throwInfo.id;
    return (sim.offense || [])
      .filter((p) => p.route && !p.route.block && p.id !== thrown)
      .map((p) => project(sim, p.id, opts));
  }

  const api = { project, inspectAll };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBWhatIf = api;
})(typeof window !== 'undefined' ? window : globalThis);
