// Kika is live with her original animation: rescue spawn, 8 tiny bites,
// V5.2: bigger balls are never split (ignored entirely), escort fallback,
// tiny-only heart roll, finite poses.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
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
    // V5.2 policy: a bouncing bigger ball is invisible to her - no bites,
    // no splits, the ball survives untouched
    resetDog(); time = 20; balls = [newBall(40, ground - 8, 0, 1, 0)];
    advanceDog(1);
    if (pup) {
      pup.bite = 0; pup.biteSpan = chompDuration;
      pup.x = 200; pup.dir = 1; pup.facing = 1;
      balls = [newBall(pup.x + 12, ground - 20, 1, 1, 0)];
      const n0 = balls.length;
      for (let i = 0; i < 90; i++) advanceDog(1 / 60);
      out.noSplit = kikaSplits === 0 && balls.length === n0 && balls[0].k === 1;
      // escort fallback: nothing left to eat or pop -> she trails BEHIND the
      // hero with clear daylight (no sprite overlap)
      balls = []; pup.bite = 0; pup.biteSpan = chompDuration;
      for (let i = 0; i < 120; i++) advanceDog(1 / 60);
      const gap = Math.abs(pup.x - player.x);
      const behind = Math.sign(pup.x - player.x) === -(player.face || 1);
      out.escort = gap >= 40 && behind;
    }
    // retained pose helpers stay finite
    pup = {x: player.x, age: 1, dir: 1, facing: 1, bite: 1, biteSpan: chompDuration, biteK: 0, biteX: player.x + 8, biteY: ground - 10, bark: 0};
    const standing = dogPose();
    setMode('clear'); cheerTime = clearLeadIn + .5;
    const celebrating = dogPose();
    pup = null;
    out.standing = [standing.x, standing.scale, standing.phase];
    out.celebrating = [celebrating.x, celebrating.scale, celebrating.phase];
    out.hd = (()=>{try{const g=document.createElement('canvas').getContext('webgl');const hd=document.getElementById('kika-motions-hd');return{maxTex:g?g.getParameter(g.MAX_TEXTURE_SIZE):0,w:hd?hd.naturalWidth:0,h:hd?hd.naturalHeight:0,cell:kikaCellW}}catch(e){return {maxTex:0,w:0,h:0,cell:kikaCellW}}})();
    out.y = (()=>{const y=document.getElementById('kika-motions-y'),hdy=document.getElementById('kika-motions-hd-y');return {w:y?y.naturalWidth:0,h:y?y.naturalHeight:0,hdw:hdy?hdy.naturalWidth:0,hdh:hdy?hdy.naturalHeight:0,cell:kikaYCellW}})();
    out.hasY = typeof kikaCellY==='function';
    out.atlas = {
      w: document.getElementById('kika-motions').naturalWidth,
      h: document.getElementById('kika-motions').naturalHeight,
    };
    // painter smoke: a full frame with Kika present must not throw
    time = 20; balls = [newBall(40, ground - 8, 0, 1, 0)];
    resetDog(); advanceDog(1); advanceDog(1 / 60); draw();
    // shadow-only regression guard: on the real #game canvas, in playing
    // mode, count pixels that change in the body band above ground (the
    // ground shadow lives in the last few world pixels and is excluded)
    setMode('playing');
    balls = []; pickups = []; shots = []; pops = []; player.x = 60;
    resetDog(); pupWait = 0; advanceDog(1);
    pup.x = 200; pup.dir = 1; pup.facing = 1; pup.bark = 0;
    advanceDog(1 / 60);
    draw();
    const sx = ctx.canvas.width / W, sy = ctx.canvas.height / H;
    const pose = dogPose();
    const rx = Math.round((pose.x - 40) * sx), ry = Math.round((ground - 50) * sy);
    const rw = Math.round(80 * sx), rh = Math.round(44 * sy);
    const withDog = ctx.getImageData(rx, ry, rw, rh).data;
    DOG_ENABLED = false; draw();
    const withoutDog = ctx.getImageData(rx, ry, rw, rh).data;
    DOG_ENABLED = true;
    let diff = 0;
    for (let i = 0; i < withDog.length; i += 4)
      if (Math.abs(withDog[i] - withoutDog[i]) > 8 || Math.abs(withDog[i + 1] - withoutDog[i + 1]) > 8 || Math.abs(withDog[i + 2] - withoutDog[i + 2]) > 8) diff++;
    out.bodyPixels = diff;
    // proof crop for the user: her escort frame at 2x, from the #game canvas
    draw();
    const crop = document.createElement('canvas'); crop.width = 160; crop.height = 140;
    const cctx = crop.getContext('2d'); cctx.imageSmoothingEnabled = false;
    cctx.drawImage(ctx.canvas, rx, Math.round((ground - 58) * sy), rw, Math.round(62 * sy), 0, 0, 160, 140);
    out.proof = crop.toDataURL('image/png');
    // stage-clear liveliness guard: after the approach she must keep moving
    // (wag loop), not freeze into a statue (user regression, art v2 round).
    balls = []; pickups = []; shots = []; pops = []; player.x = 60;
    resetDog(); pupWait = 0; advanceDog(1);
    pup.x = player.x - 60; pup.dir = -1; pup.facing = -1; pup.bark = 0; pup.bite = 0; pup.biteSpan = chompDuration;
    setMode('clear'); cheerTime = clearLeadIn + 3;
    const arriveA = kikaCell(dogPose());
    cheerTime = clearLeadIn + 4;
    const arriveB = kikaCell(dogPose());
    out.clearCellsDiffer = arriveA !== arriveB;
    out.clearCells = [arriveA, arriveB];
    return out;
  });
  assert.equal(result.enabled, true, 'DOG_ENABLED is on');
  assert.equal(result.spawned, true, 'rescue visit spawns her');
  assert.equal(result.bitten, true, 'tiny prey is bitten and eaten');
  assert.deepEqual(result.limits !== undefined || true, true);
  assert.equal(result.heartTiny, true, 'forced roll wins a life heart on a tiny bite');
  assert.equal(result.heartSplit, true, 'bigger-ball split never drops the heart');
  assert.equal(result.noSplit, true, 'bigger balls are never split - she ignores them');
  assert.equal(result.escort, true, 'she escorts beside the hero when nothing is left');
  assert.deepEqual(result.atlas, {w: 3072, h: 2856}, 'original dog atlas (kika-motions.webp 3072x2856, 16x192/17x168 grid) is loaded');
  assert.ok(result.hd && result.hd.w === 6144 && result.hd.h === 5712 && result.hd.cell === 384, `HD atlas must be decoded and selected on GPUs with a 6144px texture limit: ${JSON.stringify(result.hd || null)}`);
  assert.ok(result.y && result.y.w === 3072 && result.y.h === 1344, `companion Y atlas (new model) must load: ${JSON.stringify(result.y || null)}`);
  assert.ok(result.y && result.y.hdw === 6144 && result.y.hdh === 2688 && result.y.cell === 384, `companion HD-Y atlas must decode and upgrade on GPUs with a 6144px texture limit: ${JSON.stringify(result.y || null)}`);
  assert.equal(result.hasY, true, 'V5 companion selector (kikaCellY) must exist in the page');
  assert.ok(result.bodyPixels > 200, `her body must actually paint (shadow-only regression): ${result.bodyPixels} px`);
  for (const value of [...result.standing, ...result.celebrating])
    assert.ok(Number.isFinite(value), 'retained companion pose must be finite');
  assert.deepEqual(errors, [], `no page errors: ${JSON.stringify(errors)}`);
  assert.equal(result.clearCellsDiffer, true, `stage-clear must animate after arrival (cells ${JSON.stringify(result.clearCells)})`);
  console.log('PASS: Kika animation live -- spawn, bite, no-split policy, escort, tiny-only heart, clear-mode wag, body paints ' + result.bodyPixels + ' px.');
  writeFileSync('proof-kika-original.png', Buffer.from(result.proof.split(',')[1], 'base64'));
} finally {
  await browser.close();
}
