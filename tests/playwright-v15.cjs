// v15: mental-rep loop, HUD, grading card, desktop + mobile, screenshots.
const { chromium } = require(process.env.PW || '/tmp/pwt/node_modules/playwright');
const fs = require('fs');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const ART = fs.existsSync('/opt/cursor/artifacts') ? '/opt/cursor/artifacts' : 'screenshots';
fs.mkdirSync('screenshots', { recursive: true });
fs.mkdirSync(ART, { recursive: true });
let fails = 0;
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); if (!c) fails++; };

function overlap(a, b) {
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
}

async function shot(p, name) {
  const a = `screenshots/${name}`;
  await p.screenshot({ path: a, fullPage: false });
  try { fs.copyFileSync(a, `${ART}/${name}`); } catch (e) {}
}

async function runViewport(browser, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: !!vp.touch, isMobile: !!vp.mobile, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto('http://localhost:8766/index.html?home=0');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('pocketiq3d.quizMode', 'off'); localStorage.setItem('pocketiq3d.mode', 'passing'); });
  await p.goto('http://localhost:8766/index.html?home=0');
  await p.waitForFunction(() => window.__qb3d && window.__qb3d.state.sim, null, { timeout: 25000 });
  await p.waitForTimeout(500);

  const pre = await p.evaluate(() => {
    const cov = document.getElementById('b-cov'), snap = document.getElementById('snap-btn');
    const vis = (el) => { if (!el) return false; const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 8 && r.height > 8; };
    return {
      quiz: localStorage.getItem('pocketiq3d.quizMode'),
      gt: window.__gameType && window.__gameType(),
      just: document.getElementById('presnap').classList.contains('just-read'),
      covVisible: vis(cov),
      snapVisible: vis(snap),
      routes: vis(document.getElementById('routes-btn')),
      phase: window.__qb3d.state.sim.phase,
    };
  });
  ok(`${vp.tag}: quiz off by default`, pre.quiz === 'off' && pre.gt === 'read', JSON.stringify(pre));
  ok(`${vp.tag}: prediction bubbles hidden`, pre.just && !pre.covVisible, JSON.stringify(pre));
  ok(`${vp.tag}: SNAP + ROUTES visible`, pre.snapVisible && pre.routes);
  ok(`${vp.tag}: starts pre-snap`, pre.phase === 'presnap');

  const boxes = await p.evaluate(() => {
    const ids = ['hud-top', 'snap-btn', 'routes-btn', 'phase'];
    return Object.fromEntries(ids.map((id) => {
      const el = document.getElementById(id); if (!el) return [id, null];
      const r = el.getBoundingClientRect();
      return [id, { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height }];
    }));
  });
  if (boxes['snap-btn'] && boxes['routes-btn']) ok(`${vp.tag}: SNAP vs ROUTES no overlap`, !overlap(boxes['snap-btn'], boxes['routes-btn']), JSON.stringify({ snap: boxes['snap-btn'], routes: boxes['routes-btn'] }));
  if (boxes['hud-top'] && boxes['snap-btn']) ok(`${vp.tag}: HUD vs SNAP no overlap`, !overlap(boxes['hud-top'], boxes['snap-btn']));

  await shot(p, `v15-${vp.tag}-presnap.png`);

  await p.keyboard.down('KeyR');
  await p.waitForTimeout(200);
  const routesOn = await p.evaluate(() => window.__qb3d.routeGroup.visible);
  ok(`${vp.tag}: hold R shows routes`, routesOn);
  await p.keyboard.up('KeyR');

  await p.click('#snap-btn');
  await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'live', null, { timeout: 5000 });
  await p.waitForTimeout(700);
  const live = await p.evaluate(() => {
    const badges = [...document.querySelectorAll('#badges .badge')];
    return { phase: window.__qb3d.state.sim.phase, badges: badges.length, icons: badges.filter((b) => b.querySelector('.n')).length };
  });
  ok(`${vp.tag}: snapped without forms`, live.phase === 'live');
  ok(`${vp.tag}: receiver icons present`, live.badges >= 3, live.badges);
  await shot(p, `v15-${vp.tag}-midplay.png`);

  await p.evaluate(() => {
    const q = window.__qb3d, s = q.state.sim;
    const id = (s.play.progression || ['H'])[0];
    q.throwTo(id, { type: 'touch' });
  });
  await p.waitForSelector('#result:not([hidden])', { timeout: 14000 });
  await p.waitForTimeout(400);
  const post = await p.evaluate(() => ({
    outcome: document.getElementById('res-outcome').textContent,
    why: (document.getElementById('res-why') || {}).textContent || '',
    next: !!document.getElementById('next-btn'),
    secs: [...document.querySelectorAll('#res-sections .sec h4')].map((e) => e.textContent),
  }));
  ok(`${vp.tag}: post-rep card`, !!post.outcome && post.next, JSON.stringify(post));
  await shot(p, `v15-${vp.tag}-postrep.png`);

  await p.click('#next-btn');
  await p.waitForFunction(() => window.__qb3d.state.sim && window.__qb3d.state.sim.phase === 'presnap', null, { timeout: 8000 });
  ok(`${vp.tag}: instant next rep`, true);

  const pad = await p.evaluate(() => {
    const P = window.QBPad; if (!P) return { missing: true };
    const st = P.status();
    P.poll();
    return { missing: false, connected: st.connected, glyphs: st.glyphs, familyOf: P.familyOf('DualSense') };
  });
  ok(`${vp.tag}: gamepad module present`, !pad.missing && pad.familyOf === 'ps', JSON.stringify(pad));

  ok(`${vp.tag}: zero console/runtime errors`, errors.length === 0, errors.slice(0, 4).join(' | '));
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ args: ARGS });
  await runViewport(b, { tag: 'desktop', w: 1280, h: 800 });
  await runViewport(b, { tag: 'portrait', w: 390, h: 844, touch: true, mobile: true });
  await runViewport(b, { tag: 'landscape', w: 844, h: 390, touch: true, mobile: true });
  await b.close();
  console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
