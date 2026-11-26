// Compare actual game paints using the same browser and hardware. Pass a
// standalone HTML path. BENCH_ATLAS=1 explicitly measures the no-WebGL fallback.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const samples = Number(process.env.BENCH_FRAMES || 600);
const warmup = Number(process.env.BENCH_WARMUP || 90);
if (!Number.isInteger(samples) || samples < 1 || !Number.isInteger(warmup) || warmup < 1)
  throw Error('BENCH_FRAMES and BENCH_WARMUP must be positive integers');
const atlas = process.env.BENCH_ATLAS === '1';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: JSON.parse(process.env.CHROME_ARGS || '[]'),
});
try {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  await page.addInitScript(() => {
    let seed = 2026;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    localStorage.setItem('pop-panic-low', 'off');
  });
  await page.goto(pathToFileURL(resolve(process.argv[2] || 'PopAttack.html')).href);
  if (!atlas) {
    await page.waitForFunction(() => Marcos3D.available(), null,
                               {timeout: Number(process.env.MODEL_TIMEOUT_MS || 120000)});
  } else {
    await page.waitForFunction(() => $('hero-3d').naturalWidth > 0);
  }
  await page.click('#primary');
  console.log(await page.evaluate(async ({samples, warmup, atlas}) => {
    stage = 9; beginStage(); advanceCountdown(3); shield = true; invul = 120;
    player.x = W * .80; time = 100; pupWait = 100;
    balls = Array.from({length: 24}, (_, i) => newBall(50 + (i * 53) % (W * .39), 75 + i * 5, i % 4, 0, i % 5));
    const paint = draw, gaps = [], cost = []; let last = 0, frame = 0;
    await new Promise(done => {
      draw = () => {
        held.left.clear(); held.right.clear();
        held[(frame % 120) < 60 ? 'left' : 'right'].add('bench');
        if (frame % 31 === 0) fire();
        const t = performance.now(); paint();
        if (frame >= warmup) { gaps.push(t - last); cost.push(performance.now() - t); }
        last = t;
        if (++frame === warmup + samples) { draw = paint; releaseAll(); done(); }
      };
    });
    if (mode !== 'playing' || lowGraphics || (!atlas && !Marcos3D.available()))
      throw Error('inactive full-quality benchmark');
    const ms = gaps.reduce((a, b) => a + b, 0), q = (v, n) => +v[Math.ceil(v.length * n) - 1].toFixed(2);
    gaps.sort((a, b) => a - b); cost.sort((a, b) => a - b);
    return {renderer: Marcos3D.available() ? 'original GLB' : 'same-model atlas',
            resolution: [canvas.width, canvas.height], fps: +(1000 * gaps.length / ms).toFixed(2),
            p95Interval: q(gaps, .95), p99Interval: q(gaps, .99),
            over25ms: gaps.filter(n => n > 25).length, drawCpuP95: q(cost, .95)};
  }, {samples, warmup, atlas}));
} finally {
  await browser.close();
}
