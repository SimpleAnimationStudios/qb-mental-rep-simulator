// v18 unit: scoring weights, rolling rating, daily seed, terminology, clutch multipliers.
const store = {};
global.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
global.QBData = require('../js/data.js');
require('../js/playbook.js');
require('../js/timers.js');
require('../js/coverages.js');
require('../js/openness.js');
require('../js/rating.js');
const Score = require('../js/scoring.js');
const Session = require('../js/session.js');
const Daily = require('../js/daily.js');
const Terms = require('../js/terms.js');
const Rating = require('../js/rating.js');
let fails = 0;
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); if (!c) fails++; };

function fakeSim(type, extra) {
  extra = extra || {};
  return {
    play: { progression: ['H', 'X', 'Y', 'RB'], idealTime: 1.6, decisionWindow: 1.6, idealWindowMs: 1600, name: 'Smash' },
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

const liveWide = { readOk: true, wide: true, why: 'wide', textbook: 'H' };
const g = Score.gradePlay({ sim: fakeSim('completion', { time: 1.6 }), live: liveWide, textbook: 'H', tier: 'college', situation: 'normal', graded: true });
ok('wide-open read score is 100', g.readPts === 100, JSON.stringify(g));
ok('per-play points stay 0-100', g.points >= 0 && g.points <= 100, String(g.points));
ok('scoreline exposes raw ms', g.rawMs === 1600, String(g.rawMs));
ok('youth ideal window is slower', Score.idealWindow({ idealWindowMs: 1600 }, 'youth') > Score.idealWindow({ idealWindowMs: 1600 }, 'pro'));
ok('clutch 3rd down is 1.15', Score.clutchMul({ dd: { down: 3 }, situation: 'normal' }) === 1.15);
ok('clutch 2-minute is 1.25', Score.clutchMul({ dd: { down: 2 }, situation: 'twomin' }) === 1.25);

const plays = Array.from({ length: 8 }, () => ({ readOk: true, time: 1.6, window: 1.6, key: 'completion', points: 84, rawMs: 1600, idealPct: 100 }));
const prac = Score.updateRating(50, { plays, tier: 'college' }, { practice: true, graded: false });
ok('practice does not change rating', prac.skipped === true && prac.rating === 50);
const rated = Score.updateRating(50, { plays, tier: 'college' }, { graded: true });
ok('graded series updates rolling rating', rated.skipped === false && rated.rating > 0 && rated.rating <= 100, JSON.stringify(rated));
ok('rating snapshot stores history', Rating.snapshot().n >= 1);

const a = Daily.build('2026-12-24');
const b = Daily.build('2026-12-24');
ok('daily seed is deterministic', a.plays.map((p) => p.id + p.coverage).join() === b.plays.map((p) => p.id + p.coverage).join());
ok('daily series has 8 plays', a.plays.length === 8 && a.daily === true);
const card = Daily.shareCard({ plays: [{ key: 'completion' }, { key: 'int' }], score: 71, avgMs: 1680, date: '2026-12-24' });
ok('share card has emoji grid and score', /🟩/.test(card) && /Pocket IQ 71/.test(card) && /1680 ms/.test(card), card);

Terms.setAlias('plays', 'smash_c2', 'China');
ok('terminology aliases a built-in play', Terms.playName({ id: 'smash_c2', name: 'Smash' }) === 'China');
const dumped = Terms.exportJSON();
Terms.setAlias('plays', 'smash_c2', '');
Terms.importJSON(dumped);
ok('terminology JSON backup restores', Terms.playName({ id: 'smash_c2', name: 'Smash' }) === 'China');

const series = Session.buildSeries({ mode: 'random', rng: () => 0.3 });
ok('graded series assigns down/distance', series.plays.every((p) => p.dd && p.dd.down), JSON.stringify(series.plays[0].dd));

console.log(fails ? `FAILURES: ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);
