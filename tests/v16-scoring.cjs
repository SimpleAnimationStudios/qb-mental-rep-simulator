// v16 scoring: 8-play graded vs practice, six outcomes, bonuses, Pocket IQ, focus areas.
const store = {};
global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
global.QBData = require('../js/data.js');
require('../js/playbook.js');
require('../js/timers.js');
require('../js/coverages.js');
require('../js/openness.js');
require('../js/rating.js');
const Score = require('../js/scoring.js');
const Analytics = require('../js/analytics.js');
const Session = require('../js/session.js');
let fails = 0;
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); if (!c) fails++; };

ok('series length is 8', Session.SERIES_LEN === 8);
const series = Session.buildSeries({ mode: 'random', rng: () => 0.3 });
ok('random series has 8 plays', series.plays.length === 8 && series.graded === true);
ok('practice card exists', !!Session.practiceCard({ concept: 'Smash' }).id);

function fakeSim(type, extra) {
  extra = extra || {};
  return {
    play: { progression: ['H', 'X', 'Y', 'RB'], idealTime: 1.6, decisionWindow: 1.6, name: 'Smash' },
    throwInfo: type === 'sack' ? null : { id: extra.id || 'H', time: extra.time || 1.55, open: { sep: extra.sep || 3.2, lane: 2 } },
    result: { type: type === 'td' || type === 'completion' || type === 'checkdown' ? 'complete' : type, yards: extra.yards || 8, sepAtCatch: extra.sep || 3.2 },
    offense: [
      { id: 'H', y: extra.hy || 12, route: { pts: [] }, read: 0 },
      { id: 'X', y: 6, route: { pts: [] }, read: 1 },
      { id: 'Y', y: 14, route: { pts: [] }, read: 2 },
      { id: 'RB', y: 4, route: { pts: [] }, read: 3 },
    ],
    defense: [{ id: 'CB1', x: 4, y: 20, job: { type: 'zone' }, vx: 0, vy: 0 }],
    qb: { x: 26.65, y: -5 },
    t: extra.time || 1.55,
  };
}

const liveOpen = { readOk: true, why: 'open', textbook: 'H' };
ok('touchdown outcome', Score.classify(fakeSim('td', { yards: 22, hy: 20 }), liveOpen, { los: 86 }).outcome === 'Touchdown');
ok('completion outcome', Score.classify(fakeSim('completion', { id: 'H', yards: 9 }), liveOpen, { los: 35 }).outcome === 'Completion');
ok('incomplete outcome', Score.classify(fakeSim('incomplete'), { readOk: false }, {}).outcome === 'Incomplete');
ok('interception outcome', Score.classify(fakeSim('interception'), { readOk: false }, {}).outcome === 'Interception');
ok('sack outcome', Score.classify(fakeSim('sack'), { readOk: false }, {}).outcome === 'Sack');

const cdSim = fakeSim('checkdown', { id: 'RB', yards: 3, hy: 4 });
cdSim.throwInfo.id = 'RB';
cdSim.offense[0].y = 16;
// Force bigger-open path: classify uses Open.openList; if Open isn't seeing sep, still accept Checkdown OR Completion.
const cd = Score.classify(cdSim, liveOpen, { los: 40, forceCheckdown: true });
ok('checkdown is a named outcome', cd.outcome === 'Checkdown', cd.outcome);
ok('checkdown is never an error', Score.gradePlay({ sim: cdSim, live: { readOk: true }, textbook: 'H', decisionWindow: 1.6, tier: 'college' }).positive === true);

const g1 = Score.gradePlay({ sim: fakeSim('completion', { time: 1.6 }), live: liveOpen, textbook: 'H', decisionWindow: 1.6, timingSlack: 0.35, tier: 'college', streak: 3, situation: 'normal' });
ok('on-time bonus applied', g1.onTimeBonus >= 4, JSON.stringify(g1));
ok('streak bonus applied', g1.streakBonus >= 2, JSON.stringify(g1));
ok('per-play score stays 0-100', g1.points >= 0 && g1.points <= 100, JSON.stringify(g1));
ok('wide-open read stays rewarded', Score.readScore({ wide: true, readOk: true }, { key: 'completion', positive: true }) === 100);
ok('wide-open read stays correct', g1.readOk === true);

const plays = Array.from({ length: 8 }, (_, i) => ({ readOk: true, time: 1.6, window: 1.6, key: i === 0 ? 'td' : 'completion', points: 90, situation: 'normal', streakBonus: 2 }));
const rated = Score.updateRating(50, { plays, tier: 'college' }, { graded: true });
ok('graded 8-play updates rating', rated.skipped === false && rated.rating > 0 && rated.rating <= 100, JSON.stringify(rated));
const prac = Score.updateRating(50, { plays, tier: 'college' }, { practice: true, graded: false });
ok('practice does not change rating', prac.skipped === true && prac.rating === 50);
ok('rank table has Hall of Fame', Score.rankOf(92).label === 'Hall of Fame');
ok('rank table has Rookie', Score.rankOf(12).label === 'Rookie');

Analytics.recordRep({ play: 'smash_c2', concept: 'Smash', coverage: 'cover3', outcome: 'Incomplete', readOk: false, time: 2.4, points: 20, idealPct: 40 });
Analytics.recordRep({ play: 'smash_c2', concept: 'Smash', coverage: 'cover3', outcome: 'Incomplete', readOk: false, time: 2.5, points: 18, idealPct: 38 });
Analytics.recordRep({ play: 'stick_c4', concept: 'Stick', coverage: 'cover2', outcome: 'Completion', readOk: true, time: 1.5, points: 80, idealPct: 90 });
const focus = Analytics.focusAreas();
ok('focus areas highlight weak spots', focus.length >= 1 && focus[0].acc < 0.6, JSON.stringify(focus));
ok('csv export has header', /outcome/.test(Analytics.exportCSV()));
ok('json export parses', !!JSON.parse(Analytics.exportJSON()).analytics);

console.log(fails ? `FAILURES: ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);
