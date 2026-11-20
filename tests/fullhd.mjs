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
  await p.waitForFunction(()=>heroSampleHeight >= 50*3*canvas.height/H);
  await p.keyboard.up("ArrowLeft");
  await p.keyboard.up("Space");
  // Every launch requires a fresh press and an empty flight AND reel lane.
  await p.evaluate(()=>{
    loadStage();setMode('playing');balls=[newBall(35,80,0,0,0)];
    const advance=n=>{for(let i=0;i<n;i++)step(1/120)};
    pressed('fire','test');advance(18);
    if(player.turn!==1 || shots.length!==1)throw Error('first shot / rear turn');
    unpress('fire','test');pressed('fire','test');advance(34);
    if(player.turn!==0 || shots.length!==1 || shots[0].age<.4)throw Error('press replaced active arrow');
    advance(36);if(shots.length||!reels.length)throw Error('missing reel');
    unpress('fire','test');pressed('fire','test');if(shots.length)throw Error('press during retract');
    advance(90);if(shots.length||reels.length)throw Error('held/queued shot');
    unpress('fire','test');pressed('fire','test');if(shots.length!==1)throw Error('fresh press failed');
    const target=newBall(shots[0].x,ground-30,1,0,0);balls=[target];advance(1);
    fire();if(shots.length||!reels.length)throw Error('hit must lock until retract finishes');
    unpress('fire','test');advance(18);
    const ball=newBall(60,ground-sizes[3],3,1,0);balls=[ball];step(1/120);
    const start=ball.x;let lift=0;
    for(let i=0;i<240;i++){step(1/120);lift=Math.max(lift,ground-ball.r-ball.y)}
    if(Math.abs(ball.x-start-2*ball.dx*stages[stage].pace)>.01 || Math.abs(lift-249)>3)throw Error('slower pace / large rebound regression');
  });
  // A lone big ball must survive exactly three arrows without making siblings.
  await p.evaluate(()=>{
    loadStage();setMode('playing');balls=[newBall(player.x,120,3,-1,4)];
    for(const r of [26,17,8,0]){
      fire();if(shots.length!==1)throw Error('expected fresh arrow');
      balls[0].x=shots[0].x;balls[0].y=ground-80;
      for(let i=0;i<100 && shots.length;i++)step(1/120);
      if(r){
        if(mode!=='playing'||balls.length!==1||balls[0].r!==r||balls[0].c!==4||balls[0].dx>=0)throw Error('shrink regression');
        for(let i=0;i<20;i++)step(1/120);
      }else if(balls.length||mode!=='clear')throw Error('fourth hit did not clear');
    }
    loadStage();setMode('playing');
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
      while (deltas.length < 600) {
        // Exercise moving joints, turning and projectile rendering, not an idle hero.
        held.left.clear();held.right.clear();
        held[Math.floor(deltas.length/30)%2?'left':'right'].add('bench');
        if(deltas.length%15===0){pressed('fire','bench');unpress('fire','bench');}
        const now = await new Promise(requestAnimationFrame);
        deltas.push(now - last);
        last = now;
      }
      if(mode!=='playing' || !player.moving)throw Error('inactive benchmark');
      releaseAll();
      const sum = deltas.reduce((a, b) => a + b);
      deltas.sort((a, b) => a - b);
      return {
        renderer: heroWorker ? "worker" : "synchronous",
        fps: deltas.length*1000 / sum,
        p95: deltas[Math.floor(deltas.length*.95)],
        worstMs: deltas[deltas.length-1],
        over25: deltas.filter((v) => v > 25).length,
        balls: balls.length,
      };
    }),
  );
  // Drive the real clear/continue/win/replay flow, forcing only the last pop.
  const campaign=await p.evaluate(()=>{
    stage=0;loadStage();setMode('playing');const counts=[],paces=[];
    for(let i=0;i<10;i++){
      if(stage!==i||mode!=='playing')throw Error('stage progression');
      counts.push(balls.length);paces.push(stages[i].pace);draw();
      if(i===9 && balls.some(b=>b.k!==3||b.r!==38))throw Error('finale must start with five large balls');
      balls=[newBall(player.x,ground-30,0,0,0)];shots=[];reels=[];fire();step(1/120);
      if(mode!==(i===9?'won':'clear'))throw Error('incorrect stage end');
      activity();
    }
    if(stage!==0||balls.length!==1)throw Error('restart did not reset campaign');
    return {counts,paces,fastest:198*paces[9]};
  });
  assert.deepEqual(campaign.counts,[1,1,2,2,3,3,4,4,5,5]);
  assert.ok(campaign.paces.every((v,i,a)=>!i||v>a[i-1]));assert.ok(campaign.fastest<190);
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
  assert.equal(await p.locator('#harbor-motion').count(),0);
  await p.evaluate(()=>setMode('paused'));
  const pausedTime=await p.evaluate(()=>bayTime);
  await p.waitForFunction(t=>bayTime>t+.1,pausedTime);
  assert.equal(await p.locator('.tide').isVisible(), true);
  assert.deepEqual(errors, []);
  // WebViews that prohibit blob workers still render the same textured mesh.
  const fallback=await browser.newPage();await fallback.addInitScript(()=>{window.Worker=undefined});
  await fallback.goto(pathToFileURL(resolve(process.argv[2] || 'Pop-Panic.html')).href);
  await fallback.waitForFunction(()=>heroSampleHeight>0 && !!syncRenderer);
  await fallback.close();
} finally {
  await browser.close();
}
