/**
 * audio.js — zero-asset Web Audio cues for QB mental reps.
 * Initialized on the first user gesture. Mute is stored in localStorage.
 */
(function (root) {
  const KEY = 'pocketiq3d.audioMute';
  let ctx = null, master = null, hum = null, humGain = null, unlocked = false;

  const muted = () => {
    try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; }
  };
  function setMute(on) {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
    if (master) master.gain.value = on ? 0 : 0.22;
    if (on) stopHum();
  }

  function unlock() {
    if (unlocked && ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted() ? 0 : 0.22;
    master.connect(ctx.destination);
    unlocked = true;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function envGain(dur, peak) {
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(master);
    return g;
  }

  function tone(freq, dur, type, peak) {
    if (!unlock() || muted()) return;
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.value = freq;
    o.connect(envGain(dur, peak || 0.5));
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  }

  function noiseBurst(dur, peak, hp) {
    if (!unlock() || muted()) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = hp ? 'highpass' : 'lowpass';
    f.frequency.value = hp || 900;
    src.connect(f); f.connect(envGain(dur, peak || 0.35));
    src.start();
  }

  function snap() { noiseBurst(0.09, 0.55, 180); tone(92, 0.08, 'sine', 0.35); }
  function release() {
    if (!unlock() || muted()) return;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const t = ctx.currentTime;
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(980, t + 0.09);
    o.connect(envGain(0.12, 0.28));
    o.start(); o.stop(t + 0.14);
    noiseBurst(0.07, 0.18, 1800);
  }
  function confirm() { tone(660, 0.09, 'sine', 0.4); setTimeout(() => tone(880, 0.12, 'sine', 0.35), 70); }
  function thud() { tone(78, 0.18, 'triangle', 0.55); noiseBurst(0.14, 0.4, 220); }

  function startHum() {
    if (!unlock() || muted() || hum) return;
    hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 62;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 180;
    humGain = ctx.createGain();
    humGain.gain.value = 0.0001;
    hum.connect(f); f.connect(humGain); humGain.connect(master);
    hum.start();
    hum._filter = f;
  }
  function setPressure(level) {
    const p = Math.max(0, Math.min(1, level || 0));
    if (p < 0.08) { stopHum(); return; }
    startHum();
    if (!humGain) return;
    const t = ctx.currentTime;
    humGain.gain.setTargetAtTime(0.02 + p * 0.16, t, 0.08);
    if (hum._filter) hum._filter.frequency.setTargetAtTime(140 + p * 420, t, 0.1);
    hum.frequency.setTargetAtTime(58 + p * 28, t, 0.1);
  }
  function stopHum() {
    if (humGain && ctx) {
      try { humGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); } catch (e) {}
    }
    const h = hum; hum = null; humGain = null;
    if (h) setTimeout(() => { try { h.stop(); } catch (e) {} }, 180);
  }

  const api = { unlock, muted, setMute, snap, release, confirm, thud, setPressure, stopHum, KEY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBAudio = api;
})(typeof window !== 'undefined' ? window : globalThis);
