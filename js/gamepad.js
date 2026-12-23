/**
 * gamepad.js — HTML5 Gamepad API for Pocket IQ (Xbox / PlayStation / standard Bluetooth).
 * Plug-and-play: poll each frame, expose glyphs, and fire edge-triggered actions.
 * Mapping (Madden-style):
 *   A / Cross     snap (pre-snap) and next rep (post-rep)
 *   Face + RB/R1  throw to receivers 1–5 (tap = touch/lob, hold = bullet)
 *   LT / L2       hold to show route art
 *   Left stick    pass lead + subtle pocket movement
 *   Right stick / D-pad  camera look
 */
(function (root) {
  const DEAD = 0.22;
  const HOLD_MS = 220;
  const XB = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'View', 9: 'Menu', 12: '↑', 13: '↓', 14: '←', 15: '→' };
  const PS = { 0: '✕', 1: '○', 2: '□', 3: '△', 4: 'L1', 5: 'R1', 6: 'L2', 7: 'R2', 8: 'Share', 9: 'Options', 12: '↑', 13: '↓', 14: '←', 15: '→' };
  // Throw slots: A/B/X/Y/RB  (Cross/Circle/Square/Triangle/R1)
  const THROW_BTNS = [0, 1, 2, 3, 5];

  const state = {
    connected: false, id: '', family: 'xbox', index: -1,
    buttons: {}, axes: [0, 0, 0, 0],
    hold: {}, downAt: {},
    lt: false, snapEdge: false, nextEdge: false,
    throws: [], lead: { x: 0, y: 0 }, look: { x: 0, y: 0 },
  };

  function familyOf(id) {
    const s = String(id || '').toLowerCase();
    if (/054c|playstation|dualshock|dualsense|sony/.test(s)) return 'ps';
    return 'xbox';
  }
  function glyph(btn) {
    const map = state.family === 'ps' ? PS : XB;
    return map[btn] || String(btn);
  }
  function throwGlyph(slot) { return glyph(THROW_BTNS[slot] != null ? THROW_BTNS[slot] : slot); }

  function pressed(gp, i) {
    const b = gp.buttons[i]; if (!b) return false;
    return typeof b === 'object' ? (b.pressed || b.value > 0.45) : !!b;
  }
  function value(gp, i) {
    const b = gp.buttons[i]; if (!b) return 0;
    return typeof b === 'object' ? (b.value || (b.pressed ? 1 : 0)) : (b ? 1 : 0);
  }
  function axis(gp, i) {
    const v = gp.axes[i] || 0; return Math.abs(v) < DEAD ? 0 : v;
  }

  function pickPad() {
    if (typeof api._pads === 'function') {
      const mocked = api._pads() || [];
      for (let i = 0; i < mocked.length; i++) if (mocked[i] && mocked[i].connected !== false) return mocked[i];
      return null;
    }
    const nav = (typeof navigator !== 'undefined') ? navigator : (root.navigator || null);
    const list = (nav && nav.getGamepads) ? nav.getGamepads() : [];
    for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected !== false) return list[i];
    return null;
  }

  function poll(now) {
    now = now || (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const gp = pickPad();
    state.snapEdge = false; state.nextEdge = false; state.throws = [];
    if (!gp) {
      if (state.connected) { state.connected = false; state.id = ''; state.index = -1; }
      state.lt = false; state.lead = { x: 0, y: 0 }; state.look = { x: 0, y: 0 };
      return state;
    }
    if (!state.connected || state.index !== gp.index || state.id !== (gp.id || '')) {
      state.connected = true; state.index = gp.index; state.id = gp.id || '';
      state.family = familyOf(state.id);
    }
    const prev = state.buttons;
    const cur = {};
    for (let i = 0; i < (gp.buttons || []).length; i++) cur[i] = pressed(gp, i);
    state.buttons = cur;
    state.axes = [axis(gp, 0), axis(gp, 1), axis(gp, 2), axis(gp, 3)];
    state.lt = value(gp, 6) > 0.35 || !!cur[6];
    state.lead = { x: state.axes[0], y: -state.axes[1] };
    state.look = { x: state.axes[2] || ((cur[15] ? 1 : 0) - (cur[14] ? 1 : 0)), y: state.axes[3] || ((cur[13] ? 1 : 0) - (cur[12] ? 1 : 0)) };

    const edge = (i) => !!cur[i] && !prev[i];
    const release = (i) => !cur[i] && !!prev[i];
    if (edge(0)) { state.downAt[0] = now; }
    if (release(0) || (cur[0] && !state._aHeld)) {
      // A/Cross is snap/next on press (edge), not a throw, unless live — handled by caller via snapEdge.
    }
    if (edge(0)) { state.snapEdge = true; state.nextEdge = true; }

    THROW_BTNS.forEach((btn, slot) => {
      if (edge(btn) && btn !== 0) state.downAt[btn] = now;
      if (btn === 0) {
        // A/Cross throws slot 0 only while live; caller decides using phase.
        if (edge(0)) state.downAt[0] = now;
        if (release(0)) {
          const held = now - (state.downAt[0] || now);
          state.throws.push({ slot: 0, type: held >= HOLD_MS ? 'bullet' : 'touch', held });
        }
      } else if (release(btn)) {
        const held = now - (state.downAt[btn] || now);
        state.throws.push({ slot, type: held >= HOLD_MS ? 'bullet' : 'touch', held });
      }
    });
    state._aHeld = !!cur[0];
    return state;
  }

  function status() {
    return {
      connected: state.connected, id: state.id, family: state.family, index: state.index,
      glyphs: THROW_BTNS.map((_, i) => throwGlyph(i)),
      snap: glyph(0), routes: glyph(6), next: glyph(0),
    };
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('gamepadconnected', (e) => {
      state.connected = true; state.index = e.gamepad.index; state.id = e.gamepad.id || '';
      state.family = familyOf(state.id);
    });
    window.addEventListener('gamepaddisconnected', (e) => {
      if (state.index === e.gamepad.index) { state.connected = false; state.index = -1; }
    });
  }

  const api = { poll, status, glyph, throwGlyph, familyOf, THROW_BTNS, HOLD_MS, state, _pads: null };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QBPad = api;
})(typeof window !== 'undefined' ? window : globalThis);
