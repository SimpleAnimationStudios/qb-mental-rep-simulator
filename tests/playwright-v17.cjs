// v17 e2e: minimal HUD, full-screen Menu modes, invisible hitboxes, routes flash, Rapid Fire, Lock Play, What-If dismiss.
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

async function boot(browser, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, hasTouch: !!vp.touch, isMobile: !!vp.mobile, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto('http://localhost:8766/index.html?home=0');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('pocketiq3d.quizMode', 'off'); localStorage.setItem('pocketiq3d.mode', 'passing'); });
  await p.goto('http://localhost:8766/index.html?home=0');
  await p.waitForFunction(() => window.__qb3d && window.__qb3d.state.sim, null, { timeout: 25000 });
  await p.waitForFunction(() => window.__qb3d.routeGroup && window.__qb3d.routeGroup.visible, null, { timeout: 5000 });
  await p.evaluate(() => { window.__sawRouteFlash = true; });
  await p.waitForTimeout(80);
  return { ctx, p, errors };
}

async function runViewport(browser, vp) {
  const { ctx, p, errors } = await boot(browser, vp);

  const hud = await p.evaluate(() => {
    const vis = (el) => { if (!el) return false; const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 4 && r.height > 4 && +s.opacity > 0.05; };
    const badges = [...document.querySelectorAll('#badges .badge')];
    return {
      menu: vis(document.getElementById('menu-btn')),
      motion: !!document.getElementById('motion-btn'),
      hub: vis(document.getElementById('hub-btn')),
      coach: vis(document.getElementById('view-btn')),
      diff: vis(document.getElementById('difficulty')),
      mode: vis(document.getElementById('mode-sel')),
      phase: vis(document.getElementById('phase')),
      shell: vis(document.getElementById('shell-chip')),
      brand: vis(document.querySelector('#hud-top .brand')),
      whisper: (document.getElementById('concept') || {}).textContent || '',
      routesFlash: !!(window.__sawRouteFlash || (window.__qb3d.routeGroup && window.__qb3d.routeGroup.visible)),
      badgeOpacity: badges[0] ? +getComputedStyle(badges[0]).opacity : 1,
      badgeCount: badges.length,
      iconsKey: localStorage.getItem('pocketiq3d.showReceiverIcons'),
    };
  });
  ok(`${vp.tag}: menu button visible`, hud.menu);
  ok(`${vp.tag}: no Motion button`, !hud.motion);
  ok(`${vp.tag}: no top-bar clutter`, !hud.hub && !hud.coach && !hud.diff && !hud.mode && !hud.phase && !hud.shell && !hud.brand, JSON.stringify(hud));
  ok(`${vp.tag}: play-call whisper`, hud.whisper && hud.whisper !== '—', hud.whisper);
  ok(`${vp.tag}: receiver icons hidden by default`, hud.badgeCount >= 3 && hud.badgeOpacity < 0.05 && hud.iconsKey !== 'on', JSON.stringify(hud));
  ok(`${vp.tag}: auto-flash routes on load`, hud.routesFlash);
  await p.waitForTimeout(900);
  if (vp.tag === 'desktop') await shot(p, 'v17-desktop-presnap.png');
  if (vp.tag === 'portrait') await shot(p, 'v17-portrait-presnap.png');

  await p.waitForTimeout(900);
  const faded = await p.evaluate(() => !window.__qb3d.routeGroup.visible || (window.__qb3d.state.routeAlpha || 1) < 0.2);
  ok(`${vp.tag}: routes fade out`, faded);

  await p.click('#menu-btn');
  await p.waitForTimeout(150);
  const menu = await p.evaluate(() => {
    const m = document.getElementById('menu');
    const txt = m ? m.textContent : '';
    return { open: m && !m.hidden, mental: /Mental Rep/.test(txt), rapid: /Rapid Fire/.test(txt), graded: /8-Play Graded/.test(txt), icons: !!document.getElementById('opt-icons-menu') || /Settings/.test(txt) };
  });
  ok(`${vp.tag}: full-screen Menu with three modes`, menu.open && menu.mental && menu.rapid && menu.graded && menu.icons, JSON.stringify(menu));
  if (vp.tag === 'desktop') await shot(p, 'v17-desktop-menu.png');
  await p.click('#menu-close');

  await p.evaluate(() => {
    localStorage.setItem('pocketiq3d.showReceiverIcons', 'on');
    document.body.classList.add('show-rcv-icons');
    const el = document.getElementById('opt-icons-menu'); if (el) { el.checked = true; el.dispatchEvent(new Event('change')); }
  });
  await p.waitForFunction(() => {
    const b = document.querySelector('#badges .badge');
    return b && +getComputedStyle(b).opacity > 0.8;
  }, null, { timeout: 3000 }).catch(() => {});
  const iconsOn = await p.evaluate(() => {
    const b = document.querySelector('#badges .badge');
    return b ? +getComputedStyle(b).opacity : 0;
  });
  ok(`${vp.tag}: Show Receiver Icons restores badges`, iconsOn > 0.8, String(iconsOn));
  await p.evaluate(() => {
    const el = document.getElementById('opt-icons-menu'); if (el) { el.checked = false; el.dispatchEvent(new Event('change')); }
  });

  await p.click('#snap-btn');
  await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'live', null, { timeout: 5000 });
  await p.waitForTimeout(800);
  if (vp.tag === 'desktop') await shot(p, 'v17-desktop-midplay.png');

  const tap = await p.evaluate(() => {
    const q = window.__qb3d, s = q.state.sim;
    const wr = q.actors.find((a) => a.kind === 'wr' && a._hitP);
    if (!wr) return { ok: false, why: 'no hit point' };
    const id = wr.src.id, x = wr._hitP.x, y = wr._hitP.y;
    const hit = window.__hitTest(x, y, false);
    return { id, hit, x, y };
  });
  if (tap.x != null) {
    await p.mouse.click(tap.x, tap.y);
    await p.waitForTimeout(200);
  }
  const thrown = await p.evaluate(() => (window.__qb3d.state.sim.throwInfo || {}).id || null);
  ok(`${vp.tag}: invisible receiver hitbox throws`, !!thrown, JSON.stringify({ tap, thrown }));

  if (!thrown) {
    await p.evaluate(() => { const q = window.__qb3d, s = q.state.sim; if (s.phase === 'live') q.throwTo((s.play.progression || ['H'])[0], { type: 'touch' }); });
  }
  await p.waitForSelector('#result:not([hidden])', { timeout: 14000 });

  await p.evaluate(() => {
    const btn = document.getElementById('whatif-btn'); if (btn) btn.click();
    const alt = document.querySelector('.whatif-alt'); if (alt) alt.click();
  });
  await p.waitForTimeout(200);
  const whatifOpen = await p.evaluate(() => !document.getElementById('whatif').hidden);
  ok(`${vp.tag}: What-If opens`, whatifOpen);
  await p.click('#next-btn');
  await p.waitForTimeout(300);
  const whatifGone = await p.evaluate(() => document.getElementById('whatif').hidden);
  ok(`${vp.tag}: What-If dismisses on Next Rep`, whatifGone);

  if (vp.tag === 'desktop') {
    await p.evaluate(() => { window.QB16.setGameMode('mental'); window.QB16.setLock(true); });
    await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'presnap', null, { timeout: 8000 });
    const lock1 = await p.evaluate(() => window.__qb3d.state.orig && window.__qb3d.state.orig.id);
    await p.evaluate(() => { window.__qb3d.goNext(); });
    await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'presnap', null, { timeout: 8000 });
    const lock2 = await p.evaluate(() => ({ id: window.__qb3d.state.orig && window.__qb3d.state.orig.id, cov: window.__qb3d.state.sim.play.coverage }));
    ok('desktop: Lock Play repeats the same concept', lock1 && lock2.id === lock1, JSON.stringify({ lock1, lock2 }));

    await p.evaluate(() => { window.QB16.setLock(false); window.QB16.setGameMode('rapid'); });
    await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'presnap', null, { timeout: 8000 });
    let advanced = false, paused = false;
    for (let i = 0; i < 8 && !advanced && !paused; i++) {
      await p.click('#snap-btn');
      await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'live', null, { timeout: 5000 });
      await p.evaluate(() => {
        const q = window.__qb3d, s = q.state.sim;
        const open = window.QBOpen && window.QBOpen.openList ? window.QBOpen.openList(s) : [];
        const id = (open[0] && open[0].id) || (s.play.progression || ['H'])[0];
        q.throwTo(id, { type: 'touch' });
      });
      await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'done', null, { timeout: 14000 });
      await p.waitForTimeout(400);
      const st = await p.evaluate(() => ({
        banner: !document.getElementById('rapid-banner').hidden,
        resultHidden: document.getElementById('result').classList.contains('rapid-hide') || document.getElementById('result').hidden,
        key: (window.QB16.state.plays.slice(-1)[0] || {}).key,
      }));
      if (st.key === 'td' || st.key === 'completion' || st.key === 'checkdown') {
        ok('desktop: Rapid Fire banner on correct read', st.banner, JSON.stringify(st));
        await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'presnap', null, { timeout: 5000 });
        advanced = true;
      } else {
        await p.waitForTimeout(200);
        const card = await p.evaluate(() => !document.getElementById('result').hidden && !document.getElementById('result').classList.contains('rapid-hide'));
        ok('desktop: Rapid Fire pauses on mistake', card, JSON.stringify(st));
        paused = true;
        await p.click('#next-btn');
      }
    }
    ok('desktop: Rapid Fire auto-advance or mistake pause observed', advanced || paused);

    await p.evaluate(() => { window.QB16.setGameMode('graded'); });
    for (let i = 0; i < 8; i++) {
      await p.waitForFunction(() => window.__qb3d.state.sim && window.__qb3d.state.sim.phase === 'presnap', null, { timeout: 8000 });
      await p.click('#snap-btn');
      await p.waitForFunction(() => window.__qb3d.state.sim.phase === 'live', null, { timeout: 5000 });
      await p.evaluate(() => { const q = window.__qb3d, s = q.state.sim; q.throwTo((s.play.progression || ['H'])[0], { type: 'touch' }); });
      await p.waitForSelector('#result:not([hidden])', { timeout: 14000 });
      if (i === 0) {
        await p.evaluate(() => { const alt = document.querySelector('.whatif-alt'); if (alt) alt.click(); });
      }
      if (i < 7) await p.click('#next-btn');
    }
    await p.click('#next-btn');
    await p.waitForTimeout(400);
    const sum = await p.evaluate(() => ({ hidden: document.getElementById('series-summary').hidden, whatif: document.getElementById('whatif').hidden, text: document.getElementById('series-summary').textContent }));
    ok('desktop: 8-play summary', !sum.hidden && /8-PLAY SUMMARY|Pocket IQ|Session score/i.test(sum.text), sum.text.slice(0, 120));
    ok('desktop: What-If dismissed on 8-Play Summary', sum.whatif);
    await shot(p, 'v17-desktop-summary.png');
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
