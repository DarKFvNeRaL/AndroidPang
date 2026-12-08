// Start-up and stage-load timing with a 4x CPU slowdown (no GPU in the
// sandbox, so this measures main-thread work only).
// usage: node tests/opt-perf.mjs <index.html> [runs]
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const entry = process.argv[2], runs = Number(process.argv[3] || 3);
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN,
  args: ['--allow-file-access-from-files', '--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
const rows = [];
try {
  for (let r = 0; r < runs; r++) {
    const ctx = await browser.newContext({viewport: {width: 800, height: 360}, deviceScaleFactor: 3});
    await ctx.addInitScript(() => {
      window.__long = [];
      try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({type: 'longtask', buffered: true}); } catch {}
      window.__lcp = 0;
      try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({type: 'largest-contentful-paint', buffered: true}); } catch {}
      try { localStorage.setItem('pop-panic-sound', 'off'); } catch {}
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(resolve(entry)).href, {waitUntil: 'load', timeout: 300000});
    // Title is "fully shown" once every title animation's first frame is decoded.
    const boot = await page.evaluate(async () => {
      const urls = new Set();
      for (const el of document.querySelectorAll('.menu-mascot,.menu-dogs i,.menu-dogs b,.coastal-art,.scenery')) {
        for (const pseudo of [null, '::before', '::after']) {
          const bg = getComputedStyle(el, pseudo).backgroundImage || '';
          for (const m of bg.matchAll(/url\("?([^")]+)"?\)/g)) urls.add(m[1]);
        }
      }
      await Promise.all([...urls].map(u => { const i = new Image(); i.src = u; return i.decode().catch(() => {}); }));
      const n = performance.getEntriesByType('navigation')[0];
      const paint = Object.fromEntries(performance.getEntriesByType('paint').map(e => [e.name, Math.round(e.startTime)]));
      const long = window.__long.reduce((a, [, d]) => a + d, 0);
      return {fcp: paint['first-contentful-paint'], dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), titleImagesReady: Math.round(performance.now()), bootLongTaskMs: Math.round(long), titleUrls: urls.size};
    });
    await page.waitForTimeout(1500);
    // Stage load: press start, record every frame gap for 9 s
    // (briefing -> countdown -> first seconds of play).
    const stageLoad = await page.evaluate(async () => {
      window.__long.length = 0;
      const gaps = []; let prev = performance.now(), stop = false;
      const tick = t => { gaps.push(t - prev); prev = t; if (!stop) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      document.getElementById('action').click();
      await new Promise(r => setTimeout(r, 9000));
      stop = true;
      const long = window.__long.filter(([s]) => s > 0);
      const sorted = [...gaps].sort((a, b) => b - a);
      return {frames: gaps.length, worstFrameMs: Math.round(sorted[0]), worst5: sorted.slice(0, 5).map(Math.round), over50ms: gaps.filter(g => g > 50).length, longTaskMs: Math.round(long.reduce((a, [, d]) => a + d, 0)), mode: document.body.dataset.mode};
    });
    rows.push({boot, stageLoad, errors: errors.length});
    console.log(JSON.stringify({run: r, boot, stageLoad, errors}));
    await ctx.close();
  }
} finally { await browser.close(); }
const med = f => { const v = rows.map(f).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
console.log('MEDIAN', JSON.stringify({fcp: med(r => r.boot.fcp), dcl: med(r => r.boot.dcl), titleImagesReady: med(r => r.boot.titleImagesReady), bootLongTaskMs: med(r => r.boot.bootLongTaskMs), stageWorstFrame: med(r => r.stageLoad.worstFrameMs), stageOver50: med(r => r.stageLoad.over50ms), stageLongTaskMs: med(r => r.stageLoad.longTaskMs)}));
