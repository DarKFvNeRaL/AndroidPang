// Compare actual game paints using the same browser and hardware. Pass a
// extracted assets/index.html or a standalone HTML path.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const samples = Number(process.env.BENCH_FRAMES || 600);
const warmup = Number(process.env.BENCH_WARMUP || 90);
const low = process.env.BENCH_LOW === '1';
const speed = process.env.BENCH_SPEED === '1';
const warmScene = process.env.BENCH_SCENE_WARM === '1';
const realStart = process.env.BENCH_REAL_START === '1';
const realCountdown = realStart || process.env.BENCH_REAL_COUNTDOWN === '1';
const detail = process.env.BENCH_DETAIL === '1';
// Optional aimed-fire stress: press Up only at the same instant as Fire so
// the measured scene keeps its existing walk path rather than entering stairs.
const diagonal = process.env.BENCH_DIAGONAL === '1';
if (!Number.isInteger(samples) || samples < 1 || !Number.isInteger(warmup) || warmup < 1)
  throw Error('BENCH_FRAMES and BENCH_WARMUP must be positive integers');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: JSON.parse(process.env.CHROME_ARGS || '[]'),
});
try {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  await page.addInitScript(low => {
    let seed = 2026;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    localStorage.setItem('pop-panic-low', low ? 'on' : 'off');
  }, low);
  const input = process.argv[2] || 'PopAttack.html';
  const entry = /^(https?:|file:)/.test(input) ? input : pathToFileURL(resolve(input)).href;
  if(entry.startsWith('file:'))await page.context().setOffline(true);
  await page.goto(entry, {timeout: 180000});
  // The default isolates sustained play from startup. REAL_COUNTDOWN exercises
  // an actual three-second countdown without waiting for asset warmup first.
  if (!realCountdown)
    await page.evaluate(async () => { if (typeof warmEnergyAssets === 'function') await warmEnergyAssets(); });
  await page.click('#primary');
  console.dir(await page.evaluate(async ({samples, warmup, low, speed, warmScene, realStart, realCountdown, detail, diagonal}) => {
    const seedRandom = () => { let seed = 2026;
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296); };
    let energyWarm=false;
    if(typeof energyWarmup!=='undefined'&&energyWarmup)energyWarmup.then(()=>energyWarm=true);
    if(realStart){
      // Let the normal six-second world briefing run before setting up the
      // stress stage. This gives startup prefetch its real lead-in time.
      const deadline=performance.now()+30000;
      while(mode==='world'&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,20));
      if(mode!=='countdown')throw Error('world briefing did not reach countdown: '+mode);
    }
    seedRandom(); stage = 9; beginStage();
    if (realCountdown) {
      const deadline=performance.now()+30000;
      while(mode==='countdown' && performance.now()<deadline)
        await new Promise(resolve=>setTimeout(resolve,20));
      if(mode!=='playing')throw Error('real countdown did not reach play: '+mode);
    } else if (warmScene) {
      // Model the material work normally spread across the countdown. The
      // default deliberately skips it to retain the original cold-scene test.
      requestBallLit();
      if (!lowGraphics && ballLit.src) await ballLit.decode();
      for (let i = 0; i < 100; i++) warmMaterials();
      if (typeof crateSnapshots !== 'undefined') await Promise.all(crateSnapshots.values());
    }
    const startup=detail?{mode,countTime,crates:[...crates].map(([kind,tile])=>[kind,
      typeof ImageBitmap==='function'&&tile instanceof ImageBitmap?'bitmap':'canvas']),
      pending:typeof crateSnapshots==='undefined'?0:crateSnapshots.size,ball:ballArt.id,
      energyWarm,worker:typeof EnergyLighting==='undefined'?null:EnergyLighting.info().software}:undefined;
    // Reset after asynchronous warmup so unrelated startup paints do not
    // consume the test's deterministic gameplay random sequence.
    seedRandom(); if(!realCountdown)advanceCountdown(3); shield = true; invul = 120;
    speedBoots = speed;
    player.x = W * .80; time = 100; pupWait = 100;
    balls = Array.from({length: 24}, (_, i) => newBall(50 + (i * 53) % (W * .39), 75 + i * 5, i % 4, 0, i % 5));
    const paint = draw, gaps = [], cost = [], lightingCounts = {}, slow = []; let last = 0, frame = 0, workerStart = null;
    await new Promise(done => {
      draw = () => {
        held.left.clear(); held.right.clear();
        held[(frame % 120) < 60 ? 'left' : 'right'].add('bench');
        if (frame % 31 === 0) {if(diagonal)analog.y=-1;fire();if(diagonal)analog.y=0;}
        const t = performance.now(); paint();
        if (frame >= warmup) {
          gaps.push(t - last); cost.push(performance.now() - t);
          const key=heroPaintRect?.lighting || 'loading';lightingCounts[key]=(lightingCounts[key]||0)+1;
          if(frame===warmup&&typeof EnergyLighting!=='undefined')workerStart=EnergyLighting.info().software;
          if(detail&&t-last>60&&slow.length<12)slow.push({frame,gap:+(t-last).toFixed(1),
            pickups:pickups.map(p=>p.kind),rubble:rubble.length,shots:shots.length,
            balls:balls.length,pose:heroPaintRect?.source,greenLeft:+greenLeft.toFixed(2),
            clockLeft:+clockLeft.toFixed(2),gullSlow:+gullSlow.toFixed(2),shotLock:+shotLock.toFixed(2)});
        }
        last = t;
        if (++frame === warmup + samples) { draw = paint; releaseAll(); done(); }
      };
    });
    if (mode !== 'playing' || lowGraphics !== low)
      throw Error('inactive or unexpected graphics mode');
    const ms = gaps.reduce((a, b) => a + b, 0), q = (v, n) => +v[Math.ceil(v.length * n) - 1].toFixed(2);
    gaps.sort((a, b) => a - b); cost.sort((a, b) => a - b);
    const info=typeof EnergyLighting==='undefined'?null:EnergyLighting.info(),workerEnd=info?.software;
    // A worker completion can be dropped on a rapid pose change, and more
    // than one accepted bitmap can arrive between paints. This is a rate of
    // accepted updates, not a guarantee that every one was displayed.
    const workerUpdateFps=workerStart&&workerEnd?+((workerEnd.accepted-workerStart.accepted)*1000/ms).toFixed(2):null;
    return {renderer: `${typeof energyMeta === 'undefined' ? 'animated model' : 'energy character'} (${heroPaintRect?.source || 'loading'})`,
            graphics: low ? 'low' : 'normal', lighting: heroPaintRect?.lighting, backend:info?.backend||null,
            rendererInfo:info?.renderer||null, lightingCounts, workerUpdateFps,
            realStart, realCountdown, diagonal, speed, sceneWarmup: warmScene&&!realCountdown, ...(detail?{startup,slow}:{}),
            resolution: [canvas.width, canvas.height], fps: +(1000 * gaps.length / ms).toFixed(2),
            p95Interval: q(gaps, .95), p99Interval: q(gaps, .99),
            over25ms: gaps.filter(n => n > 25).length, drawCpuP95: q(cost, .95)};
  }, {samples, warmup, low, speed, warmScene, realStart, realCountdown, detail, diagonal}), {depth: null});
} finally {
  await browser.close();
}
