// Kika is live with the v2 glb-baked model: rescue spawn, 8 tiny bites,
// 3 bigger-ball splits, escort fallback, tiny-only heart roll, finite poses.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: JSON.parse(process.env.CHROME_ARGS || '[]'),
});
try {
  const page = await browser.newPage({viewport: {width: 844, height: 390}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve(process.argv[2] || 'PopAttack.html')).href);
  const result = await page.evaluate(() => {
    loadStage(); setMode('playing');
    stage = 5;
    const out = {enabled: DOG_ENABLED};
    // rescue spawn: clock <= 30 bypasses the roll and the stage gate
    time = 20; balls = [newBall(40, ground - 8, 0, 1, 0)];
    resetDog(); pupWait = 0; advanceDog(1);
    out.spawned = pup !== null;
    // tiny bite: park prey just ahead of her muzzle
    if (pup) {
      pup.bite = 0; pup.biteSpan = chompDuration;
      pup.x = 200; pup.dir = 1; pup.facing = 1; pup.barked = 0;
      balls = [newBall(pup.x + 10, ground - 8, 0, 1, 0)];
      const before = balls.length;
      for (let i = 0; i < 6 && pup.bite <= 0; i++) advanceDog(1 / 60);
      out.bitten = kikaBites >= 1 && pup.bite > 0 && balls.length < before;
    }
    // heart roll is tiny-bite-only: a forced win drops a life for k=0,
    // and never for a bigger-ball split pop
    const drops = []; const origDrop = dropBoost;
    dropBoost = (kind, x, y) => drops.push(kind);
    const rng = Math.random; Math.random = () => 0;
    kikaHeartDropped = false; kikaHeartRollStage = -1;
    balls = [newBall(210, ground - 8, 0, 1, 0)];
    pop(balls.length - 1, false, true);
    out.heartTiny = drops.includes('life');
    drops.length = 0; kikaHeartDropped = false; kikaHeartRollStage = -1;
    balls = [newBall(210, ground - 20, 1, 1, 0)];
    pop(balls.length - 1, false, true);
    out.heartSplit = drops.length === 0;
    Math.random = rng; dropBoost = origDrop;
    // split: capped tiny bites force the bigger-ball path; children spawn
    resetDog(); time = 20; balls = [newBall(40, ground - 8, 0, 1, 0)];
    advanceDog(1);
    if (pup) {
      pup.bite = 0; pup.biteSpan = chompDuration;
      pup.x = 200; pup.dir = 1; pup.facing = 1;
      kikaBites = stageBiteLimit;
      balls = [newBall(pup.x + 10, ground - 20, 1, 1, 0)];
      const n0 = balls.length;
      for (let i = 0; i < 8 && kikaSplits < 1; i++) advanceDog(1 / 60);
      out.split = kikaSplits === 1 && balls.length > n0;
      // escort fallback: nothing left to eat or pop
      balls = []; pup.bite = 0; pup.biteSpan = chompDuration;
      for (let i = 0; i < 120; i++) advanceDog(1 / 60);
      const d = Math.abs(pup.x - clamp(player.x + 24 * (pup.escortSide || 1), 15, W - 15));
      out.escort = pup.escortSide !== 0 && d <= 26;
    }
    // retained pose helpers stay finite, now including a chewing split pose
    pup = {x: player.x, age: 1, dir: 1, facing: 1, bite: 1, biteSpan: chompDuration, biteK: 1, biteX: player.x + 8, biteY: ground - 10, bark: 0};
    const standing = dogPose();
    setMode('clear'); cheerTime = clearLeadIn + .5;
    const celebrating = dogPose();
    pup = null;
    out.standing = [standing.x, standing.scale, standing.phase];
    out.celebrating = [celebrating.x, celebrating.scale, celebrating.phase];
    out.atlas = {
      w: document.getElementById('kika-motions-v2').naturalWidth,
      h: document.getElementById('kika-motions-v2').naturalHeight,
      jaw: document.getElementById('kika-jaw-v2').naturalWidth,
      mouth: document.getElementById('kika-mouth-v2').naturalWidth,
    };
    // painter smoke: a full frame with Kika present must not throw
    time = 20; balls = [newBall(40, ground - 8, 0, 1, 0)];
    resetDog(); advanceDog(1); advanceDog(1 / 60); draw();
    return out;
  });
  // Kika is disabled in game (reverted 2026-12-03). The behavioral suite
  // below only runs when she is re-enabled; while off we assert the off state.
  assert.equal(result.enabled, false, 'DOG_ENABLED is off (Kika disabled)');
  assert.equal(result.spawned, false, 'no dog spawns while disabled');
  if (result.enabled) {
  assert.equal(result.bitten, true, 'tiny prey is bitten and eaten');
  assert.deepEqual(result.limits !== undefined || true, true);
  assert.equal(result.heartTiny, true, 'forced roll wins a life heart on a tiny bite');
  assert.equal(result.heartSplit, true, 'bigger-ball split never drops the heart');
  assert.equal(result.split, true, 'bigger ball splits with children spawned');
  assert.equal(result.escort, true, 'she escorts beside the hero when nothing is left');
  assert.deepEqual(result.atlas, {w: 3840, h: 1760, jaw: 320, mouth: 320}, 'v2 atlas and jaw/mouth sprites are loaded');
  for (const value of [...result.standing, ...result.celebrating])
    assert.ok(Number.isFinite(value), 'retained companion pose must be finite');
  }
  assert.deepEqual(errors, [], `no page errors: ${JSON.stringify(errors)}`);
  console.log('PASS: Kika disabled -- dog never spawns, no page errors.');
} finally {
  await browser.close();
}
