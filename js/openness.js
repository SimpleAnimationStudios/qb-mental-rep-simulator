/**
 * openness.js — v15 live spatial read grading (pure, browser + Node).
 * A throw is a correct read when the target is genuinely open at release AND arrival:
 * nearest-defender separation, closing speed / angle, eyes on the QB, throwing-lane
 * clearance, and the catch result. Textbook progression is coaching context only.
 */
(function (root) {
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function coverageDefenders(sim) {
    return (sim.defense || []).filter((d) => d.job && d.job.type !== 'rush' && d.job.type !== 'blitz');
  }

  function nearest(sim, p) {
    let best = null, bd = Infinity;
    coverageDefenders(sim).forEach((d) => { const dd = dist(d, p); if (dd < bd) { bd = dd; best = d; } });
    return { def: best, d: best ? bd : 99 };
  }

  function eyesOnQb(d, sim) {
    if (!d) return false;
    if (d.eyes === 'qb') return true;
    if (d.eyes === 'man' || d.eyes === 'route') return false;
    const j = d.job || {};
    if (j.type === 'zone' || j.type === 'read') return true;
    return false;
  }

  /** Distance from point P to segment AB. */
  function distToSeg(p, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1e-6;
    const t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / L2, 0, 1);
    return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
  }

  /** Closest underneath / robber / LB sitting in the throwing window. */
  function laneThreat(sim, rec) {
    const qb = sim.qb, from = { x: qb.x, y: qb.y }, to = { x: rec.x, y: rec.y };
    let best = null, bd = Infinity;
    coverageDefenders(sim).forEach((d) => {
      const j = d.job || {};
      const underneath = !j.deep;
      if (!underneath && dist(d, rec) > 4) return;
      const dd = distToSeg(d, from, to);
      // Must actually sit between QB and receiver, not past the catch.
      const along = dist(d, from);
      const recD = dist(rec, from);
      if (along > recD + 0.6) return;
      // A lurker has to be able to play THIS window: near the catch, not merely
      // standing somewhere along a 20-yard throw line.
      if (dist(d, rec) > 3.6 && dd > 1.15) return;
      if (dd < bd) { bd = dd; best = d; }
    });
    return { def: best, d: best ? bd : 99 };
  }

  function closing(def, rec) {
    if (!def) return { speed: 0, angle: 0 };
    const vx = def.vx || 0, vy = def.vy || 0;
    const dx = rec.x - def.x, dy = rec.y - def.y, m = Math.hypot(dx, dy) || 1;
    const speed = (vx * dx + vy * dy) / m; // + closing
    const ang = Math.atan2(dy, dx);
    return { speed, angle: ang };
  }

  /** Snapshot live openness of one receiver. */
  function snapshot(sim, rec) {
    const nd = nearest(sim, rec);
    const cl = closing(nd.def, rec);
    const lane = laneThreat(sim, rec);
    const eyes = eyesOnQb(nd.def, sim);
    return {
      id: rec.id,
      sep: +nd.d.toFixed(2),
      defId: nd.def && nd.def.id,
      defLabel: nd.def && nd.def.label,
      closing: +cl.speed.toFixed(2),
      eyesOnQb: eyes,
      lane: +lane.d.toFixed(2),
      laneId: lane.def && lane.def.id,
      x: rec.x, y: rec.y,
    };
  }

  function snapshotAll(sim) {
    const out = {};
    (sim.offense || []).forEach((p) => { if (!p.route || !p.route.block) out[p.id] = snapshot(sim, p); });
    return out;
  }

  /**
   * Classify a finished throw.
   * Returns { readOk, grade, why, open, textbook, bestOpen, sepThrow, sepCatch, lane, timing }.
   */
  function gradeThrow(sim, textbook) {
    const ti = sim.throwInfo, res = sim.result || {};
    const book = textbook || {};
    if (!ti) {
      return {
        readOk: false, grade: res.type === 'sack' ? 'sack' : 'none',
        why: res.type === 'sack' ? 'Took a sack — nobody got the ball.' : 'No throw.',
        textbook: book.correct || null, bestOpen: mostOpen(sim),
      };
    }
    const rec = (sim.offense || []).find((p) => p.id === ti.id);
    const atThrow = ti.open || (rec ? snapshot(sim, rec) : { sep: ti.sepAtThrow || 0, lane: 9, closing: 0, eyesOnQb: false });
    const atCatch = (res.openCatch) || (rec ? snapshot(sim, rec) : { sep: res.sepAtCatch || 0, lane: 9 });
    const sepT = atThrow.sep, sepC = atCatch.sep != null ? atCatch.sep : (res.sepAtCatch || 0);
    const lane = Math.min(atThrow.lane != null ? atThrow.lane : 9, atCatch.lane != null ? atCatch.lane : 9);
    const complete = res.type === 'complete';
    const turnover = res.type === 'interception' || res.type === 'sack' || res.type === 'fumble';
    const tight = sepC < 1.45 || sepT < 1.2;
    const lurker = lane < 1.05 && sepC < 2.15;
    const closingHard = (atThrow.closing || 0) > 4.8 && sepC < 1.7;
    const wide = sepC >= 3.0 && sepT >= 2.3 && lane >= 1.05;
    const openEnough = sepC >= 2.0 && sepT >= 1.6 && !lurker && !tight;
    const cleanComplete = complete && sepC >= 1.85 && sepT >= 1.7 && lane >= 1.0 && !tight;
    const textbookHit = book.correct && ti.id === book.correct;

    let readOk = false, grade = 'wrong', why = '';
    if (turnover) {
      grade = res.type;
      why = res.type === 'sack' ? 'Sacked before the ball came out.' : 'Turnover — the window was not safe.';
    } else if (complete && wide) {
      readOk = true; grade = 'wide';
      why = `${ti.id} was wide open (+${sepC.toFixed(1)} yd separation)`;
    } else if (complete && (openEnough || cleanComplete) && !closingHard) {
      readOk = true; grade = 'open';
      why = `${ti.id} was open (+${sepC.toFixed(1)} yd) with a clean throwing lane`;
    } else if (complete && textbookHit && sepC >= 1.6 && !tight) {
      readOk = true; grade = 'textbook';
      why = `${ti.id} was the textbook read and the window held`;
    } else if (complete && tight) {
      grade = 'tight';
      why = `Completed into tight coverage (${sepC.toFixed(1)} yd) — a defender was on the hip`;
    } else if (lurker) {
      grade = 'lane';
      why = `Threw into a lurking zone window (${lane.toFixed(1)} yd of clearance)`;
    } else if (!complete) {
      grade = tight || lurker ? 'covered' : 'miss';
      why = tight ? `Threw into tight coverage (${Math.min(sepT, sepC).toFixed(1)} yd separation)` : `Incomplete — ${ti.id} did not finish the catch`;
    } else {
      grade = 'covered';
      why = `${ti.id} was not open enough (${sepC.toFixed(1)} yd)`;
    }

    const best = mostOpen(sim, atCatch);
    return {
      readOk, grade, why, textbook: book.correct || null, textbookHit: !!textbookHit,
      sepThrow: sepT, sepCatch: sepC, lane, wide, tight, lurker,
      eyesOnQb: !!atThrow.eyesOnQb, closing: atThrow.closing || 0,
      bestOpen: best, thrown: ti.id,
    };
  }

  function mostOpen(sim, catchSnap) {
    const all = snapshotAll(sim);
    let best = null;
    Object.values(all).forEach((s) => { if (!best || s.sep > best.sep) best = s; });
    if (catchSnap && catchSnap.id && all[catchSnap.id]) { /* keep live */ }
    return best;
  }

  /** Who was actually open at the end of the play (for coaching). */
  function openList(sim) {
    return Object.values(snapshotAll(sim)).sort((a, b) => b.sep - a.sep);
  }

  const api = { snapshot, snapshotAll, gradeThrow, laneThreat, nearest, openList, eyesOnQb, distToSeg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBOpen = api;
})(typeof window !== 'undefined' ? window : globalThis);
