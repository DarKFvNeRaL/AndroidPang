// Optional: install playwright-core and supply CHROME_BIN pointing to Chromium.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
  args: JSON.parse(process.env.CHROME_ARGS || "[]"),
});
try {
  const p = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(
    pathToFileURL(resolve(process.argv[2] || "Pop-Panic.html")).href,
  );
  await p.click("#fullscreen");
  await p.click("#primary");
  await p.keyboard.down("ArrowLeft");
  await p.waitForTimeout(200);
  await p.keyboard.down("Space");
  await p.waitForTimeout(200);
  console.log(
    await p.evaluate(() => ({
      width: canvas.width,
      height: canvas.height,
      turn: player.turn,
      phase: player.phase,
      face: player.shotFace,
      mode,
    })),
  );
  assert.deepEqual(
    await p.evaluate(() => [canvas.width, canvas.height]),
    [1920, 1080],
  );
  // The mesh raster must resolve at least three samples per display pixel
  // in HD (not merely scale up an old sprite).
  assert.ok(await p.evaluate(()=>bh >= 50*3*canvas.height/H));
  await p.keyboard.up("ArrowLeft");
  await p.keyboard.up("Space");
  // Use deterministic substeps: body recovery must finish before an unhit
  // shot reaches the ceiling. The cosmetic reel must never gate the next shot.
  await p.evaluate(() => {
    balls=[newBall(30,70,0,1,0)]; shots=[]; shotCd=0; fire();
    for(let i=0;i<18;i++)step(1/120);
    if(player.turn!==1)throw Error("incomplete rear turn");
    for(let i=0;i<34;i++)step(1/120);
    if(player.turn!==0 || shots.length!==1) throw Error('turn coupled to flight');
    for(let i=0;i<36;i++)step(1/120);
    if(shots.length || !reels.length) throw Error('missing reel');
    fire();if(shots.length!==1)throw Error('reel blocked fire');
  });
  await p.evaluate(()=>{
    loadStage();setMode('playing');balls=[newBall(35,80,0,0,0)];
    held.fire.add('test');for(let i=0;i<64;i++)step(1/120);
    if(shots.length!==3)throw Error('held fire did not launch three overlapping harpoons');
    held.fire.clear();for(let i=0;i<150;i++)step(1/120);
    if(shots.length||player.turn!==0)throw Error('release did not stop volley');
    const ball=newBall(60,ground-sizes[3],3,1,0);balls=[ball];step(1/120);
    const start=ball.x;let lift=0;
    for(let i=0;i<120;i++){step(1/120);lift=Math.max(lift,ground-ball.r-ball.y)}
    if(Math.abs(ball.x-start-ball.dx*.9)>.01 || Math.abs(lift-249)>3)throw Error('slower pace / large rebound regression');
  });
  const before=await p.evaluate(()=>shipX(bayTime));await p.waitForTimeout(650);
  assert.ok(await p.evaluate(()=>shipX(bayTime))-before>2, 'sailboat must visibly cross the bay');
  await p.waitForFunction(() => player.turn === 0, null, { timeout: 15000 });
  console.log(
    await p.evaluate(async () => {
      loadStage(); setMode("playing"); player.x=W*.70;
      time = 90;
      balls = Array.from({ length: 24 }, (_, i) =>
        newBall(
          45 + ((i * 53) % (W*.33)),
          70 + i * 6,
          i % 4,
          0,
          i % 5,
        ),
      );
      await new Promise((r) => setTimeout(r, 800));
      const deltas = [];
      let last = await new Promise(requestAnimationFrame);
      while (deltas.length < 240) {
        // Exercise moving joints, turning and projectile rendering, not an idle hero.
        held.left.clear();held.right.clear();
        held[Math.floor(deltas.length/30)%2?'left':'right'].add('bench');
        held.fire.add('bench');
        const now = await new Promise(requestAnimationFrame);
        deltas.push(now - last);
        last = now;
      }
      if(mode!=='playing' || !player.moving)throw Error('inactive benchmark');
      releaseAll();
      const sum = deltas.reduce((a, b) => a + b);
      deltas.sort((a, b) => a - b);
      return {
        fps: 240000 / sum,
        p95: deltas[228],
        over25: deltas.filter((v) => v > 25).length,
        balls: balls.length,
      };
    }),
  );
  await p.evaluate(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(150);
  console.log(
    await p.evaluate(() => ({
      narrow: [canvas.width, canvas.height],
      controls: document.querySelector(".controls").getBoundingClientRect()
        .height,
    })),
  );
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.waitForFunction(()=>field.dataset.harborMotion==='off');
  assert.equal(await p.locator('.tide').isVisible(), false);
  assert.equal(await p.evaluate(()=>field.dataset.harborMotion),'off');
  assert.equal(await p.locator('#coastal-art').isVisible(), true);
  await p.locator('#help').click();
  await p.locator('#harbor-motion').selectOption('on');
  assert.equal(await p.evaluate(()=>field.dataset.harborMotion),'on');
  await p.click('#got-it');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
