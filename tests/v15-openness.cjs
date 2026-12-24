// v15: live-openness read grading. A genuinely wide-open non-primary receiver is CORRECT;
// a throw into tight / lurking coverage is WRONG. Textbook primary is coaching context only.
global.QBData = require('../js/data.js');
require('../js/playbook.js');
global.QBProt = require('../js/protections.js');
global.QBRun = require('../js/runplay.js');
global.QBDefense = require('../js/defense.js');
global.QBLoco = require('../js/loco.js');
global.QBOpen = require('../js/openness.js');
global.QBReads = require('../js/reads.js');
const E = require('../js/engine.js');
const G = require('../js/grading.js');
const Open = global.QBOpen;
let fails = 0;
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); if (!c) fails++; };

function playBy(id) { return QBData.PLAYS.find((p) => p.id === id); }

function freezeCoverage(sim, far) {
  sim.defense.forEach((d) => {
    if (d.job.type === 'rush' || d.job.type === 'blitz') return;
    if (far) { d.x = 1.2; d.y = 42; d.vx = 0; d.vy = 0; }
  });
}

function runThrow(play, target, setup) {
  const sim = E.createSim(play, () => 0.5, { seed: 7, disguise: 0, pocketMul: 1.4 });
  E.snap(sim);
  while (sim.t < 1.35 && sim.phase === 'live') E.step(sim, 1 / 60);
  if (setup) setup(sim);
  if (sim.phase !== 'live') return { sim, g: null };
  E.throwTo(sim, target, { type: 'touch' });
  while (sim.phase === 'flight') E.step(sim, 1 / 60);
  const g = G.gradeRep({ sim, answers: {}, cfg: { timingSlack: 0.4 }, detailed: false, quickPressure: true, justRead: true });
  return { sim, g };
}

const play = playBy('smash_c2') || playBy('stick_c3b') || QBData.PLAYS.find((p) => p.type !== 'run');
ok('play exists', !!play, play && play.id);

const book = G.correctRead(E.createSim(play, () => 0.5, { seed: 7 }));
const others = (play.progression || []).filter((id) => id !== book.correct);
const alt = others[0] || (play.progression || [])[0];
ok('have a non-primary target', !!alt && alt !== book.correct, `primary=${book.correct} alt=${alt}`);

// Wide-open non-primary: park coverage  far away, throw the alternate, must grade CORRECT if it completes.
{
  const { sim, g } = runThrow(play, alt, (s) => freezeCoverage(s, true));
  ok('wide-open throw resolved', !!(sim && sim.result), sim && sim.result && sim.result.type);
  if (sim && sim.result && sim.result.type === 'complete') {
    ok('wide-open non-primary is CORRECT', g.readOk === true, `readOk=${g.readOk} thrown=${alt} book=${book.correct} sep=${sim.result.sepAtCatch}`);
    ok('coaching still names textbook primary', /textbook/i.test(g.coach) || (g.lines || []).some(([, t]) => /textbook/i.test(t)), g.coach.slice(0, 180));
  } else {
    // If the freeze still missed the catch, force the live snapshot path with a synthetic complete.
    const rec = sim.offense.find((p) => p.id === alt);
    sim.result = { type: 'complete', yards: 8, sepAtCatch: 4.4, text: 'COMPLETE', openCatch: { sep: 4.4, lane: 6, id: alt } };
    sim.throwInfo = sim.throwInfo || { id: alt, time: 1.4, late: 0, sepAtThrow: 4.2, open: { sep: 4.2, lane: 6, closing: 0, eyesOnQb: true } };
    const live = Open.gradeThrow(sim, book);
    ok('wide-open synthetic is CORRECT', live.readOk === true, JSON.stringify(live));
    void rec;
  }
}

// Tight / lurking: glue a coverage defender to the target and sit another in the lane.
{
  const { sim, g } = runThrow(play, book.correct || alt, (s) => {
    const rec = s.offense.find((p) => p.id === (book.correct || alt));
    const cov = s.defense.filter((d) => d.job.type !== 'rush' && d.job.type !== 'blitz');
    if (cov[0] && rec) { cov[0].x = rec.x + 0.35; cov[0].y = rec.y + 0.25; cov[0].vx = 0; cov[0].vy = 0; }
    if (cov[1] && rec) { cov[1].x = (s.qb.x + rec.x) / 2; cov[1].y = (s.qb.y + rec.y) / 2; cov[1].vx = 0; cov[1].vy = 0; }
  });
  ok('tight throw resolved', !!(sim && sim.result), sim && sim.result && sim.result.type);
  const liveTight = Open.gradeThrow({
    throwInfo: { id: 'X', time: 1.4, sepAtThrow: 0.8, open: { sep: 0.8, lane: 0.6, closing: 3.4, eyesOnQb: true } },
    result: { type: 'incomplete', sepAtCatch: 0.7, openCatch: { sep: 0.7, lane: 0.6, id: 'X' } },
    offense: [{ id: 'X', x: 10, y: 8, route: { pts: [] } }, { id: 'H', x: 18, y: 12, route: { pts: [] } }],
    defense: [{ id: 'CB1', label: 'C', x: 10.3, y: 8.2, job: { type: 'zone', x: 10, y: 8, r: 5 }, vx: 1, vy: 0 }],
    qb: { x: 26.65, y: -5 },
  }, { correct: 'H' });
  ok('tight / lurking throw is WRONG', liveTight.readOk === false, JSON.stringify(liveTight));
  if (g && sim.result && (sim.result.sepAtCatch < 1.45 || sim.result.type !== 'complete')) {
    ok('live tight sim is WRONG', g.readOk === false, `readOk=${g.readOk} sep=${sim.result.sepAtCatch}`);
  }
}

// Sack is never a correct read.
{
  const sim = E.createSim(play, () => 0.5, { seed: 3, pocketMul: 0.4 });
  E.snap(sim);
  while (sim.phase === 'live') E.step(sim, 1 / 30);
  const g = G.gradeRep({ sim, answers: {}, cfg: { timingSlack: 0.4 }, justRead: true });
  ok('sack is not a correct read', g.readOk === false && sim.result.type === 'sack', sim.result && sim.result.type);
}

console.log(fails ? `FAILURES: ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);
