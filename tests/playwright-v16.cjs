// v16 e2e: desktop + portrait + landscape, HUD, 8-play summary, What-If, Hub, builder.
const { chromium } = require(process.env.PW || '/tmp/pwt/node_modules/playwright');
const fs = require('fs');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const ART = fs.existsSync('/opt/cursor/artifacts') ? '/opt/cursor/artifacts' : 'screenshots';
fs.mkdirSync('screenshots', { recursive: true });
fs.mkdirSync(ART, { recursive: true });
let fails = 0;
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); if (!c) fails++; };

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
  await p.waitForTimeout(600);

  const pre = await p.evaluate(() => {
    const vis = (el) => { if (!el) return false; const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 8 && r.height > 8; };
    return {
      quiz: localStorage.getItem('pocketiq3d.quizMode'),
      just: document.getElementById('presnap').classList.contains('just-read'),
      snap: vis(document.getElementById('snap-btn')),
      routes: vis(document.getElementById('routes-btn')),
      motion: !!document.getElementById('motion-btn'),
      stadium: window.__stadium && window.__stadium(),
    };
  });
  ok(`${vp.tag}: quiz off / mental reps`, pre.quiz === 'off' && pre.just);
  ok(`${vp.tag}: SNAP + ROUTES`, pre.snap && pre.routes);
  ok(`${vp.tag}: flagship stadium`, pre.stadium === 'flagship', pre.stadium);
  await shot(p, `v16-${vp.tag}-presnap.png`);

  await p.evaluate(() => { if (window.QB16) window.QB16.sendMotion(); });
  await p.waitForTimeout(400);
  await p.click('#snap-btn');
  await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'live', null, { timeout: 5000 });
  await p.waitForTimeout(700);
  await shot(p, `v16-${vp.tag}-midplay.png`);

  await p.evaluate(() => {
    const q = window.__qb3d, s = q.state.sim;
    q.throwTo((s.play.progression || ['H'])[0], { type: 'touch' });
  });
  await p.waitForSelector('#result:not([hidden])', { timeout: 14000 });
  await p.waitForTimeout(400);
  await shot(p, `v16-${vp.tag}-postrep.png`);

  const whatif = await p.evaluate(() => {
    const btn = document.getElementById('whatif-btn'); if (btn) btn.click();
    const alts = [...document.querySelectorAll('.whatif-alt')];
    if (alts[0]) alts[0].click();
    return { n: alts.length, panel: !document.getElementById('whatif').hidden, text: (document.getElementById('whatif') || {}).textContent || '' };
  });
  ok(`${vp.tag}: What-If alternate receivers`, whatif.n >= 1, JSON.stringify(whatif));
  await shot(p, `v16-${vp.tag}-whatif.png`);

  await p.evaluate(() => { if (window.QB16) window.QB16.openHub('lab'); });
  await p.waitForTimeout(200);
  const hub = await p.evaluate(() => ({ open: !document.getElementById('hub-drawer').hidden, body: document.getElementById('hub-body').textContent.slice(0, 80) }));
  ok(`${vp.tag}: Training Hub opens`, hub.open && hub.body.length > 10, JSON.stringify(hub));
  await shot(p, `v16-${vp.tag}-qblab.png`);
  await p.click('#hub-tabs [data-hub="book"]');
  await p.waitForTimeout(150);
  await shot(p, `v16-${vp.tag}-playbook.png`);
  await p.click('#hub-tabs [data-hub="build"]');
  await p.waitForTimeout(150);
  const build = await p.evaluate(() => document.getElementById('hub-body').textContent);
  ok(`${vp.tag}: custom builder present`, /template|Duplicate|Save/i.test(build), build.slice(0, 80));
  await shot(p, `v16-${vp.tag}-builder.png`);
  await p.click('#hub-close');

  if (vp.tag === 'desktop') {
    await p.evaluate(() => { window.QB16.startSeries({ practice: false, mode: 'random' }); });
    for (let i = 0; i < 8; i++) {
      await p.waitForFunction(() => window.__qb3d.state.sim && window.__qb3d.state.sim.phase === 'presnap', null, { timeout: 8000 });
      const bug = await p.evaluate(() => document.getElementById('scorebug').textContent);
      ok(`desktop: scorebug play ${i + 1}`, new RegExp('PLAY ' + (i + 1) + '/8').test(bug), bug);
      await p.click('#snap-btn');
      await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'live', null, { timeout: 5000 });
      await p.evaluate(() => { const q = window.__qb3d, s = q.state.sim; q.throwTo((s.play.progression || ['H'])[0], { type: 'touch' }); });
      await p.waitForSelector('#result:not([hidden])', { timeout: 14000 });
      if (i < 7) await p.click('#next-btn');
    }
    await p.click('#next-btn');
    await p.waitForTimeout(400);
    const sum = await p.evaluate(() => ({ hidden: document.getElementById('series-summary').hidden, text: document.getElementById('series-summary').textContent }));
    ok('desktop: 8-play summary', !sum.hidden && /8-PLAY SUMMARY|Pocket IQ|Session score/i.test(sum.text), sum.text.slice(0, 120));
    await shot(p, 'v16-desktop-summary.png');
  }

  ok(`${vp.tag}: zero console/runtime errors`, errors.length === 0, errors.slice(0, 5).join(' | '));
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
