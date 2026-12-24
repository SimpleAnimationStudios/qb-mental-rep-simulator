/**
 * loco.js — v15 Madden-style locomotion ratings and route physics (pure, browser + Node).
 * Receivers still follow authored waypoints, but speed is no longer constant: they accelerate
 * off the line, plant and decelerate into sharp breaks (curl, out, dig, slant), arc through
 * corners/posts/wheels, then burst out of the cut. Ratings are 0–99 Madden-style.
 */
(function (root) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /** Position ratings. SPD/ACC/AGI/RTE/MCV map onto yards/sec and cut quality. */
  const RATINGS = {
    WR:  { SPD: 93, ACC: 92, AGI: 90, RTE: 88, MCV: 40 },
    TE:  { SPD: 82, ACC: 80, AGI: 76, RTE: 78, MCV: 42 },
    RB:  { SPD: 90, ACC: 91, AGI: 89, RTE: 74, MCV: 38 },
    QB:  { SPD: 78, ACC: 80, AGI: 82, RTE: 50, MCV: 30 },
    CB:  { SPD: 92, ACC: 91, AGI: 90, RTE: 70, MCV: 88 },
    S:   { SPD: 88, ACC: 86, AGI: 84, RTE: 68, MCV: 82 },
    LB:  { SPD: 82, ACC: 80, AGI: 78, RTE: 60, MCV: 72 },
    DL:  { SPD: 74, ACC: 78, AGI: 70, RTE: 40, MCV: 40 },
    OL:  { SPD: 62, ACC: 64, AGI: 58, RTE: 30, MCV: 20 },
  };

  function posKey(p) {
    if (!p) return 'WR';
    if (p.id === 'QB' || p.label === 'QB') return 'QB';
    if (p.id === 'RB' || (p.id === 'H' && p.y <= -2.5)) return 'RB';
    if (p.id === 'Y') return 'TE';
    if (/^(OL|LT|LG|C|RG|RT)/.test(p.id) || /^(LT|LG|C|RG|RT)$/.test(p.label)) return 'OL';
    if (p.role === 'DL' || /^(DE|DT|NT)/.test(p.id)) return 'DL';
    if (p.role === 'LB' || /^(W|M|S|SAM)$/.test(p.label)) return 'LB';
    if (p.role === 'DB' || /^(C|N|FS|SS|CB|\$|Q|DB)$/.test(p.label)) {
      return /S$/.test(p.label) || p.label === 'FS' || p.label === 'SS' ? 'S' : 'CB';
    }
    return p.kind === 'wr' ? 'WR' : 'WR';
  }

  function ratingsOf(p) {
    const k = posKey(p);
    return Object.assign({ pos: k }, RATINGS[k] || RATINGS.WR);
  }

  /** Top speed in yd/s from SPD (99 ≈ 9.15, 80 ≈ 7.6). */
  function topSpeed(r) { return 4.6 + (r.SPD / 99) * 4.55; }
  function accel(r) { return 14 + (r.ACC / 99) * 12; }       // yd/s²
  function brake(r) { return 18 + (r.AGI / 99) * 14; }
  function cutSpeed(r, ang) {
    // Sharp cuts (curl/out/dig/slant) force a plant; shallow stems stay fast.
    const sharp = clamp((ang - 0.45) / 1.4, 0, 1);
    const skill = 0.42 + 0.5 * (r.RTE / 99) + 0.08 * (r.AGI / 99);
    return topSpeed(r) * (1 - sharp * (1 - skill));
  }

  function heading(a, b) { return Math.atan2(b.y - a.y, b.x - a.x); }
  function angDiff(a, b) {
    let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  }

  /**
   * Build a timed physics path along waypoints.
   * start {x,y}, route {pts, delay}, dir ±1.
   * Returns posAt(t) plus meta { cuts, top, delay }.
   */
  function buildPhysicsPath(start, route, dir, who) {
    const r = ratingsOf(who);
    const pts = [{ x: start.x, y: start.y }];
    (route.pts || []).forEach(([dx, dy]) => pts.push({
      x: clamp(start.x + dx * dir, 1, 52.3),
      y: start.y + dy,
    }));
    const delay = route.delay || 0;
    const vmax = topSpeed(r), acc = accel(r), brk = brake(r);
    // Precompute arrival time at each waypoint with accel / plant / burst.
    const arrive = [delay];
    const segs = [];
    let spd = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = dist(a, b) || 1e-6;
      let ang = 0;
      if (i >= 2) ang = angDiff(heading(pts[i - 2], a), heading(a, b));
      const vCut = i >= 2 ? cutSpeed(r, ang) : vmax * 0.55;
      // Decelerate into the plant if this is a sharp cut.
      const plant = i >= 2 && ang > 0.55;
      const vEnter = plant ? Math.min(spd, vCut) : spd;
      const vExitTarget = vmax;
      // Time to cover `len`: brake to vEnter if needed (already handled), then accel toward vmax.
      let tSeg = 0, covered = 0, v = Math.max(0.4, plant ? vEnter : spd);
      const dt = 1 / 90;
      while (covered < len && tSeg < 8) {
        const remain = len - covered;
        const needBrake = remain < (v * v) / (2 * brk) + 0.15 && i < pts.length - 1;
        const nextAng = i < pts.length - 1 ? angDiff(heading(a, b), heading(b, pts[i + 1])) : 0;
        const vCap = needBrake && nextAng > 0.55 ? cutSpeed(r, nextAng) : vmax;
        if (v < vCap) v = Math.min(vCap, v + acc * dt);
        else v = Math.max(vCap, v - brk * dt);
        const step = Math.min(remain, v * dt);
        covered += step; tSeg += dt;
      }
      spd = v;
      segs.push({ a, b, len, t0: arrive[i - 1], t1: arrive[i - 1] + tSeg, plant, ang });
      arrive.push(arrive[i - 1] + tSeg);
    }
    const tEnd = arrive[arrive.length - 1];
    function posAt(t) {
      if (t <= delay) return { x: pts[0].x, y: pts[0].y };
      if (t >= tEnd) return { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y };
      let i = 0;
      while (i < segs.length - 1 && segs[i].t1 < t) i++;
      const s = segs[i], u = clamp((t - s.t0) / Math.max(1e-4, s.t1 - s.t0), 0, 1);
      // Ease through the segment so the plant reads as a hitch, then a burst.
      const e = s.plant ? (u < 0.22 ? u * 0.55 : 0.121 + (u - 0.22) / 0.78 * 0.879) : u;
      return { x: s.a.x + (s.b.x - s.a.x) * e, y: s.a.y + (s.b.y - s.a.y) * e };
    }
    posAt.meta = { cuts: segs.filter((s) => s.plant).length, top: vmax, delay, tEnd, ratings: r };
    return posAt;
  }

  /** Defender move-state from velocity vs facing (for animation + see-ball). */
  function moveState(d, qb, headingRad) {
    const vx = d.vx || 0, vy = d.vy || 0, spd = Math.hypot(vx, vy);
    const toQb = Math.atan2((qb.y - d.y), (qb.x - d.x));
    let face = headingRad;
    if (face == null) face = spd > 0.4 ? Math.atan2(vy, vx) : toQb;
    let dFace = face - toQb; while (dFace > Math.PI) dFace -= Math.PI * 2; while (dFace < -Math.PI) dFace += Math.PI * 2;
    const eyesOnQb = Math.abs(dFace) < 1.15;
    if (spd < 0.45) return { state: 'idle', eyesOnQb, spd };
    const travel = Math.atan2(vy, vx);
    let dTrav = travel - toQb; while (dTrav > Math.PI) dTrav -= Math.PI * 2; while (dTrav < -Math.PI) dTrav += Math.PI * 2;
    const back = Math.abs(dTrav) > 2.2;
    const lat = Math.abs(Math.abs(dTrav) - Math.PI / 2) < 0.7;
    if (back && spd < 5.4) return { state: 'backpedal', eyesOnQb: true, spd };
    if (lat && eyesOnQb && spd < 7.2) return { state: 'crossover', eyesOnQb: true, spd };
    if (!eyesOnQb && spd > 6.2) return { state: 'sprint', eyesOnQb: false, spd };
    if (!eyesOnQb && spd > 4.5) return { state: 'hipflip', eyesOnQb: false, spd };
    return { state: spd > 6 ? 'sprint' : 'shuffle', eyesOnQb, spd };
  }

  function tierScale(tier) {
    return { youth: 0.82, hs: 0.90, rookie: 0.90, college: 1, starter: 1, pro: 1.12 }[tier] || 1;
  }

  const api = { RATINGS, ratingsOf, posKey, topSpeed, accel, brake, cutSpeed, buildPhysicsPath, moveState, tierScale };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBLoco = api;
})(typeof window !== 'undefined' ? window : globalThis);
