// Gamepad module: family detect, glyphs, poll without a pad, mock connect/throw/hold.
const Pad = require('../js/gamepad.js');
let fails = 0;
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); if (!c) fails++; };

ok('xbox family default', Pad.familyOf('Xbox Wireless Controller') === 'xbox');
ok('ps family DualSense', Pad.familyOf('DualSense Wireless Controller') === 'ps');
ok('ps family 054c', Pad.familyOf('054c:0ce6') === 'ps');
ok('xbox A glyph', Pad.glyph(0) === 'A' || Pad.status().family === 'xbox');

const empty = Pad.poll(0);
ok('poll with no pad is disconnected', empty.connected === false);
ok('status disconnected', Pad.status().connected === false);

// Mock navigator.getGamepads
const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
const pad = { id: 'Xbox Wireless Controller', index: 0, connected: true, buttons, axes: [0, 0, 0, 0] };
Pad._pads = () => [pad];

let s = Pad.poll(1000);
ok('mock xbox connects', s.connected === true && s.family === 'xbox', s.id);
ok('throw glyphs A B X Y RB', Pad.status().glyphs.join(' ') === 'A B X Y RB', Pad.status().glyphs.join(' '));

buttons[6] = { pressed: true, value: 1 };
s = Pad.poll(1010);
ok('LT/L2 held for routes', s.lt === true);

buttons[6] = { pressed: false, value: 0 };
buttons[1] = { pressed: true, value: 1 }; // B
s = Pad.poll(1100);
ok('B press does not throw yet (hold to classify)', s.throws.length === 0);
buttons[1] = { pressed: false, value: 0 };
s = Pad.poll(1180); // 80 ms tap
ok('B tap = touch throw slot 1', s.throws.length === 1 && s.throws[0].slot === 1 && s.throws[0].type === 'touch', JSON.stringify(s.throws));

buttons[2] = { pressed: true, value: 1 }; // X
Pad.poll(2000);
buttons[2] = { pressed: false, value: 0 };
s = Pad.poll(2300); // 300 ms hold
ok('X hold = bullet throw slot 2', s.throws.length === 1 && s.throws[0].slot === 2 && s.throws[0].type === 'bullet', JSON.stringify(s.throws));

pad.id = 'DualSense Wireless Controller';
s = Pad.poll(2400);
ok('switches to PS family', Pad.status().family === 'ps');
ok('PS glyphs Cross Circle Square Triangle R1', Pad.status().glyphs.join(' ') === '✕ ○ □ △ R1', Pad.status().glyphs.join(' '));

pad.axes = [0.8, -0.4, 0.5, 0];
s = Pad.poll(2500);
ok('left stick lead', Math.abs(s.lead.x - 0.8) < 0.01 && s.lead.y > 0.3, JSON.stringify(s.lead));
ok('right stick look', Math.abs(s.look.x - 0.5) < 0.01, JSON.stringify(s.look));

console.log(fails ? `FAILURES: ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);
