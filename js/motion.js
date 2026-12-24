/**
 * motion.js — pre-snap jet/orbit motion. Man defenders travel with the motioned
 * receiver; zone defenders bump / pass the man off and stay in their landmark.
 */
(function (root) {
  const D = root.QBData || (typeof require !== 'undefined' ? require('./data.js') : null);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function isManCoverage(sim) {
    const shell = (sim.cov && sim.cov.shell) || '';
    const v = (sim.cov && sim.cov.variant) || '';
    if (shell === 'C0' || shell === 'C1' || shell === 'C5') return true;
    if (v === 'C2_MAN' || v === 'C5_2MAN' || v === 'C8_PRESS') return true;
    const manJobs = (sim.defense || []).filter((d) => d.job && d.job.type === 'man').length;
    return manJobs >= 4;
  }

  function manOn(sim, rec) {
    if (!rec) return null;
    const ref = Object.keys(sim.refs || {}).find((k) => sim.refs[k] === rec);
    return (sim.defense || []).find((d) => d.job && d.job.type === 'man' && (d.job.ref === ref || (sim.refs[d.job.ref] && sim.refs[d.job.ref].id === rec.id))) || null;
  }

  function defaultMover(sim) {
    const play = sim.play || {};
    if (play.motionFrom) return sim.offense.find((p) => p.id === play.motionFrom);
    return sim.offense.find((p) => p.id === 'H') || sim.offense.find((p) => p.id === 'Y') || sim.offense[0];
  }

  function start(sim, who) {
    if (!sim || sim.phase !== 'presnap' || sim.motion) return false;
    const rec = typeof who === 'string' ? sim.offense.find((p) => p.id === who) : (who || defaultMover(sim));
    if (!rec) return false;
    const dir = rec.x < D.FIELD.ballX ? 1 : -1;
    const toX = clamp(rec.x + dir * 10.5, 3, 50.3);
    sim.motion = {
      id: rec.id, t: 0, dur: 1.35,
      from: { x: rec.sx0, y: rec.sy0 },
      to: { x: toX, y: rec.sy0 + 0.15 },
      man: isManCoverage(sim),
      defender: null,
      traveled: false,
      bumped: false,
    };
    const md = manOn(sim, rec);
    if (md) { sim.motion.defender = md.id; sim.motion.defFrom = { x: md.x, y: md.y }; }
    rec.motioning = true;
    return true;
  }

  function posOnPath(m, u) {
    const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    return { x: m.from.x + (m.to.x - m.from.x) * e, y: m.from.y + (m.to.y - m.from.y) * e };
  }

  function tick(sim, dt) {
    if (!sim || !sim.motion || sim.phase !== 'presnap') return sim && sim.motion;
    const m = sim.motion;
    m.t = Math.min(m.dur, m.t + dt);
    const u = m.t / m.dur;
    const rec = sim.offense.find((p) => p.id === m.id);
    if (!rec) return m;
    const p = posOnPath(m, u);
    rec.x = p.x; rec.y = p.y;
    rec.sx0 = p.x; rec.sy0 = p.y;
    if (m.man && m.defender) {
      const d = sim.defense.find((x) => x.id === m.defender);
      if (d) {
        const off = m.defFrom || { x: d.x, y: d.y };
        d.x = p.x + (off.x - m.from.x);
        d.y = Math.max(0.8, p.y + (off.y - m.from.y));
        d.sx = d.x; d.sy = d.y;
        m.traveled = Math.abs(p.x - m.from.x) > 4 && Math.abs(d.x - p.x) < 3.6;
      }
    } else {
      // Zone: nearest underneath defender bumps inside a step, then the next zone player takes the new side.
      const zone = (sim.defense || []).filter((d) => d.job && d.job.type !== 'rush' && d.job.type !== 'blitz' && d.job.type !== 'man');
      let near = null, bd = 99;
      zone.forEach((d) => { const dd = Math.hypot(d.x - m.from.x, d.y - m.from.y); if (dd < bd) { bd = dd; near = d; } });
      if (near && u < 0.45) {
        near.x += (p.x > near.x ? 0.35 : -0.35) * dt * 8;
        m.bumped = true;
      }
      if (u > 0.55) m.bumped = true;
      m.traveled = false;
    }
    if (m.t >= m.dur) {
      rec.motioning = false;
      rec.posAt = rec.basePosAt || rec.posAt;
      rec.sx0 = rec.x; rec.sy0 = rec.y;
      if (m.defender) { const d = sim.defense.find((x) => x.id === m.defender); if (d) { d.sx0 = d.x; d.sy0 = d.y; } }
      m.done = true;
    }
    return m;
  }

  function tell(sim) {
    const m = sim && sim.motion;
    if (!m || !m.done) return null;
    if (m.man || m.traveled) return { kind: 'man', text: 'Motion: a defender traveled with him — man coverage.' };
    return { kind: 'zone', text: 'Motion: defenders bumped and passed him off — zone coverage.' };
  }

  const api = { start, tick, tell, isManCoverage, manOn, defaultMover };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBMotion = api;
})(typeof window !== 'undefined' ? window : globalThis);
