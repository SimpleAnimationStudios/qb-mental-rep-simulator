/**
 * coverages.js — v16 coverage library. Adds Cover 5 / 6 / 8, Cover 3 Weak Buzz,
 * Cover 4 Palms Press, Cover 1 Robber disguise, and 5-/6-man pressure packages
 * onto the existing Pocket IQ data tables. Original names and tells only.
 */
(function (root) {
  const D = root.QBData || (typeof require !== 'undefined' ? require('./data.js') : null);
  if (!D) return;
  const DL = D.COVERAGES.cover2.defenders.filter((d) => /^(DE|DT)/.test(d.id));

  const add = (id, cov) => { D.COVERAGES[id] = cov; };

  add('cover5', {
    name: 'Cover 5 (2-Man)', shell: 'C5', variant: 'C5_2MAN',
    defenders: DL.concat([
      { id: 'CB1', label: 'C', pre: { ref: 'L1', dx: -0.9, dy: 1.2 }, job: { type: 'man', ref: 'L1' } },
      { id: 'CB2', label: 'C', pre: { ref: 'R1', dx: 0.9, dy: 1.2 }, job: { type: 'man', ref: 'R1' } },
      { id: 'NB', label: 'N', pre: { ref: 'R2', dx: 0.9, dy: 1.5 }, job: { type: 'man', ref: 'R2' } },
      { id: 'W', label: 'W', pre: { ref: 'L2', dx: 0.9, dy: 2.5 }, job: { type: 'man', ref: 'L2' } },
      { id: 'M', label: 'M', pre: { x: 28.5, y: 5 }, job: { type: 'man', ref: 'B' } },
      { id: 'S1', label: 'FS', pre: { x: 15, y: 14 }, job: { type: 'zone', x: 14, y: 20, r: 8, deep: true } },
      { id: 'S2', label: 'SS', pre: { x: 38.5, y: 14 }, job: { type: 'zone', x: 39.5, y: 20, r: 8, deep: true } },
    ]),
  });

  add('cover6r', {
    name: 'Cover 6 (Cloud left, Quarters right)', shell: 'C6', variant: 'C6_QQH',
    defenders: DL.concat([
      { id: 'CB1', label: 'C', pre: { ref: 'L1', dx: 1, dy: 2.5 }, job: { type: 'zone', x: 6, y: 4, r: 6, prefer: 'out' } },
      { id: 'S1', label: 'FS', pre: { x: 13.5, y: 13 }, job: { type: 'zone', x: 13, y: 19, r: 8, deep: true } },
      { id: 'CB2', label: 'C', pre: { ref: 'R1', dx: -1, dy: 8 }, job: { type: 'zone', x: 47, y: 18, r: 6, deep: true } },
      { id: 'S2', label: 'SS', pre: { x: 35.5, y: 11 }, job: { type: 'zone', x: 37, y: 16, r: 7, deep: true } },
      { id: 'NB', label: 'N', pre: { ref: 'R2', dx: -1, dy: 5 }, job: { type: 'zone', x: 46, y: 5, r: 6, prefer: 'out' } },
      { id: 'W', label: 'W', pre: { x: 20, y: 5 }, job: { type: 'zone', x: 16, y: 8, r: 5 } },
      { id: 'M', label: 'M', pre: { x: 28, y: 5 }, job: { type: 'zone', x: 27, y: 8, r: 5 } },
    ]),
  });

  add('cover8', {
    name: 'Cover 8 (Invert / Half-Quarter-Quarter)', shell: 'C8', variant: 'C8_INV',
    defenders: DL.concat([
      { id: 'CB1', label: 'C', pre: { ref: 'L1', dx: 1, dy: 2.6 }, job: { type: 'zone', x: 6, y: 4.2, r: 6, prefer: 'out' } },
      { id: 'S1', label: 'FS', pre: { x: 14, y: 13.2 }, job: { type: 'zone', x: 13.5, y: 19.5, r: 8, deep: true } },
      { id: 'CB2', label: 'C', pre: { ref: 'R1', dx: -1, dy: 8 }, job: { type: 'zone', x: 47, y: 18, r: 6, deep: true } },
      { id: 'S2', label: 'SS', pre: { x: 35.2, y: 10.6 }, job: { type: 'zone', x: 37.2, y: 16.2, r: 7, deep: true } },
      { id: 'NB', label: 'N', pre: { ref: 'R2', dx: -0.4, dy: 5.2 }, job: { type: 'zone', x: 45.5, y: 5.2, r: 5.5, prefer: 'out' } },
      { id: 'W', label: 'W', pre: { x: 20.5, y: 5 }, job: { type: 'zone', x: 16, y: 8, r: 5 } },
      { id: 'M', label: 'M', pre: { x: 28.2, y: 5.2 }, job: { type: 'zone', x: 27, y: 8, r: 5 } },
    ]),
  });

  add('cover8press', {
    name: 'Cover 8 Press', shell: 'C8', variant: 'C8_PRESS',
    defenders: DL.concat([
      { id: 'CB1', label: 'C', pre: { ref: 'L1', dx: -0.7, dy: 1.15 }, job: { type: 'man', ref: 'L1' } },
      { id: 'S1', label: 'FS', pre: { x: 14.2, y: 12.4 }, job: { type: 'zone', x: 13.5, y: 19, r: 8, deep: true } },
      { id: 'CB2', label: 'C', pre: { ref: 'R1', dx: 0.2, dy: 6.4 }, job: { type: 'zone', x: 47, y: 18, r: 6, deep: true } },
      { id: 'S2', label: 'SS', pre: { x: 35.4, y: 9.4 }, job: { type: 'read', ref: 'R2', cond: 'out', at: 0.55, yes: { type: 'man', ref: 'R1' }, no: { type: 'zone', x: 37, y: 16, r: 7, deep: true } } },
      { id: 'NB', label: 'N', pre: { ref: 'R2', dx: 0.4, dy: 1.6 }, job: { type: 'man', ref: 'R2' } },
      { id: 'W', label: 'W', pre: { ref: 'L2', dx: 0.7, dy: 2.2 }, job: { type: 'man', ref: 'L2' } },
      { id: 'M', label: 'M', pre: { x: 28, y: 5 }, job: { type: 'zone', x: 27, y: 8, r: 5 } },
    ]),
  });

  add('cover3weakbuzz', {
    name: 'Cover 3 Weak Buzz', shell: 'C3', variant: 'C3_WBUZZ',
    disguiseFrom: '2high',
    rotate: '2to1-weak',
    defenders: DL.concat([
      { id: 'CB1', label: 'C', pre: { ref: 'L1', dx: 1, dy: 7 }, job: { type: 'zone', x: 8, y: 20, r: 7, deep: true } },
      { id: 'CB2', label: 'C', pre: { ref: 'R1', dx: -1, dy: 7 }, job: { type: 'zone', x: 45.5, y: 20, r: 7, deep: true } },
      { id: 'S1', label: 'FS', pre: { x: 17.2, y: 13.1 }, job: { type: 'zone', x: 12.5, y: 7.2, r: 6 } },
      { id: 'S2', label: 'SS', pre: { x: 36.4, y: 13.1 }, job: { type: 'zone', x: 27.2, y: 20.2, r: 8, deep: true } },
      { id: 'NB', label: 'N', pre: { ref: 'R2', dx: -1, dy: 5 }, job: { type: 'zone', x: 42, y: 7, r: 6 } },
      { id: 'W', label: 'W', pre: { x: 21, y: 5 }, job: { type: 'zone', x: 16, y: 6.5, r: 6, prefer: 'out' } },
      { id: 'M', label: 'M', pre: { x: 30, y: 5 }, job: { type: 'zone', x: 28, y: 8.5, r: 5 } },
    ]),
  });

  add('cover1robberspin', {
    name: 'Cover 1 Robber (spin from 2-high)', shell: 'C1', variant: 'C1_ROB',
    disguiseFrom: '2high',
    rotate: '2to1-robber',
    defenders: D.COVERAGES.cover1robber.defenders.map((d) => ({ ...d, pre: { ...d.pre }, job: { ...d.job } })),
  });

  add('cover4press', {
    name: 'Cover 4 Palms Press', shell: 'C4', variant: 'C4_PALMS',
    defenders: DL.concat([
      { id: 'CB1', label: 'C', pre: { ref: 'L1', dx: -0.7, dy: 1.3 }, job: { type: 'read', ref: 'L2', cond: 'out', at: 0.55, yes: { type: 'man', ref: 'L2' }, no: { type: 'zone', x: 6, y: 18, r: 6, deep: true } } },
      { id: 'CB2', label: 'C', pre: { ref: 'R1', dx: 0.7, dy: 1.3 }, job: { type: 'read', ref: 'R2', cond: 'out', at: 0.55, yes: { type: 'man', ref: 'R2' }, no: { type: 'zone', x: 47, y: 18, r: 6, deep: true } } },
      { id: 'S1', label: 'FS', pre: { ref: 'L2', dx: 0, dy: 8.4 }, job: { type: 'read', ref: 'L2', cond: 'out', at: 0.55, yes: { type: 'man', ref: 'L1' }, no: { type: 'zone', x: 16, y: 16, r: 7, deep: true } } },
      { id: 'S2', label: 'SS', pre: { ref: 'R2', dx: 0, dy: 8.4 }, job: { type: 'read', ref: 'R2', cond: 'out', at: 0.55, yes: { type: 'man', ref: 'R1' }, no: { type: 'zone', x: 37, y: 16, r: 7, deep: true } } },
      { id: 'NB', label: 'N', pre: { ref: 'R2', dx: 0.6, dy: 1.7 }, job: { type: 'zone', x: 46, y: 5, r: 5, prefer: 'out' } },
      { id: 'W', label: 'W', pre: { x: 20, y: 4.4 }, job: { type: 'zone', x: 17, y: 8, r: 5 } },
      { id: 'M', label: 'M', pre: { x: 29, y: 4.6 }, job: { type: 'zone', x: 27, y: 7, r: 5 } },
    ]),
  });

  add('cover2spin', {
    name: 'Cover 2 (spin from 1-high)', shell: 'C2', variant: 'C2_ZONE',
    disguiseFrom: '1high',
    rotate: '1to2',
    defenders: D.COVERAGES.cover2.defenders.map((d) => ({ ...d, pre: { ...d.pre }, job: { ...d.job } })),
  });

  add('cover4match', {
    name: 'Cover 4 Quarters (pattern match)', shell: 'C4', variant: 'C4_QTR',
    match: true,
    defenders: D.COVERAGES.cover4.defenders.map((d) => ({ ...d, pre: { ...d.pre }, job: { ...d.job } })),
  });

  // Pattern-match quarters: safeties carry vertical #2, otherwise sink the hole.
  D.COVERAGES.cover4.match = true;
  D.COVERAGES.cover4.patternMatch = true;
  D.COVERAGES.palms.pressVariant = 'cover4press';
  D.COVERAGES.cover6.shell = 'C6';
  D.COVERAGES.cover6.variant = 'C6_QQH';
  D.COVERAGES.cover2man.alias = 'cover5';

  const extraVar = [
    { id: 'C5_2MAN', family: 'C5', label: '2-Man', name: 'Cover 5 (2-Man)', tell: 'two deep safeties with corners pressed in trail technique and underneath defenders walked up in man', post: 'trail man underneath, two deep halves over the top — option routes and crossers beat the trail' },
    { id: 'C6_QQH', family: 'C6', label: 'Quarter-Quarter-Half', name: 'Cover 6', tell: 'split field: one side off-corner quarters, the other squat-corner Cover 2', post: 'quarters to one side, half-field cloud to the other — read each hash separately' },
    { id: 'C8_INV', family: 'C8', label: 'Invert', name: 'Cover 8 Invert', tell: 'Cover 2 cloud into the boundary, quarters to the field — the invert of Cover 6', post: 'half-field into the short side, quarters to the wide side' },
    { id: 'C8_PRESS', family: 'C8', label: 'Press', name: 'Cover 8 Press', tell: 'same invert split, but the cloud-side corner and nickel are pressed', post: 'press on the half-field side, quarters match on the other' },
    { id: 'C3_WBUZZ', family: 'C3', label: 'Weak Buzz', name: 'Cover 3 Weak Buzz', tell: 'shows two-high, then the weak safety buzzes down into the curl/flat on the first two steps', post: 'weak safety replaces the flat defender; the remaining safety spins to the post' },
  ];
  extraVar.forEach((v) => { if (!D.VARIANTS.some((x) => x.id === v.id)) D.VARIANTS.push(v); });

  [
    { id: 'C5', label: 'Cover 5 (2-Man)' },
    { id: 'C6', label: 'Cover 6' },
    { id: 'C8', label: 'Cover 8' },
  ].forEach((o) => { if (!D.COVERAGE_OPTIONS.some((x) => x.id === o.id)) D.COVERAGE_OPTIONS.push(o); });

  D.BLITZES.FIVE = {
    family: 'FIRE', label: '5-man', name: 'Five-man pressure',
    set: { M: { pre: { x: 28.4, y: 2.2 }, job: { type: 'rush', gap: 'RA' } } },
    tell: 'Mike walked into the A-gap with four down linemen — five will come',
    post: 'five rush, six cover; the ball has to come out on the shortened clock',
    rushers: 5, sackMul: 0.74,
  };
  D.BLITZES.SIX = {
    family: 'ZERO', label: '6-man', name: 'Six-man pressure',
    set: { W: { pre: { x: 24.8, y: 1.7 }, job: { type: 'blitz', gap: 'LA' } }, M: { pre: { x: 28.5, y: 1.7 }, job: { type: 'blitz', gap: 'RA' } } },
    tell: 'both inside linebackers in the A-gaps, nickel creeping — six-man pressure',
    post: 'six rush; hot throw or the pocket collapses',
    rushers: 6, sackMul: 0.62,
  };

  D.COVERAGES.cover3weakbuzz.disguiseFrom = '2high';
  D.COVERAGES.cover1robberspin.disguiseFrom = '2high';
  D.COVERAGES.cover3rot.disguiseFrom = '2high';
  D.COVERAGES.cover3rot.rotate = '2to1';
  D.COVERAGES.cover1robber.rotate = 'robber-drive';

  if (root.QBTimers) root.QBTimers.stampPlays(D.PLAYS);
  else if (typeof require !== 'undefined') { try { require('./timers.js').stampPlays(D.PLAYS); } catch (e) {} }

  (D.PLAYS || []).forEach((p) => {
    if (p.type === 'run') return;
    if (!p.conflict) {
      const n = (p.name || '') + (p.id || '');
      p.conflict = /smash/i.test(n) ? 'CB' : /stick|curl/i.test(n) ? 'apex' : /mesh/i.test(n) ? 'rat' : /vert|dagger/i.test(n) ? 'FS' : 'hook';
    }
    if (p.freeAccess == null) p.freeAccess = /stick|smash|slant|hot/i.test((p.name || '') + (p.id || ''));
    if (p.motion == null) p.motion = true;
  });

  const api = { added: ['cover5', 'cover6r', 'cover8', 'cover8press', 'cover3weakbuzz', 'cover1robberspin', 'cover4press', 'cover4match', 'cover2spin'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBCoverages = api;
})(typeof window !== 'undefined' ? window : globalThis);
