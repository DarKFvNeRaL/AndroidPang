// Deterministic replay used to prove an optimisation changes nothing.
// Seeds Math.random, virtualises performance.now/Date.now and drives the
// real requestAnimationFrame loop at exactly 60 Hz with a seeded input
// script. Records a hash of the whole game state every frame and a hash of
// the #game canvas pixels every PIXEL_EVERY frames. Optional: dump those
// frames as raw RGBA (gzip) into a directory for numeric diffs.
//
// usage: node tests/opt-replay.mjs <index.html> <out.json> [dumpDir]
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const [entry, outFile, dumpDir] = process.argv.slice(2);
const PIXEL_EVERY = 60;
const SCENARIOS = [
  {name: 'campaign', low: false, stage: 0, frames: 3600, seed: 11},
  {name: 'stage4', low: false, stage: 3, frames: 1500, seed: 23},
  {name: 'stage7', low: false, stage: 6, frames: 1500, seed: 37},
  {name: 'stage10', low: false, stage: 9, frames: 1500, seed: 41},
  {name: 'low-stage2', low: true, stage: 1, frames: 1500, seed: 53},
];

const init = ({seed, low}) => {
  let s = seed >>> 0;
  Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let vt = 1000;
  window.__vt = {get: () => vt, set: v => { vt = v; }};
  performance.now = () => vt;
  const d0 = 1767225600000; Date.now = () => d0 + vt;
  const queue = [];
  window.requestAnimationFrame = cb => { queue.push(cb); return queue.length; };
  window.cancelAnimationFrame = () => {};
  window.__raf = queue;
  try { localStorage.clear(); localStorage.setItem('pop-panic-low', low ? 'on' : 'off'); localStorage.setItem('pop-panic-sound', 'off'); } catch {}
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ['--allow-file-access-from-files', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const result = {};
try {
  for (const sc of SCENARIOS) {
    const ctx = await browser.newContext({viewport: {width: 800, height: 360}, deviceScaleFactor: 2});
    await ctx.addInitScript(init, sc);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e.message)));
    await page.goto(pathToFileURL(resolve(entry)).href, {waitUntil: 'load'});
    // Let every image, decode and lighting prefetch finish in real time
    // while the game loop is frozen (rAF callbacks are queued, not run).
    await page.evaluate(async () => {
      const imgs = [...document.images];
      for (const im of imgs) if (im.dataset.src && !im.getAttribute('src') && !im.classList.contains('tide')) im.src = im.dataset.src;
      await Promise.all(imgs.filter(im => im.getAttribute('src')).map(im => im.decode().catch(() => {})));
      await warmEnergyAssets();
      await new Promise(r => setTimeout(r, 500));
    });
    const out = await page.evaluate(async ({sc, PIXEL_EVERY, wantPixels}) => {
      const skip = v => v && typeof v === 'object' && (v instanceof Node || v instanceof CanvasRenderingContext2D || v instanceof ImageBitmap || v instanceof WebGLRenderingContext || v instanceof Path2D || v instanceof CanvasGradient || v instanceof CanvasPattern || v instanceof Map || v instanceof Set && false);
      const replacer = (k, v) => skip(v) ? undefined : (typeof v === 'number' ? (Number.isFinite(v) ? v : String(v)) : v);
      const names = ['mode','stage','score','lives','time','player','balls','shots','reels','pops','labels','tick','pickups','dropPlan','popCount','shield','breakLeft','twinArrows','speedBoots','resumeHold','bombIn','bombFlash','ballStartHold','clockLeft','greenLeft','overtime','continuesLeft','gulls','gullTime','nextGull','feathers','gullSlow','pup','pupWait','kikaBites','snacks','snackBreaks','shotLock','bricks','rubble','heroWalkDistance','heroClimbDistance','heroClock','heroFallTime','heroIntensity','heroShotAge','heroPose','heroLadderDirection','bayTime','dolphinWait','dolphinAge','heartTime','knockoutTime','countTime','worldTime','cheerTime','W'];
      const get = n => { try { return (0, eval)(n); } catch { return '<err>'; } };
      const fnv = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); };
      const pix = () => { const c = document.getElementById('game'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0x811c9dc5; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 0x01000193); } return [(h >>> 0).toString(16), c.width, c.height]; };
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, {code, key: code, bubbles: true}));
      const frame = () => { const vt = window.__vt.get() + 1000 / 60; window.__vt.set(vt); const q = window.__raf.splice(0); for (const cb of q) cb(vt); };
      // Seeded input script (separate stream from the game's Math.random).
      let r = (sc.seed * 7919) >>> 0; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
      const codes = ['ArrowLeft', 'ArrowRight', 'Space', 'ArrowUp', 'ArrowDown'];
      const down = new Set();
      // Start: title -> world briefing -> countdown -> play.
      if (sc.stage) { stage = sc.stage; score = 1234; lives = 3; beginStage(); } else activity();
      const states = [], pixels = [], frames = [];
      for (let f = 0; f < sc.frames; f++) {
        if (f % 12 === 0) {
          for (const c of codes) {
            const want = c === 'Space' ? rnd() < .35 : c === 'ArrowUp' || c === 'ArrowDown' ? rnd() < .12 : rnd() < .3;
            if (want && !down.has(c)) { down.add(c); key('keydown', c); }
            else if (!want && down.has(c)) { down.delete(c); key('keyup', c); }
          }
          if ((mode === 'clear' || mode === 'over' || mode === 'won') && f % 120 === 0) { try { requestAdvance(); } catch {} if (mode === 'over' || mode === 'won') activity(); }
        }
        frame();
        const st = {}; for (const n of names) st[n] = get(n);
        states.push(fnv(JSON.stringify(st, replacer)));
        if (f % PIXEL_EVERY === PIXEL_EVERY - 1) {
          pixels.push(pix());
          if (wantPixels) frames.push(document.getElementById('game').toDataURL('image/png'));
        }
      }
      return {states, pixels, frames, end: {mode, stage, score, lives}};
    }, {sc, PIXEL_EVERY, wantPixels: !!dumpDir});
    if (dumpDir) {
      mkdirSync(`${dumpDir}/${sc.name}`, {recursive: true});
      out.frames.forEach((u, i) => writeFileSync(`${dumpDir}/${sc.name}/${String(i).padStart(3, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')));
    }
    delete out.frames;
    out.errors = errors;
    result[sc.name] = out;
    console.log(sc.name, 'frames', out.states.length, 'end', JSON.stringify(out.end), 'errors', errors.length);
    await ctx.close();
  }
} finally { await browser.close(); }
writeFileSync(outFile, JSON.stringify(result));
