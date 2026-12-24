// v18 e2e: three redesigned screens, wristband, clean HUD, key-defender replay, heatmap.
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

async function boot(browser, vp, home) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: !!vp.touch, isMobile: !!vp.mobile, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const q = home ? '?home=1' : '?home=0';
  await p.goto('http://localhost:8766/index.html' + q);
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('pocketiq3d.quizMode', 'off'); localStorage.setItem('pocketiq3d.mode', 'passing'); });
  await p.goto('http://localhost:8766/index.html' + q);
  await p.waitForFunction(() => window.__qb3d && window.QB18, null, { timeout: 25000 });
  return { ctx, p, errors };
}

(async () => {
  const b = await chromium.launch({ args: ARGS });

  // Launch menu desktop + portrait
  for (const vp of [{ tag: 'desktop', w: 1280, h: 800 }, { tag: 'portrait', w: 390, h: 844, touch: true, mobile: true }]) {
    const { ctx, p, errors } = await boot(b, vp, true);
    await p.waitForSelector('#pi-home:not([hidden]) .piq-hero', { timeout: 8000 });
    const launch = await p.evaluate(() => document.getElementById('pi-home').textContent);
    ok(`${vp.tag}: launch menu has Play Now modes`, /Mental Rep/.test(launch) && /Rapid Fire/.test(launch) && /8-Play Graded/.test(launch) && /Daily Challenge/.test(launch));
    ok(`${vp.tag}: launch menu has no Custom Builder / Coach Export`, !/Custom Builder|Coach Export|Custom plays/.test(launch));
    await shot(p, `v18-${vp.tag}-launch.png`);
    await p.click('#pi-home [data-open="settings"]');
    await p.waitForSelector('#piq-settings:not([hidden])');
    const settings = await p.evaluate(() => {
      const el = document.getElementById('piq-settings');
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + 40));
      return { text: el.textContent, onTop: !!(top && el.contains(top)), z: getComputedStyle(el).zIndex };
    });
    ok(`${vp.tag}: settings has icons, mute, camera`, /Show Receiver Icons/.test(settings.text) && /Audio Mute/.test(settings.text) && /Camera/.test(settings.text) && settings.onTop, JSON.stringify(settings));
    await shot(p, `v18-${vp.tag}-settings.png`);
    ok(`${vp.tag}: launch/settings zero errors`, errors.length === 0, errors.slice(0, 4).join(' | '));
    await ctx.close();
  }

  // Gameplay desktop
  {
    const { ctx, p, errors } = await boot(b, { w: 1280, h: 800 }, false);
    await p.waitForFunction(() => window.__qb3d.state.sim, null, { timeout: 20000 });
    await p.waitForTimeout(200);
    const pre = await p.evaluate(() => {
      const vis = (el) => { if (!el || el.hidden) return false; const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && r.width > 4 && r.height > 4; };
      return {
        wb: vis(document.getElementById('wristband')),
        key: (document.getElementById('wb-key') || {}).textContent || '',
        prog: (document.getElementById('wb-prog') || {}).textContent || '',
        menu: vis(document.getElementById('menu-btn')),
        motion: !!document.getElementById('motion-btn'),
        icons: localStorage.getItem('pocketiq3d.showReceiverIcons'),
      };
    });
    ok('desktop: wristband visible pre-snap', pre.wb && /Key:/.test(pre.key) && pre.prog.length > 2, JSON.stringify(pre));
    ok('desktop: clean HUD, no Motion', pre.menu && !pre.motion);
    await shot(p, 'v18-desktop-presnap.png');

    await p.click('#menu-btn');
    await p.waitForTimeout(120);
    const menu = await p.evaluate(() => document.getElementById('menu').textContent);
    ok('desktop: in-game menu matches launch language', /Mental Rep/.test(menu) && /Daily Challenge/.test(menu) && /Game-Plan Drill/.test(menu));
    ok('desktop: in-game menu has no coach tools', !/Custom Builder|Coach Export/.test(menu));
    await shot(p, 'v18-desktop-menu.png');
    await p.click('#menu-close');

    await p.click('#snap-btn');
    await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'live', null, { timeout: 5000 });
    const hiddenWb = await p.evaluate(() => document.getElementById('wristband').hidden);
    ok('desktop: wristband hides on snap', hiddenWb);
    await p.waitForTimeout(700);
    const mid = await p.evaluate(() => {
      const b = document.querySelector('#badges .badge');
      return { op: b ? +getComputedStyle(b).opacity : 1, motion: !!document.getElementById('motion-btn') };
    });
    ok('desktop: receiver icons invisible mid-play', mid.op < 0.05 && !mid.motion, JSON.stringify(mid));
    await shot(p, 'v18-desktop-midplay.png');

    await p.evaluate(() => { const q = window.__qb3d, s = q.state.sim; q.throwTo((s.play.progression || ['H'])[0], { type: 'touch' }); });
    await p.waitForSelector('#result:not([hidden])', { timeout: 14000 });
    await p.waitForTimeout(400);
    const replay = await p.evaluate(() => ({
      panel: !document.getElementById('key-replay').hidden,
      note: (document.getElementById('kr-note') || {}).textContent || '',
      ring: !!(window.__qb3d.state.keyReplay && window.__qb3d.state.keyDefId),
      score: (document.getElementById('res-scoreline') || {}).textContent || '',
    }));
    ok('desktop: key-defender replay panel', replay.panel && replay.note.length > 8, JSON.stringify(replay));
    ok('desktop: scoreline shows timing', /ideal/.test(replay.score) && /ms/.test(replay.score), replay.score);
    await shot(p, 'v18-desktop-keyreplay.png');

    await p.evaluate(() => { window.QB18.renderProgress(); });
    await p.waitForSelector('#piq-progress:not([hidden])');
    await p.waitForTimeout(150);
    const prog = await p.evaluate(() => document.getElementById('piq-progress').textContent);
    ok('desktop: progress heatmap and fix button', /Heatmap|Coverage/.test(prog) && /Fix My Weakest Read/.test(prog));
    await shot(p, 'v18-desktop-progress.png');
    ok('desktop: gameplay zero errors', errors.length === 0, errors.slice(0, 5).join(' | '));
    await ctx.close();
  }

  // Portrait pre-snap wristband + menu
  {
    const { ctx, p, errors } = await boot(b, { w: 390, h: 844, touch: true, mobile: true }, false);
    await p.waitForFunction(() => window.__qb3d.state.sim, null, { timeout: 20000 });
    await p.waitForTimeout(200);
    await shot(p, 'v18-portrait-presnap.png');
    await p.click('#menu-btn');
    await p.waitForTimeout(120);
    await shot(p, 'v18-portrait-menu.png');
    ok('portrait: zero errors', errors.length === 0, errors.slice(0, 4).join(' | '));
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
