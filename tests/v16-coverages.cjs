// v16 coverage library, blitz sack clocks, motion man-travel vs zone-bump.
global.QBData = require('../js/data.js');
require('../js/playbook.js');
global.QBProt = require('../js/protections.js');
global.QBRun = require('../js/runplay.js');
global.QBDefense = require('../js/defense.js');
global.QBLoco = require('../js/loco.js');
global.QBOpen = require('../js/openness.js');
global.QBTimers = require('../js/timers.js');
global.QBCoverages = require('../js/coverages.js');
global.QBMotion = require('../js/motion.js');
const E = require('../js/engine.js');
let fails = 0;
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); if (!c) fails++; };
const D = global.QBData;

['cover1robber', 'tampa2', 'cover3weakbuzz', 'cover4', 'cover4press', 'cover5', 'cover6', 'cover8', 'cover8press'].forEach((k) => {
  ok('coverage ' + k, !!D.COVERAGES[k], D.COVERAGES[k] && D.COVERAGES[k].name);
});
ok('Cover 1 Robber variant', D.COVERAGES.cover1robber.variant === 'C1_ROB');
ok('Tampa 2 Mike is deep', D.COVERAGES.tampa2.defenders.some((d) => d.id === 'M' && d.job.deep));
ok('Cover 3 Weak Buzz disguise', D.COVERAGES.cover3weakbuzz.disguiseFrom === '2high' && D.COVERAGES.cover3weakbuzz.rotate === '2to1-weak');
ok('Cover 5 is 2-man', D.COVERAGES.cover5.variant === 'C5_2MAN');
ok('Cover 6 split', D.COVERAGES.cover6.shell === 'C6' || D.COVERAGES.cover6.variant === 'C4_C6' || D.COVERAGES.cover6.variant === 'C6_QQH');
ok('Cover 8 invert', D.COVERAGES.cover8.variant === 'C8_INV');
ok('Cover 8 press', D.COVERAGES.cover8press.variant === 'C8_PRESS');
ok('5-man blitz package', !!D.BLITZES.FIVE && D.BLITZES.FIVE.sackMul < 0.8);
ok('6-man blitz package', !!D.BLITZES.SIX && D.BLITZES.SIX.sackMul < 0.7);

const play = D.PLAYS.find((p) => p.id === 'smash_c2');
const base = E.createSim({ ...play, coverage: 'cover2', pressure: 'NONE' }, () => 0.5, { seed: 4, disguise: 0, pocketMul: 1 });
const five = E.createSim({ ...play, coverage: 'cover2', pressure: 'FIVE' }, () => 0.5, { seed: 4, disguise: 0, pocketMul: 1 });
const six = E.createSim({ ...play, coverage: 'cover0', pressure: 'SIX' }, () => 0.5, { seed: 4, disguise: 0, pocketMul: 1 });
ok('5-man shortens sack clock', five.sackTime < base.sackTime - 0.15, `base=${base.sackTime} five=${five.sackTime}`);
ok('6-man shorter than 5-man', six.sackTime < five.sackTime, `five=${five.sackTime} six=${six.sackTime}`);

const youth = E.createSim(play, () => 0.5, { seed: 4, diff: 'youth', pocketMul: 1.45 });
const pro = E.createSim(play, () => 0.5, { seed: 4, diff: 'pro', pocketMul: 0.85 });
ok('play clocks exist', youth.clocks && youth.clocks.decisionWindow > 0 && youth.clocks.catchTime > 0);
ok('pro window tighter than youth', pro.clocks.decisionWindow < youth.clocks.decisionWindow, `${pro.clocks.decisionWindow} vs ${youth.clocks.decisionWindow}`);

const buzz = E.createSim({ ...play, coverage: 'cover3weakbuzz', pressure: 'NONE' }, () => 0.5, { seed: 5, disguise: 0 });
const s1 = buzz.defense.find((d) => d.id === 'S1'), s2 = buzz.defense.find((d) => d.id === 'S2');
ok('weak buzz shows 2-high pre-snap', s1.y > 11 && s2.y > 11, `S1 ${s1.y} S2 ${s2.y}`);

function motionCase(coverage) {
  const sim = E.createSim({ ...play, coverage, pressure: 'NONE' }, () => 0.5, { seed: 8, disguise: 0 });
  const mover = sim.offense.find((p) => p.id === 'H');
  const x0 = mover.x;
  E.sendMotion(sim, 'H');
  for (let i = 0; i < 90; i++) E.tickPresnap(sim, 1 / 60);
  return { sim, moved: Math.abs(mover.x - x0), motion: sim.motion };
}
const man = motionCase('cover1');
ok('motion runs on man coverage', man.moved > 4 && man.motion && man.motion.done, JSON.stringify({ moved: man.moved, man: man.motion && man.motion.man, traveled: man.motion && man.motion.traveled }));
ok('man defender travels with motion', man.motion.man === true && man.motion.traveled === true, JSON.stringify(man.motion));
const zone = motionCase('cover3');
ok('zone motion bumps / does not travel', zone.motion && zone.motion.man === false && zone.motion.bumped === true && zone.motion.traveled === false, JSON.stringify(zone.motion));

console.log(fails ? `FAILURES: ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);
