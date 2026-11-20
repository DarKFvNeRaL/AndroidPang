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
  // Isolate one target per arrow, then count the survivors of each generation.
  await p.evaluate(()=>{
    loadStage();setMode('playing');balls=[newBall(player.x,120,3,-1,4)];
    let hits=0;
    for(let tier=3;tier>=0;tier--){
      const parents=balls.slice();
      if(parents.length!==2**(3-tier))throw Error('split generation count');
      for(const target of parents){
        // Park siblings away from the cable so the real collision selects this parent.
        for(const b of balls){b.x=45;b.y=100;}
        fire();if(shots.length!==1)throw Error('expected fresh arrow');
        target.x=shots[0].x;target.y=ground-80;
        for(let i=0;i<100 && shots.length;i++)step(1/120);
        hits++;if(balls.includes(target))throw Error('parent survived');
        if(tier){
          const pair=balls.slice(-2);
          if(pair.some(b=>b.k!==tier-1||b.r!==sizes[tier-1]||b.c!==4)||!(pair[0].dx<0&&pair[1].dx>0))throw Error('invalid split');
        }
        if(hits<15 && mode!=='playing')throw Error('premature clear');
        for(let i=0;i<20;i++)step(1/120);
      }
    }
    if(hits!==15||balls.length||mode!=='clear')throw Error('split tree did not clear in 15 hits');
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
      if(!balls.some(b=>b.k===3)||balls.filter(b=>b.dropsUpgrade).length!==1||pickup||twinArrows)throw Error('stage setup / upgrade reset');
      if(i===9 && balls.some(b=>b.k!==3||b.r!==38))throw Error('finale must start with five large balls');
      invul=10;pop(balls.findIndex(b=>b.dropsUpgrade));
      if(!pickup||twinArrows||balls.some(b=>b.dropsUpgrade)||!upgradeIcon.naturalWidth)throw Error('unique icon drop');
      player.x=pickup.x;for(let n=0;n<360&&!twinArrows;n++)step(1/120);
      if(!twinArrows||pickup)throw Error('falling icon collection');
      const tap=()=>{pressed('fire','test');unpress('fire','test');};
      player.x=W*.3;balls=[newBall(32,80,0,0,0)];tap();step(1/120);
      if(shots.length!==1)throw Error('one press must fire exactly one arrow');
      const first=shots[0];player.x=W*.7;tap();tap();
      if(shots.length!==2||first.x===shots[1].x||first.age<=shots[1].age)throw Error('independent second shot / capacity');
      balls.push(newBall(first.x,ground-30,0,0,0));step(1/120);tap();
      if(shots.length!==1||reels.length!==1)throw Error('retracting rope must occupy its slot');
      const second=shots[0];for(let n=0;n<18;n++)step(1/120);
      player.x=W*.5;tap();
      if(shots.length!==2||shots[0]!==second||reels.length)throw Error('reuse one free slot before other arrow disappears');

      balls=shots.map(s=>newBall(s.x,ground-30,0,0,0));step(1/120);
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
