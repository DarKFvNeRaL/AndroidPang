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
    pathToFileURL(resolve(process.argv[2] || "PopAttack.html")).href,
  );
  for(const selector of ['.top','.hud','.controls','#start-hint'])assert.equal(await p.locator(selector).isVisible(),false);
  // Give idle callbacks and paints a chance to run. No gameplay renderers or
  // atlas caches should be allocated on an untouched title screen.
  await p.waitForTimeout(350);
  assert.deepEqual(await p.evaluate(()=>[`kika:${typeof drawKikaAtlas}`,ballTiles.length,ballReady]),['kika:function',0,false]);
  await p.click('#options');assert.equal(await p.isChecked('#option-fps'),false);await p.check('#option-fps');await p.check('#option-low');await p.uncheck('#option-sound');
  assert.equal(await p.locator('#options-modal input[type=range]').count(),2); // Audio only
  const preset=k=>p.locator(`[name="color-mode"][value="${k}"]`);
  assert(await preset('normal').isChecked());await preset('vivid').check();assert.equal(await p.evaluate(()=>$('cabinet').style.filter),'brightness(1) saturate(1.15) contrast(1)');
  await p.evaluate(()=>localStorage.setItem('pop-panic-picture-brightness','25'));
  await p.reload();await p.click('#options');assert.equal(await p.isChecked('#option-low'),true);assert.equal(await p.isChecked('#option-fps'),true);assert.equal(await p.isChecked('#option-sound'),false);
  assert(await preset('vivid').isChecked());await preset('cinematic').check();assert.equal(await p.evaluate(()=>$('cabinet').style.filter),'brightness(0.75) saturate(0.9) contrast(1)');
  await preset('normal').check();await p.evaluate(()=>localStorage.removeItem('pop-panic-picture-brightness'));await p.reload();await p.click('#options');assert.equal(await p.evaluate(()=>$('cabinet').style.filter),'none');
  await p.setViewportSize({width:844,height:390});await p.waitForFunction(()=>!optionRail.hidden);let rail=await p.locator('#option-rail').boundingBox();
  await p.evaluate(()=>optionList.scrollTop=0);await p.mouse.move(rail.x-18,rail.y+50);await p.mouse.wheel(0,150);await p.waitForTimeout(70);assert.equal(await p.evaluate(()=>optionList.scrollTop),0);
  await p.mouse.click(rail.x+rail.width/2,rail.y+rail.height-4);assert(await p.evaluate(()=>optionList.scrollTop>50));await p.setViewportSize({width:1920,height:1080});
  await p.click('#options-done');await p.click('#primary');
  await p.evaluate(()=>{
    if(mode!=='world')throw Error('missing Earth briefing');requestAdvance();worldTime=0;advanceWorld(5);if(mode!=='world')throw Error('briefing ended early');advanceWorld(1);
    if(mode!=='countdown')throw Error('missing stage countdown');const frozen=time;step(.5);
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));advanceCountdown(.8);
    if(mode!=='countdown'||time!==frozen||shots.length)throw Error('early countdown input leak');advanceCountdown(.21);
    if(ballOpacity!==.98||normalBallColors.length<6||!([128*colors.length,256*colors.length].includes(ballArt.naturalWidth))||popArt.naturalWidth!==792||popArt.naturalHeight!==792*colors.length||gullAtlas.naturalWidth!==1152)throw Error('incomplete material atlas');
    resetFPS();for(let n=0;n<=50;n++)countPaint(1000+n*20);if(fpsBadge.hidden||$('fps-digits').textContent!=='50')throw Error('incorrect FPS');
    const t=bayTime,start=time;step(.02);if(bayTime!==t||time>=start||canvas.width!==1920||canvas.height!==Math.round(field.getBoundingClientRect().height)||document.querySelector('.tide').hasAttribute('src'))throw Error('low graphics simulation');
    for(const hz of [30,60,90,120]){
      nextRender=0;let frames=0;for(let i=0;i<2*hz;i++)if(renderDue(1000+i*1000/hz))frames++;
      if(frames!==Math.min(hz,60)*2)throw Error('60 FPS scheduler at '+hz+' Hz: '+frames);
    }nextRender=0;
    const random=Math.random;
    try{for(const [idx,c] of normalBallColors.entries()){
      Math.random=()=>(idx+.5)/normalBallColors.length;loadStage();if(balls[0].c!==c)throw Error('starter color');
      for(let k=2;k>=0;k--){pop(0);if(balls.slice(-2).some(b=>b.c!==(k?c:0)))throw Error('family color');balls=balls.slice(-1);}
    }}finally{Math.random=random;loadStage();}
    const old=drawPlayer;let pose;drawPlayer=(...args)=>{pose=args;};
    try{player.moving=true;player.turn=1;draw();}finally{drawPlayer=old;}
    if(!pose||!pose[2]||!pose[3])throw Error('static low setting hero');
    balls=[newBall(80,100,3,1,2)];pop(0);
    if(!pops.length||!labels.length||balls.length!==2)throw Error('low setting split effects');
    loadStage();
  });
  await p.click('#pause');await p.click('#options');await p.uncheck('#option-low');await p.uncheck('#option-fps');await p.click('#options-done');await p.click('#primary');
  assert.equal(await p.locator('#fps-counter').isVisible(),false);
  await p.waitForFunction(()=>!resumeHold);
  assert.equal(await p.locator('#fullscreen').count(),0);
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
    [1920, 1025],
  );
  // The live sculpt must actually rasterise the hero in HD rather than
  // scaling up the baked pose atlas.
  await p.waitForFunction(()=>Sculpt.unavailable()||Sculpt.render('hero',{yaw:0,phase:1,move:1,pose:0})!==null);
  await p.keyboard.up("ArrowLeft");
  await p.keyboard.up("Space");
  // Every launch requires a fresh press and an empty flight AND reel lane.
  await p.evaluate(()=>{
    loadStage();bricks=[];dropPlan.clear();setMode('playing');balls=[newBall(35,80,0,0,0)];
    const advance=n=>{for(let i=0;i<n;i++)step(1/120)};
    pressed('fire','test');advance(18);
    if(player.turn!==1 || shots.length!==1)throw Error('first shot / rear turn');
    unpress('fire','test');pressed('fire','test');advance(34);
    if(player.turn!==0 || shots.length!==1 || shots[0].age<.4)throw Error('press replaced active arrow');
    advance(Math.ceil((shots[0].tip+45)/arrowSpeed*120)+1);if(shots.length||!reels.length)throw Error('missing reel');
    unpress('fire','test');pressed('fire','test');if(shots.length)throw Error('press during retract');
    advance(90);if(shots.length||reels.length)throw Error('held/queued shot');
    unpress('fire','test');pressed('fire','test');if(shots.length!==1)throw Error('fresh press failed');
    const target=newBall(shots[0].x,ground-30,1,0,0);balls=[target];advance(1);
    fire();if(shots.length||!reels.length)throw Error('hit must lock until retract finishes');
    unpress('fire','test');advance(18);
    bricks=[];const ball=newBall(60,ground-sizes[3],3,1,0);balls=[ball];step(1/120);
    const start=ball.x;let lift=0;
    const steps=Math.ceil(120*(bounce[3]/gravity+.1)/stages[stage].pace);
    for(let i=0;i<steps;i++){step(1/120);lift=Math.max(lift,ground-ball.r-ball.y)}
    if(Math.abs(ball.x-start-steps/120*ball.dx*stages[stage].pace)>.01 || Math.abs(lift-249)>3)throw Error('slower pace / large rebound regression');
  });
  await p.evaluate(()=>{
    if(sizes[3]!==43.7*.95*.90||sizes.slice(0,3).some((r,i)=>r!==sizes[i+1]/2))throw Error('size tiers');
    for(let k=0;k<4;k++){
      const b=newBall(50,ground-sizes[k]-.1,k,1,0,80);
      moveBall(b,1/240);
      if(b.y!==ground-b.r||b.dy!==-bounce[k])throw Error('missing instant floor rebound '+k);
      let apex=0;while(b.dy<0){moveBall(b,1/240);apex=Math.max(apex,ground-b.r-b.y);}
      if(Math.abs(apex-reboundHeight[k])>1.3)throw Error('rebound apex '+k);
    }
    balls=[newBall(80,100,3,1,2)];pop(0);draw();if(!pops.length||balls.length!==2)throw Error('pop effect missing');
    for(let i=0;i<52;i++)step(1/120);if(pops.length)throw Error('pop did not expire');
  });
  // Isolate one target per arrow, then count the survivors of each generation.
  await p.evaluate(()=>{
    loadStage();bricks=[];dropPlan.clear();setMode('playing');balls=[newBall(player.x,120,3,-1,4)];
    let hits=0;
    for(let tier=3;tier>=0;tier--){
      const parents=balls.slice();
      if(parents.length!==2**(3-tier))throw Error('split generation count');
      for(const target of parents){
        // Park siblings away from the cable so the real collision selects this parent.
        for(const b of balls){b.x=45;b.y=100;}
        fire();if(shots.length!==1)throw Error('expected fresh arrow');
        target.x=shots[0].x;target.y=ground-80;target.dx=0;target.dy=0;
        for(let i=0;i<100 && shots.length;i++)step(1/120);
        hits++;if(balls.includes(target))throw Error('parent survived');
        if(tier){
          const pair=balls.slice(-2);
          if(pair.some(b=>b.dy>=0||b.rate!==target.rate*.97||b.stride!==target.stride||b.k!==tier-1||b.r!==sizes[tier-1]||b.c!==(b.k===0?0:target.c))||!(pair[0].dx<0&&pair[1].dx>0))throw Error('invalid split');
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
    await p.evaluate(async (samples) => {
      loadStage(); setMode("playing"); player.x=W*.70;
      shield=true;time = 90;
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
      const deltas = [];let paints=0;const drawFrame=draw;
      // Hold the clock: the sample must measure the render loop, not a timer
      // running out under a slow software rasteriser.
      draw=()=>{if(mode==='playing')time=90;paints++;drawFrame();};
      let last = await new Promise(requestAnimationFrame);
      while (deltas.length < samples) {
        // Exercise moving joints, turning and projectile rendering, not an idle hero.
        held.left.clear();held.right.clear();
        held[Math.floor(deltas.length/30)%2?'left':'right'].add('bench');
        if(deltas.length%15===0){pressed('fire','bench');unpress('fire','bench');}
        const now = await new Promise(requestAnimationFrame);
        deltas.push(now - last);
        last = now;
      }
      draw=drawFrame;
      if(mode!=='playing' || !paints)throw Error('inactive benchmark');
      releaseAll();
      const sum = deltas.reduce((a, b) => a + b);
      deltas.sort((a, b) => a - b);
      return {
        renderer: Sculpt.unavailable() ? "atlas" : "webgl",
        fps: paints*1000 / sum, refreshHz:deltas.length*1000/sum,
        p95: deltas[Math.floor(deltas.length*.95)],
        worstMs: deltas[deltas.length-1],
        over25: deltas.filter((v) => v > 25).length,
        balls: balls.length,
      };
    },Number(process.env.BENCH_FRAMES||600)),
  );
  // Roll across the full split tree: both boosts and a spare are possible,
  // not guaranteed, and more likely late. No pop number has two items.
  await p.evaluate(()=>{
    const starters=[{k:3}];
    for(const level of [0,9]){
      if(planDrops(level,starters,()=>.999).size)throw Error('boost guaranteed');
      const full=planDrops(level,starters,()=>0);
      if([...full.values()].join()!=='arrows,arrows,shield,shield,speed,speed,clock,clock,bomb,bomb,green,green,life'||Math.max(...full.keys())>=15)throw Error('drop caps or slots');
    }
    for(let level=0;level<10;level++){
      for(const [kind,lo,hi] of [['arrows',11,25],['shield',11,25],['speed',11,25],['clock',11,25],['bomb',11,25],['green',5,11],['life',1,1]]){
        const p=(lo*9+(hi-lo)*level)/900;
        for(const [r,n] of [[p,0],[p-1e-8,kind==='life'?1:2]])if([...planDrops(level,starters,()=>r).values()].filter(k=>k===kind).length!==n)throw Error('ball threshold '+kind+' stage '+level);
      }
    }
    const rolls=[0,.2,1];if([...planDrops(0,starters,()=>rolls.shift()??.99).values()].join()!=='arrows')throw Error('conditional repeat guaranteed');
  });
  await p.evaluate(()=>{
    loadStage();setMode('playing');balls=[newBall(40,80,0,0,0)];player.x=40;
    held.right.add('speed-test');for(let i=0;i<120;i++)step(1/120);releaseAll();
    if(Math.abs(player.x-163.2)>.001)throw Error('expected 123.2 unboosted');
    dropPlan=new Map([[1,'speed']]);balls=[newBall(player.x,ground-12,1,0,0)];pop(0);draw();
    if(!bootsIcon.naturalWidth||pickups.length!==1||pickups[0].kind!=='speed')throw Error('missing speed drop');
    balls=[newBall(30,80,0,0,0)]; // Keep the pickup/speed check independent of damage from the split.
    step(1/120);if(!speedBoots||pickups.length)throw Error('boots not collected');
    held.right.add('speed-test');for(let i=0;i<120;i++)step(1/120);releaseAll();
    if(Math.abs(player.x-317.2)>.001)throw Error('expected 154 boosted');
    balls=[newBall(30,80,0,0,0)]; // Isolate expiry: no ball may consume the active shield.
    shield=true;setTwinArrows(true);
    pickups=['shield','arrows','speed'].map(kind=>({kind,x:player.x,y:50,dy:0,groundTime:0}));
    const dupScore=score;updatePickup(2);if(pickups.length||score!==dupScore+1500)throw Error('three duplicate boosts must award 1500');
    pickups=['shield','arrows','speed'].map(kind=>({kind,x:30,y:50,dy:0,groundTime:0}));
    while(pickups[0].y<ground-pickupRadius)step(1/120);
    if(pickups.some(p=>p.groundTime!==0))throw Error('air time counted');
    setMode('paused');step(1);setMode('playing');
    for(let i=0;i<599;i++)step(1/120);
    if(pickups.length!==3)throw Error('early expiry / collected owned boost');
    step(1/120);if(pickups.length)throw Error('all grounded boosts must expire after five seconds');
  });
  await p.evaluate(()=>{
    loadStage();lives=1;setMode('playing');balls=[newBall(player.x-3,ground-16,1,0,0)];
    step(1/120);draw();if(mode!=='knockout'||hurtSide!==-1||hitFlash!==hurtDuration)throw Error('missing directional final hit');
    for(let n=0;n<54;n++)step(1/120);
    if(mode!=='knockout')throw Error('hit pose cut short');
    step(1.5);draw();if(mode!=='knockout'||heartTime<=0)throw Error('heart ended early');step(.06);if(mode!=='knockout')throw Error('cry cut short');draw();step(.66);if(mode!=='over')throw Error('missing game over after broken heart');
  });
  await p.evaluate(()=>{
    for(const mark of lifeMilestones)for(const hp of [1,2,3,4,5]){lives=hp;score=mark-2;points(1);if(lives!==hp)throw Error('early threshold life');points(1);points(20000);
      if(lives!==Math.min(5,hp+1)||$('lives').children.length!==5||$('lives').querySelectorAll('.lost').length!==5-lives)throw Error('threshold life');}
    score=19990;lives=1;time=1;clearStage();if(lives!==2||$('life-progress-text').textContent!=='80,000 points to next extra life')throw Error('clear bonus milestone');
    points(980000);if(lives!==4||lifeProgress()!=='All 3 score milestones reached')throw Error('multiple thresholds');points(1000000);if(lives!==4)throw Error('fourth score life');
    score=0;lives=3;stage=0;loadStage();setMode('playing');
    for(let i=0;i<1199;i++)advanceGulls(1/120);if(gulls.length)throw Error('early gull');
    for(stage=0;stage<10;stage++){
      resetGulls();const cap=[2,2,2,2,4,4,4,5,5,5][stage];if(gullLimit()!==cap)throw Error('stage gull tier');
      let peak=0;for(let i=0;i<3000;i++){advanceGulls(.04);peak=Math.max(peak,gulls.length);}if(!peak||peak>cap)throw Error('gull cap');
      resetGulls();advanceGulls(10);scatterGull(0);advanceGulls(2.999);if(gulls.length)throw Error('instant gull replacement');
      advanceGulls(4);if(!gulls.length)throw Error('missing delayed gull');nextGull=gullTime;advanceGulls(8);if(gulls.length||nextGull<gullTime+3)throw Error('flyaway replacement');
    }stage=0;
    const b=newBall(50,80,0,1,0);balls=[b];gulls=[{x:55,y:80,dx:-50,phase:1,contacts:new Set()}];deflectBalls();if(b.dx>=0)throw Error('no deflection');
    if(b.dx!==-198||b.dy!==-10)throw Error('gull changed trajectory angle or speed');
    const dx=b.dx;deflectBalls();if(dx!==b.dx)throw Error('repeated contact');
    const first=gulls[0],later={...first,contacts:new Set()};gulls.push(later);const until=b.nextGullTouch;
    gullTime=until-.001;deflectBalls();if(b.dx!==dx)throw Error('another gull ignored cooldown');
    first.x=W;deflectBalls();first.x=55;gulls=[first];gullTime=until;deflectBalls();if(b.dx!==dx)throw Error('same gull repeated a deflection');
    gulls.push(later);deflectBalls();if(b.dx!==-dx)throw Error('second gull did not deflect after ten seconds');loadStage();if(gulls.length||gullTime)throw Error('gull reset');
  });
  await p.evaluate(()=>{
    for(stage=0;stage<10;stage++){
      loadStage();for(let j=0;j<balls.length;j+=normalBallColors.length){const batch=balls.slice(j,j+normalBallColors.length);if(new Set(batch.map(b=>b.c)).size!==batch.length)throw Error('repeated palette before cycle');}if(bricks.length!==Math.round(6*brickMaps[stage].length*1.03**stage))throw Error('brick multiplier');
      const layout=()=>JSON.stringify(bricks.map(({wood,...geometry})=>geometry));const before=layout();planStairs();if(layout()!==before)throw Error('resize rerolled brick layout');
      if(nextGull!==10)throw Error('gull delay');gullTime=nextGull-.005;advanceGulls(.01);
      if(!gulls.length||Math.abs(gulls[0].dx)<76+5*stage)throw Error('gull speed floor');
    }
    stage=0;loadStage();setMode('playing');balls=[newBall(30,80,0,0,0)];
    gulls=[{x:player.x,y:ground-20}];checkGullTouches();if(gullSlow!==2||lives!==3)throw Error('expected slow only');gulls=[];
    for(const boots of [false,true]){speedBoots=boots;gullSlow=2;player.x=W/2;const x=player.x;held.right.add('test');step(.1);releaseAll();
      if(Math.abs(player.x-x-(boots?7.7:6.16))>1e-6)throw Error('not half speed');}
    setMode('paused');step(.5);if(gullSlow!==1.9)throw Error('pause consumed slow');setMode('playing');
    for(let i=0;i<229;i++)step(1/120);if(gullSlow>0)throw Error('slow expired late');
    // Rasterise a pose through the live sculpt. Each call flushes the GL tile
    // through a 2D canvas, so the comparison sees pixels, not uniforms.
    const shotPose=o=>{const g=document.createElement('canvas');g.width=g.height=96;const c=g.getContext('2d');
      c.drawImage(Sculpt.render('hero',o),0,0,96,96);return Array.from(c.getImageData(0,0,96,96).data);};
    const differPixels=(a,b)=>a.some((v,i)=>v!==b[i]);
    // Boots must reach the sculpt's own uniform, not just the baked atlas.
    if(!differPixels(shotPose({yaw:0,pose:0,phase:0,move:1,boots:false}),shotPose({yaw:0,pose:0,phase:0,move:1,boots:true})))throw Error('boots did not change hero raster');
    stage=9;loadStage();setMode('playing');if(bricks.length<2||!bricks.some(b=>b.large))throw Error('late layout');
    const rock={large:true,u:.5,y:200},tile={large:false,u:.5,y:155};bricks=[rock,tile];
    balls=[newBall(W*.5,90,3,1,4)];gulls=[];const s={x:W*.5,tip:80};
    if(arrowContact(s).kind!=='brick'||arrowContact(s).i!==0)throw Error('large brick failed to obstruct');
    hitBrick(0);if(bricks.length!==2)throw Error('reinforced brick broke');
    const fx=sfx,heard=[];try{sfx=k=>heard.push(k);shots=[{x:s.x,tip:rock.y+8,base:ground,age:0,gold:true}];step(.001);drawArrowBreaks();
      if(heard.join()!=='metal'||shots.length||arrowBreaks.length!==1||!sampleBank.metal||!reels[0].gold||bricks[0]!==rock)throw Error('reinforced impact');advanceArrowBreaks(.49);if(arrowBreaks.length)throw Error('stale arrow fragments');}finally{sfx=fx;}
    const b=newBall(W*.5,rock.y-7,0,0,0,90);bounceOnBricks(b);if(b.dy>=0)throw Error('brick bounce');
    const brickScore=score;const rng=Math.random;try{Math.random=()=>0;hitBrick(1);}finally{Math.random=rng;}
    if(score!==brickScore+50||bricks.length!==1||pickups.map(p=>p.kind).join()!=='arrows'||rubble.length!==14||!sampleBank.glass)throw Error('breakable brick loot / rubble');advanceRubble(.81);if(rubble.length)throw Error('stale rubble');
    bricks=[];gulls=[{x:s.x,y:150,dx:50,phase:1,vy:12}];if(arrowContact(s).kind!=='gull')throw Error('gull target');
    const tally=score;scatterGull(0);if(score!==tally+150||!gullAtlas.naturalWidth||gulls.length||!feathers.length)throw Error('gull defeat');draw();stage=0;loadStage();
  });
  await p.evaluate(()=>{
    for(const hz of [60,100,120,144]){nextRender=0;let frames=0;for(let i=0;i<2*hz;i++)if(renderDue(1000+i*1000/hz))frames++;if(Math.abs(frames-2*Math.min(hz,60))>1)throw Error('normal cadence at '+hz+': '+frames);}
    stage=1;loadStage();setMode('playing');const deck=stairDecks[0],victim=bricks.find(b=>!b.large&&b.u===deck.u);balls=[];gulls=[];
    for(const side of deck.railSides){player.feet=ground;player.deck=null;player.x=edgeOf(deck,side);window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp'}));if(shots.length||!player.climb)throw Error('Up must climb, not fire');moveOnStairs(.2);window.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowUp'}));const stopped=player.feet;moveOnStairs(.2);if(player.feet!==stopped||!player.climb)throw Error('stair release');window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp'}));for(let i=0;i<320;i++)moveOnStairs(1/120);if(player.deck!==deck||player.feet!==deck.y-brickHalf)throw Error('inaccessible landing');}
    for(const side of deck.railSides){
      const x=edgeOf(deck,side),top=deck.y-brickHalf;
      if(Math.abs(x-deck.u*W)+ladderHalf>brickWidth(deck)/2+.001)throw Error('rail outside landing');
      player.x=x;player.feet=top+transferRise+1;player.deck=null;player.climb={deck,side};held.climb.add('mount');moveOnStairs(.02);held.climb.clear();
      if(!player.climb.transfer||player.climb.transfer.down)throw Error('missing mount');moveOnStairs(.18);draw();
      if(player.feet<=top||player.feet>=top+transferRise)throw Error('instant mount');
      const freeze=player.climb.transfer.t;togglePause();step(1);if(player.climb.transfer.t!==freeze)throw Error('paused mount');setMode('playing');
      fire();if(shots.length)throw Error('shot while hands braced');moveOnStairs(.5);
      if(player.deck!==deck||player.climb||player.feet!==top)throw Error('missed landing');
      held.descend.add('down');moveOnStairs(.15);held.descend.clear();draw();
      if(!player.climb?.transfer.down||!(player.feet>top&&player.feet<top+transferRise))throw Error('instant descent');moveOnStairs(.5);
      if(player.climb?.transfer||player.climb.deck!==deck||player.x!==x||player.feet!==top+transferRise)throw Error('missed rung');
    }player.climb=null;player.deck=deck;player.feet=deck.y-brickHalf;
    player.x=deck.u*W;player.face=1;fire();const shot=shots[0];shot.tip=victim.y-4;
    if(bricks[arrowContact(shot).i]!==victim)throw Error('covered level 2 brick');
    const sideBrick=bricks.find(p=>!p.large&&Math.abs(p.u*W-edgeOf(deck,1))<=brickWidth(p)/2);
    bricks=[deck,sideBrick];planStairs();const range=brickWidth(sideBrick)/2+1;for(const delta of [-range+.01,0,range-.01]){
      const x=sideBrick.u*W+delta;if(bricks[arrowContact({x,tip:sideBrick.y,base:ground}).i]!== (Math.abs(x-deck.u*W)<=brickWidth(deck)/2+4.2?deck:sideBrick))throw Error('stair hatch passed arrow');
      if(bricks[arrowContact({x,tip:sideBrick.y,base:deck.y-brickHalf-1}).i]!==sideBrick)throw Error('stair brick edge clipped');
    }
    if(arrowContact({x:sideBrick.u*W+range+.01,tip:sideBrick.y,base:deck.y-brickHalf-1}))throw Error('expanded stair hitbox');
    player.x=30;for(let i=0;i<160;i++)moveOnStairs(1/120);if(player.feet!==ground)throw Error('cannot descend');
    // A fast drop crosses the *first* top in its path, regardless of array
    // order or ladders. Leaving a ledge starts a fresh progressive fall.
    const lower={u:.5,y:240,large:true},upper={u:.5,y:125,large:true};bricks=[lower,upper];player.x=W/2;player.feet=60;player.deck=null;player.falling=false;
    moveOnStairs(.08);const a1=player.dy/.08;moveOnStairs(.08);if((player.dy-a1*.08)/.08<=a1)throw Error('constant fall acceleration');
    moveOnStairs(1);if(player.deck!==upper||player.dy||player.feet!==125-brickHalf)throw Error('skipped upper deck');
    player.deck=null;player.feet=130;moveOnStairs(1);if(player.deck!==lower||player.falling||player.dy)throw Error('missed lower deck');
    stage=9;loadStage();gullTime=9.999;advanceGulls(.002);const bird=gulls[0];for(let i=0;i<958;i++)advanceGulls(1/120);if(!gulls.includes(bird))throw Error('early exit');advanceGulls(.03);if(gulls.includes(bird))throw Error('late exit');
  });
  await p.evaluate(()=>{
    const original=W;
    // 402-unit world height; cover tall phones, tablets, the reported screenshot,
    // landscape HD and ultrawide. Don't assume every planned stair is usable.
    for(const width of [160,175,186,201,226,268,302,402,536,603,714,842,900,1000,1190])for(stage=0;stage<10;stage++){
      W=width;loadStage();setMode('playing');balls=[];gulls=[];
      if(stairDecks.some(p=>ground-p.y>130&&Math.abs(p.u-.5)<.25))throw Error('tall central ladder');
      for(const p of bricks.filter(p=>p.large))for(const q of bricks.filter(q=>!q.large)){
        if(Math.abs(p.y-q.y)<5.95&&Math.abs(p.u-q.u)*W<(brickWidth(p)+brickWidth(q))/2)throw Error('clay overlaps beam');}
      const stands=[null];
      const limits=deck=>deck?[Math.max(15,deck.u*W-brickWidth(deck)/2),Math.min(W-15,deck.u*W+brickWidth(deck)/2)]:[15,W-15];
      for(const from of stands)for(const to of stairDecks)for(const side of to.railSides){
        const [lo,hi]=limits(from);player.x=clamp(edgeOf(to,side),lo,hi);player.deck=from;player.climb=null;player.feet=from?from.y-brickHalf:ground;
        held.climb.add('probe');useStairs();for(let n=0;player.climb&&n<1200;n++){
          moveOnStairs(1/120);if(player.climb?.block){fire();const shot=shots.pop();shot.tip=0;const hit=arrowContact(shot);
            if(!hit||hit.kind!=='brick'||bricks[hit.i].large)throw Error('cannot shoot blocked rung '+width+' stage '+(stage+1));hitBrick(hit.i);}
        }held.climb.clear();
        if(player.deck&&!stands.includes(player.deck))stands.push(player.deck);
      }
      while(bricks.some(b=>!b.large)){
        let found=false;
        outer:for(const deck of stands){const [lo,hi]=limits(deck);player.deck=deck;player.feet=deck?deck.y-brickHalf:ground;
          for(let x=lo;x<=hi;x+=1)for(const face of [-1,1]){
            const hit=arrowContact({x:x,tip:0,base:player.feet-1});
            if(!hit||bricks[hit.i].large)continue;
            // Confirm the predicted opening with a real launch and its first impact.
            player.x=x;player.face=face;fire();const shot=shots.pop();let actual;
            do{actual=arrowContact(shot);shot.tip-=arrowSpeed/120;}while(!actual&&shot.tip>=-45);
            if(actual?.kind!=='brick'||bricks[actual.i].large)throw Error('invalid firing lane');
            hitBrick(actual.i);found=true;break outer;
          }
        }if(!found)throw Error('unreachable breakable: '+width+' stage '+(stage+1));
      }
    }W=original;stage=0;loadStage();
  });
  await p.evaluate(()=>{
    stage=1;loadStage();setMode('playing');
    for(const face of [-1,1]){player.face=face;fire();if(shots.pop().x!==player.x)throw Error('off-center arrow');}
    setTwinArrows(true);fire();const firstX=shots[0].x;
    held.left.add('aim-test');step(1/120);releaseAll();fire();
    if(shots.length!==2||shots[1].x!==player.x||Math.abs(firstX-shots[1].x-123.2/120)>1e-6)throw Error('shot spacing changed on turn');
    if(kikaMotion.naturalWidth!==3072||kikaMotion.naturalHeight!==2856)throw Error('reference dog atlas missing frames');
    const rng=Math.random;
    try{
      for(stage=0;stage<10;stage++)for(const source of ['brick','gull']){
        const counts={};for(let i=0;i<900;i++){
          pickups=[];dropSourceLoot(source,50,120,()=>(i+.5)/900);
          if(pickups.length>1)throw Error('multi-drop '+source);
          for(const p of pickups)counts[p.kind]=(counts[p.kind]||0)+1;
        }
        for(const key of ['arrows','shield','speed','clock','bomb','green','life']){
          const expected=key==='life'?9:source==='brick'?45+10*stage:key==='green'?45+3*stage:72+7*stage;
          if(counts[key]!==expected)throw Error('loot distribution '+source+' '+key+' stage '+stage);
        }
      }stage=0;
      pickups=[];overtime=true;dropSourceLoot('brick',player.x,player.feet-12,()=>0);dropSourceLoot('gull',player.x,player.feet-12,()=>0);overtime=false;
      if(pickups.map(p=>p.kind).join()!=='life')throw Error('only gull heart allowed in overtime');
      lives=4;drawCrate(pickups[0]);const hp=lives;updatePickup(.01);if(lives!==hp+1||pickups.length||!crates.has('life'))throw Error('boxed heart collect');const prior=score;dropBoost('life',player.x,player.feet-18);updatePickup(0);if(lives!==5||score!==prior+10000)throw Error('heart cap bonus');
      for(const roll of [0,.999]){Math.random=()=>roll;dropPlan=new Map([[1,'life']]);popCount=0;balls=[newBall(30,90,0,0,0)];pickups=[];pop(0);if(pickups.length)throw Error('tiny dropped planned loot');}
      const bite=(ot,roll,expected)=>{
        overtime=ot;Math.random=()=>roll;popCount=0;dropPlan=new Map([[1,'speed']]);pickups=[];balls=[newBall(40,ground-8,0,1,0)];
        const old=score;pop(0,false,true);if(score!==old+150||popCount!==1||pickups.map(b=>b.kind).join()!==expected)throw Error('bite score/run loot');
      };
      for(const winningStage of [0,5,9]){
        setMode('ready');activity();
        for(stage=0;stage<10;stage++){
          beginStage();bite(true,0,''); // Overtime neither drops nor spends the roll.
          bite(false,stage<winningStage?.0005:.0004999,stage===winningStage?'life':'');
          bite(false,0,'');beginStage();bite(false,0,''); // No second bite or free retry roll.
        }
        stage=9;setMode('over');activity();bite(true,0,'');bite(false,0,'life');bite(false,0,'');
      }overtime=false;pickups=[];setMode('playing');
      Math.random=()=>0;
      for(stage=0;stage<10;stage++){
        resetDog();pupWait=0;time=30.01;balls=[newBall(30,80,0,1,0)];advanceDog(.001);
        if(!!pup!==(stage>=5))throw Error('early visit stage '+(stage+1));
        balls=[];time=30;advanceDog(.001);if(!pup)throw Error('missing rescue');
      }
      const cue=sfx,calls=[];try{sfx=k=>calls.push(k);resetDog();time=30;balls=[];advanceDog(.01);advanceDog(.01);if(calls.filter(k=>k==='gokika').length!==1||!sampleBank.gokika)throw Error('arrival cheer missing or repeated');}finally{sfx=cue;}
      // Neither the early-level ban nor the later random visit timer can delay a swarm rescue.
      for(stage=0;stage<10;stage++){
        time=80;resetDog();pupWait=100;balls=Array.from({length:11},()=>newBall(30,80,0,1,0));balls.push(newBall(60,80,1,1,1));
        advanceDog(.01);if(pup)throw Error('non-tiny counted toward rescue');balls.push(newBall(90,80,0,1,0));advanceDog(.01);if(!pup)throw Error('tiny swarm ignored');
      }
      if(auraWarning(1.01)||auraWarning(0)||auraWarning(.75)<.99||auraWarning(.5)>.001||auraWarning(.25)<.99)throw Error('aura warning timing');
      stage=5;time=40;resetDog();pupWait=0;balls=[newBall(30,ground-20,1,1,0)];advanceDog(.01);if(pup)throw Error('dog spawned without tiny prey');
      balls.push(newBall(30,ground-8,0,1,0));advanceDog(.01);if(!pup)throw Error('missing dog visit');pup.x=25;const before=score;advanceDog(.01);
      if(balls.length!==1||balls[0].k!==1||!pup||score!==before+150)throw Error('dog ate wrong ball or score');const visitor=pup;balls.push(newBall(pup.x,ground-8,0,1,0));advanceDog(1.999);if(balls.length!==2||pup.bite<=0)throw Error('dog ate again before 2s');advanceDog(.001);if(balls.length!==1)throw Error('dog cooldown did not expire');advanceDog(10);if(visitor!==pup)throw Error('dog left stage');
      const rem=balls.slice();balls=Array.from({length:13},()=>newBall(pup.x,ground-12,1,0,0));for(let n=0;n<3;n++)balls.push(newBall(pup.x,ground-12,0,0,0));
      advanceDog(.001);if(pup.bite!==1||balls.length!==15)throw Error('crowd bite rate');advanceDog(.999);if(balls.length!==15)throw Error('early crowd bite');advanceDog(.001);if(balls.length!==14)throw Error('15-ball bite rate');advanceDog(1.999);if(balls.length!==14)throw Error('early 14-ball bite');advanceDog(.001);if(balls.length!==13||pup.bite!==2)throw Error('14-ball bite rate');balls=rem;pup.bite=0;
      player.x=W/2;pup.x=player.x-24;pup.dir=pup.facing=1;pup.escortSide=-1;player.face=-1;
      advanceDog(.12);if(!(pup.facing>0&&pup.facing<1&&pup.dir===-1))throw Error('missing turn into left escort');
      advanceDog(.3);player.face=1;advanceDog(.12);if(!(pup.facing<0&&pup.facing>-1&&pup.dir===1))throw Error('missing turn into right escort');
      if(kikaClips.length!==11)throw Error('missing Kika actions');
      const high=newBall(pup.x,ground-kikaReach()-1,0,1,0);balls.push(high);advanceDog(.01);
      if(!balls.includes(high)||pup.bite)throw Error('ate above tiny rebound');balls.pop();
      balls.push(newBall(pup.x,ground-56,0,1,0));for(let i=0;i<80&&balls.length>1;i++)advanceDog(.01);
      if(balls.length!==1||balls[0].k!==1||pup.bite!==2||pup.biteY!==ground-56)throw Error('grounded midair tiny bite');
      for(const dir of [-1,1]){
        pup.x=W/2;pup.dir=dir;pup.bite=0;const launch=pup.x;
        balls=[newBall(launch+145*dir,ground-65,0,0,0)];advanceDog(.001);if(pup.bite)throw Error('pounce started out of range');
        balls[0].x=launch+128*dir;advanceDog(.001);const run=dir*(pup.x-pup.launchX);
        if(pup.bite!==2||run<115||run<3*chompLift(.23))throw Error('short airborne pounce');
        const x=t=>dir*(pounceX(t)-pup.launchX),slope=(a,b)=>(chompLift(b)-chompLift(a))/(x(b)-x(a));
        if(x(.23)!==run||slope(.16,.23)>=slope(0,.07)*.5||pouncePoseTime(.23)>=.23)throw Error('pounce arc does not flatten toward prey');
        pup.bite=0;balls=[newBall(pup.x-dir*54,ground-12,0,0,0)];advanceDog(.001);if(pup.bite)throw Error('extended planted bite');
      }pup.bite=2;
      // The sculpted catch must articulate: each catch height has to rasterise
      // differently, keep the gape open, and lift the root only for a high ball.
      const shotKika=o=>{const g=document.createElement('canvas');g.width=g.height=80;const c=g.getContext('2d');
        c.drawImage(Sculpt.render('kika',o),0,0,80,80);return Array.from(c.getImageData(0,0,80,80).data);};
      const seen=[];
      for(const h of [12,36,kikaReach()]){pup.biteX=pup.x+8*pup.dir;pup.biteY=ground-h;pup.launchX=pup.x;mode='clear';cheerTime=.22;
        const o=dogPose();if(o.gape<.9||(h===12?o.jump!==0:o.jump<.9))throw Error('invalid catch pose');
        if(o.longCatch||h>30&&kikaClips[Math.floor(kikaCell(o)/24)]!=='shortHop')throw Error('vertical hop extended');
        const px=shotKika(kikaSculptPose(o));if(!px.some(v=>v))throw Error('empty catch raster');
        // A planted catch and an airborne one must be visibly different; both
        // high heights share the same jump pose by design.
        seen.push([h,px]);
      }
      if(seen[2][1].every((v,i)=>v===seen[0][1][i]))throw Error('ground and high catch look the same');
      mode='playing';cheerTime=0;
    }finally{Math.random=rng;stage=0;loadStage();}
  });
  await p.evaluate(()=>{
    stage=1;loadStage();setMode('playing');const deck=stairDecks[0], area=$('touch-strip');
    const send=(type,id,x,y)=>area.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:id,clientX:x,clientY:area.getBoundingClientRect().top+area.clientHeight/2+y-200,button:0}));
    const rect=area.getBoundingClientRect();if(Math.abs(field.getBoundingClientRect().bottom-rect.top)>1||rect.height<48)throw Error('strip overlaps arena');
    for(const type of ['pointerdown','pointerup'])canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:99,clientX:rect.right-20,clientY:rect.top-20,button:0}));
    if(shots.length!==1||firePointers.size||analog.owner!==null)throw Error('right field tap');shots=[];
    const base=document.querySelector('.stick-base'),firePad=document.querySelector('.fire-symbol'),baseX=base.getBoundingClientRect().x,fireX=firePad.getBoundingClientRect().x;send('pointerdown',1,210,200);
    if(Math.abs(base.offsetWidth-22)>1||Math.abs(firePad.offsetWidth-22)>1)throw Error('fixed indicator sizes');
    if(base.getBoundingClientRect().x!==baseX)throw Error('stick floated');
    for(const [dx,dy,dir] of [[7,0,0],[8,0,1],[24,15,1],[96,0,1],[-9,0,-1],[0,0,0],[26,0,1]]){
      send('pointermove',1,210+dx,200+dy);const before=player.x;step(.01);
      if(!stick.hidden){const r=stick.getBoundingClientRect(),strip=area.getBoundingClientRect();if(r.top<strip.top||r.bottom>strip.bottom)throw Error('stick escaped thumb strip');}
      if(analog.x!==dir||analog.y!==0||Math.abs(player.x-before-dir*playerBaseSpeed*.01)>1e-7)throw Error('drag distance changed walking speed');
    }
    const right=area.getBoundingClientRect().right-50;
    send('pointerdown',9,200,200);send('pointerup',9,200,200);if(shots.length)throw Error('left tap fired');
    send('pointerdown',8,right,200);send('pointermove',8,right-60,200);send('pointerup',8,right-60,200);if(shots.length!==1||analog.owner!==1||analog.x!==1)throw Error('right press failed or stole stick');shots=[];
    send('pointerdown',2,right,200);send('pointerup',2,right,200);
    send('pointerdown',11,rect.right-1,75);if(firePad.getBoundingClientRect().x!==fireX)throw Error('fire floated');send('pointercancel',11,rect.right-1,75);
    if(shots.length!==1)throw Error('second finger tap must fire');shots=[];send('pointerup',1,236,200);if(shots.length||analog.x||!stick.hidden)throw Error('drag release fired');
    player.x=edgeOf(deck,deck.railSides[0]);send('pointerdown',3,250,200);send('pointermove',3,252,192);moveOnStairs(.25);const height=player.feet;if(height!==ground-98*.25)throw Error('short drag did not climb at full speed');
    send('pointercancel',3,252,192);moveOnStairs(.25);if(height>=ground||player.feet!==height)throw Error('analog stair hold');
    send('pointerdown',4,100,200);send('pointermove',4,100,260);moveOnStairs(.1);if(player.feet<=height)throw Error('no analog descent');send('pointerup',4,100,260);
    held.descend.add('key');moveOnStairs(1);held.descend.clear();if(player.feet!==ground)throw Error('no keyboard descent');
    // The visual override follows the aura, including tiny prey, without
    // mutating its underlying red tile. The bomb has priority only over text.
    const prey=newBall(24,52,0,1,0);greenLeft=1;bombIn=1;
    if(visibleBallColor(prey)!==auraBallColor||prey.c!==0)throw Error('tiny aura tile');greenLeft=bombIn=0;
    if(visibleBallColor(prey)!==0)throw Error('tiny stayed green');
    for(const [roll,expected] of [[.0499,true],[.05,false]])if([...planDrops(0,[{k:3}],()=>roll).values()].includes('green')!==expected)throw Error('green drop threshold');
    balls=[newBall(player.x,ground-10,0,0,0),newBall(player.x,ground-18,2,0,1)];dropBoost('green',player.x,ground-12);shield=true;step(1/120);draw();const duration=greenLeft;if(duration<2||duration>5||!shield||visibleBallColor(balls[0])!==auraBallColor||balls.length!==2||balls.some(b=>b.k!==1))throw Error('gold contact must split one and pop tiny');
    resolveAuraContact();if(balls.length!==2)throw Error('chain split');pop(0);resolveAuraContact();if(balls.length!==3)throw Error('lost lineage after arrow');
    setMode('paused');step(1);if(greenLeft!==duration)throw Error('paused green timer');setMode('playing');
    balls=[newBall(30,80,2,0,0)];for(let n=0;n<601;n++)step(1/120);if(greenLeft>0||visibleBallColor(balls[0])!==balls[0].c)throw Error('green did not expire');
    time=30.001;resetDog();step(.01);if(!pup||balls[0].k!==2)throw Error('no rescue without tiny prey');
    time=.001;shield=speedBoots=true;greenLeft=4;setTwinArrows(true);dropBoost('green',player.x,ground-12);held.right.add('test');const x=player.x;step(.01);releaseAll();
    if(mode!=='playing'||!overtime||time!==0||shield||speedBoots||greenLeft||twinArrows||pickups.length||Math.abs(player.x-x-.308)>1e-6)throw Error('overtime boost or speed leak');
    dropBoost('speed',10,10);if(pickups.length)throw Error('overtime drop');loadStage();if(overtime||greenLeft||pup)throw Error('stage reset');
  });
  await p.evaluate(()=>{
    stage=0;loadStage();setMode('playing');bricks=[];balls=[newBall(40,100,1,1,2)];const b=balls[0];
    dropBoost('clock',player.x,player.feet-12);updatePickup(0);draw();const duration=clockLeft;if(duration<2||duration>5||!$('clock-icon').naturalWidth)throw Error('clock pickup');
    setMode('paused');step(.2);if(clockLeft!==duration)throw Error('paused clock');setMode('playing');
    const oldGreen=greenLeft,rows=()=>[...document.querySelectorAll('.boost-readout>div:not([hidden])')].map(e=>e.textContent.trim()).join('|');greenLeft=3.1;shotLock=1;gullSlow=2;bombFlash=.42;bombIn=1;drawStatus();if(rows()!=='PopATTACK')throw Error('bomb lost priority');bombFlash=0;drawStatus();if(rows())throw Error('notices leaked between waves');bombIn=0;drawStatus();if(rows()!==`Invencible 4|Time manipulation ${Math.ceil(clockLeft)}|Jammed 1|Slowed 2`)throw Error('combined boost order');greenLeft=oldGreen;shotLock=gullSlow=0;

    const rate=stages[0].pace*b.dx,start=time;step(.1);if(Math.abs(b.x-40-rate*.05)>.0001||Math.abs(start-time-.1)>.0001)throw Error('clock scaled wrong timer');
    pop(0);const child=balls[0],x=child.x;step(.1);if(Math.abs(child.x-x-child.rate*child.dx*stages[0].pace*.05)>.001)throw Error('split not slowed');
    for(let n=0;n<(duration-.2)*120+1;n++)step(1/120);if(clockLeft>0)throw Error('clock duration');const x2=child.x;step(.001);if(Math.abs(child.x-x2-child.rate*child.dx*stages[0].pace*.001)>.001)throw Error('speed not restored');
    beginStage();if($('message').textContent||getComputedStyle($('message')).display!=='none')throw Error('countdown hint visible');
  });
  await p.evaluate(()=>{
    stage=1;loadStage();drawStructureShadows();const cache=structureShade;
    if(!stairDecks.length||!cache.tile.getContext('2d').getImageData(0,0,cache.tile.width,cache.tile.height).data.some((a,i)=>i%4===3&&a>0))throw Error('empty structure shadow');
    drawStructureShadows();if(cache!==structureShade)throw Error('rebuilt static shadow');bricks.splice(bricks.findIndex(b=>!b.large),1);drawStructureShadows();if(cache===structureShade)throw Error('stale brick shadow');
    stage=0;loadStage();setMode('playing');bricks=[];dropPlan.clear();lives=3;speedBoots=true;shield=true;invul=0;
    const incoming=()=>newBall(player.x,player.feet-20,2,0,0);balls=[incoming()];step(.001);
    if(lives!==3||!speedBoots||shield)throw Error('shield must save boots');invul=0;balls=[incoming()];step(.001);
    if(lives!==2||speedBoots||!heartTime)throw Error('unshielded hit must take boots and life');
    const move=ctx.translate,centers=[];try{ctx.translate=(x,y)=>centers.push([x,y]);heartTime=heartDuration-.86;drawLostHeart();}finally{ctx.translate=move;}
    if(centers.length!==2||centers.some(([x,y])=>Math.abs(x-W/2)>.001||Math.abs(y-H/2)>.001))throw Error('broken heart failed to reach center');
    greenLeft=2;invul=0;speedBoots=shield=true;setTwinArrows(true);balls=[incoming()];gulls=[{x:player.x,y:ground-15,age:0,dx:1,vy:0,base:ground-15,phase:0,contacts:new Set()}];
    snacks=[{x:player.x,y:ground-10,kind:3,age:0,vy:0}];step(.001);if(lives!==2||!speedBoots||!shield||!twinArrows||shotLock||gullSlow)throw Error('invincible loadout or debuff');
    for(const shielded of [false,true])for(const tier of [0,1,2,3]){
      stage=0;loadStage();setMode('playing');bricks=[];lives=3;shield=shielded;invul=0;balls=[newBall(player.x,ground-25,tier,-1,1,100)];const old=score;dropPlan.clear();
      step(.001);if(lives!==(shielded?3:2)||shield||popCount!==1||score<old+[80,120,170,250][tier])throw Error('impact cost or pop');
      if(tier){if(balls.length!==2||balls.some(b=>b.k!==tier-1||b.dy>=0))throw Error('downward body split');const y=balls[0].y;ballStartHold=0;step(.001);if(balls.some(b=>b.y>=y))throw Error('child did not rise');}
      else if(balls.length||mode!=='clear')throw Error('survived final body hit without clear');
    }
    const shotPose=o=>{const g=document.createElement('canvas');g.width=g.height=96;const c=g.getContext('2d');
      c.drawImage(Sculpt.render('hero',o),0,0,96,96);return Array.from(c.getImageData(0,0,96,96).data);};
    const differPixels=(a,b)=>a.some((v,i)=>v!==b[i]);
    stage=1;loadStage();setMode('playing');const deck=stairDecks[0];
    player.deck=deck;player.feet=deck.y-brickHalf;player.x=deck.u*W+brickWidth(deck)/2+6;moveOnStairs(.02);
    if(!player.falling||player.deck)throw Error('walk off high platform');
    for(let i=0;i<200;i++)moveOnStairs(1/120);if(player.falling||player.feet!==ground)throw Error('fall pose persisted after landing');
    // The live sculpt must produce a distinct raster for gait and for the
    // landing (fall) pose rather than falling back to one silhouette.
    const base={yaw:0,pose:0};
    if(!Sculpt.unavailable()&&(!differPixels(shotPose({...base,phase:0,move:1}),shotPose({...base,phase:1.5,move:1}))||!differPixels(shotPose({...base,phase:0,move:1}),shotPose({...base,phase:0,move:0,arm:'fall'}))))throw Error('missing gait/landing pose');
    const floor=player.feet;player.moving=true;advanceBodyMotion(.15,1);const forward=player.lean;advanceBodyMotion(.01,-1);if(player.lean<=0||forward<=0||player.feet!==floor)throw Error('turn lost inertia or changed footing');advanceBodyMotion(.4,-1);if(player.lean>=0||player.landing)throw Error('body did not settle');
    if(!Sculpt.unavailable()&&!differPixels(shotPose({...base,yaw:1,phase:2,move:1}),shotPose({...base,yaw:.2,phase:2,move:1})))throw Error('static or missing traversal pose');
    if(!Sculpt.unavailable()&&!differPixels(shotPose(hatchPose({...base},0)),shotPose(hatchPose({...base},1))))throw Error('missing pull-over poses');
    if(kikaCell({sit:.4})===kikaCell({sit:1,time:.65})||kikaCell({sit:1,time:.65})===kikaCell({sit:1,time:.75}))throw Error('missing sit/wag sequence');
    // At the 30s boundary do not retroactively add a helper to an empty arena.
    balls=[];time=30;step(.01);if(mode!=='clear'||pup)throw Error('unexpected dog on clear');
    loadStage();setMode('playing');time=29;balls=[newBall(20,100,2,0,0)];advanceDog(.1);balls=[];step(.01);draw();if(mode!=='clear'||!pup)throw Error('missing companion on clear');cheerTime=clearLeadIn+cheerDuration;if(celebrationScale()!==1.55||dogPose().scale!==1.55*kikaScale)throw Error('paired clear size');cheerTime=0;const start=clearDogPose(0),mid=clearDogPose(.25),end=clearDogPose(3);if(start.scale!==1.2||mid.x===start.x||mid.scale!==1.2||end.scale!==1.2||end.sitTime<=0||Math.abs(end.x-player.x)>33)throw Error('dog approach / proximity');
    const say=sfx,heard=[];try{sfx=k=>heard.push(k);pup=null;shield=speedBoots=lifeGrace=true;greenLeft=breakLeft=invul=2;clearStage();
      if(shield||greenLeft||breakLeft||speedBoots||invul||lifeGrace)throw Error('clear retained equipment');
      const draw=drawPlayer;let pose;try{drawPlayer=(...args)=>{pose=args};
        for(const dog of [null,{x:player.x,bite:0}]){pup=dog;clearStage();advanceCheer(.99);drawHeroEvent();if(pose[7]||pose[9]||trackKey)throw Error('early clear pose/music');}
      }finally{drawPlayer=draw;}if(heard.includes('goodkika'))throw Error('early praise');togglePause();advanceCheer(2);resumeGame();advanceCheer(.02);advanceCheer(.1);
      if(heard.filter(k=>k==='goodkika').length!==1||!sampleBank.goodkika||sampleBank.start)throw Error('conditional spoken praise or coin');
    }finally{sfx=say;}
    // The pet stroke and the solo peace sign must pose the live sculpt.
    const pet=phase=>shotPose({...base,yaw:petYaw,phase,move:0,pose:0,arm:'pet',amount:1});
    const salute=shotPose({...base,yaw:.12,phase:0,move:0,pose:0,arm:'peace',amount:1});
    if(!differPixels(pet(2),pet(6))||!differPixels(pet(2),salute))throw Error('missing pet stroke / solo salute');
    const text=ctx.fillText,companion=pup,lines=[];try{
      ctx.fillText=t=>lines.push(t);drawDogPraise();pup=null;drawDogPraise();
      if(lines.join()!=='Good job, Kika!')throw Error('Kika stage-clear praise');
    }finally{ctx.fillText=text;pup=companion;}
  });
  await p.evaluate(()=>{
    stage=0;loadStage();setMode('playing');bricks=[];balls=[newBall(30,120,2,0,1)];
    fire();const tip=shots[0].tip;step(.05);if(Math.abs(tip-shots[0].tip-17.28)>.00001)throw Error('arrow flight speed');shots=[];
    beginStage();advanceCountdown(3);const heldBall=balls[0],startX=heldBall.x,startY=heldBall.y;step(.25);setMode('paused');step(.3);setMode('playing');step(.25);
    if(heldBall.x!==startX||heldBall.y!==startY||ballStartHold>0)throw Error('opening ball hold');step(.01);if(heldBall.x===startX)throw Error('ball never released');
    // Even the last few pixels off a stair or low ledge use the fall pose.
    player.feet=ground-3;player.climb={deck:{y:100},side:1};held.left.add('drop');moveOnStairs(.01);releaseAll();if(!player.falling||player.climb)throw Error('low stair fall');
    moveOnStairs(.2);if(player.falling||player.feet!==ground)throw Error('fall landing');
    time=30;gulls=Array.from({length:5},(_,i)=>({x:player.x+i,y:ground-10,age:1,phase:0,dx:80,vy:0,contacts:new Set()}));
    gulls[4].x=-1;advanceDog(.01);if(pup.barked||gulls.some(g=>g.scared))throw Error('barked below five visible gulls');
    gulls[4].x=player.x+4;pup.x=player.x;barkAtGulls();barkAtGulls();
    if(!pup.barked||gulls.filter(g=>g.scared).length!==2||!gulls[0].scared||!gulls[1].scared||pickups.length)throw Error('five-gull bark / loot');gulls=gulls.filter(g=>g.scared);checkGullTouches();if(gullSlow)throw Error('panic slowed hero');
    nextGull=Infinity;for(let i=0;i<700;i++)advanceGulls(.01);if(gulls.length||pickups.length)throw Error('scared gull exit or free loot');
    const rng=Math.random;try{Math.random=()=>0;const g={x:player.x,y:H*.79,dropWait:0};tryGullDrop(g,.01);if(snacks.length!==1)throw Error('no lower flight drop');snacks=[];g.dropWait=0;g.y=H*.18;tryGullDrop(g,.01);if(snacks.length!==1||!snackArt.naturalWidth)throw Error('missing flight drop/art');}finally{Math.random=rng;}
    if(gullShadowArt.naturalHeight!==744)throw Error('missing shadow mips');
    const draws=[],paint=ctx.drawImage;try{ctx.drawImage=(img,...args)=>{if(img===gullShadowArt)draws.push(args[2]);};
      for(const y of [ground,ground*.625,0]){gulls=[{x:100,y,dx:1,vy:0,phase:0}];drawGullShadows();}
    }finally{ctx.drawImage=paint;gulls=[];}if(draws.join()!=='96,48,24,6')throw Error('altitude shadow blend');
    try{for(const ot of [false,true]){overtime=ot;let fruit=0,poop=0;
      for(let i=0;i<2000;i++){snacks=[];Math.random=()=>(i+.5)/2000;tryGullDrop({x:100,y:250,dropWait:0},.1);
        if(snacks.length){if(snacks[0].kind===3)poop++;else fruit++;}}
      if(poop!==103||fruit!==(ot?0:103))throw Error('flying loot normal/overtime');}
    }finally{overtime=false;Math.random=rng;}
    bricks=[];balls=[newBall(30,120,2,0,1)]; // Isolate snack shots from the rolled course.
    const checkScore=(n,f)=>{const old=score;f();if(score-old!==n)throw Error('snack score '+n);};
    for(const kind of [0,1,2,3]){snacks=[{kind,x:player.x,y:ground-80,vy:0,age:0}];shots=[];reels=[];fire();checkScore(kind===3?1000:75,()=>{for(let i=0;i<15&&shots.length;i++)step(1/120);});if(snacks.length)throw Error('airborne hit');}
    if(snackBreaks.length!==4)throw Error('missing shot fragments');drawSnackBreaks();advanceSnackBreaks(.56);if(snackBreaks.length)throw Error('stale fragments');
    for(const kind of [0,1,2,3]){snacks=[{kind,x:player.x,y:ground-snackRadius,age:2,vy:0}];if(arrowContact({x:player.x,tip:0})?.kind==='snack')throw Error('shot grounded item');checkScore(kind===3?0:75,collectSnacks);}
    shots=[];reels=[];fire();if(shotLock!==2||shots.length)throw Error('not jammed');setMode('paused');step(1);if(shotLock!==2)throw Error('pause consumed jam');setMode('playing');moveSnacks(1.99);fire();if(shots.length)throw Error('short jam');moveSnacks(.011);fire();if(shots.length!==1)throw Error('jam failed to expire');
    snacks=[{kind:3,x:30,y:100,vy:0,age:0}];moveSnacks(4.99);if(!snacks.length)throw Error('early expiry');moveSnacks(.01);if(snacks.length)throw Error('late expiry');
    setMode('over');if($('start-hint')!==null||getComputedStyle($('location').parentNode).display!=='none')throw Error('game-over annotations');const saved=best;$('main-menu').click();if(mode!=='ready'||best!==saved||stage!==0||lives!==3)throw Error('main menu return');
    const old=Math.random;try{for(const k of [0,1,2,3]){Math.random=()=>(k+.25)/4;for(const kind of ['clock','green']){greenLeft=clockLeft=0;dropBoost(kind,player.x,ground-18);updatePickup(0);if((kind==='clock'?clockLeft:greenLeft)!==2+k)throw Error('timed boost roll');}}}finally{Math.random=old;}
    stage=9;loadStage();if(bricks.some(b=>!Number.isInteger(b.wood)||!masonry[b.wood]))throw Error('missing wood texture');
  });
  // Drive the real clear/continue/win/replay flow, forcing only the last pop.
  await p.evaluate(()=>{
    stage=3;loadStage();setMode('paused');if($('location').textContent!=='MIDDAY'||$('start-hint'))throw Error('pause annotations');
    setMode('playing');const tiny=newBall(20,120,0,1);balls=[newBall(40,120,3,1),tiny,newBall(70,130,1,-1)];dropPlan.clear();
    const cues=[],play=sfx;try{sfx=name=>cues.push(name);
      const catchBox=kind=>{dropBoost(kind,player.x,ground-18);updatePickup(0);};
      for(const kind of ['shield','green','arrows','bomb'])catchBox(kind);
      for(const y of [ground-snackRadius,ground-heroHeight/2]){snacks=[{x:player.x,y,kind:3}];collectSnacks();}
      for(const kind of ['shield','green','arrows','bomb'])catchBox(kind);
      if(shotLock||balls.some(b=>visibleBallColor(b)!==auraBallColor))throw Error('aura jam / bomb color');
      if(cues.join()!=='yeah,alright,reload,blast')throw Error('wrong pickup cues');
      drawCrate({kind:'bomb',x:40,y:120});if(!crates.has('bomb'))throw Error('missing bomb icon');
      advanceBomb(.75);setMode('paused');step(1);if(bombFlash!==0||bombIn!==.25||balls.length!==3)throw Error('bomb advanced early');setMode('playing');const before=score;
      advanceBomb(.25);if(balls.length!==5||balls.filter(b=>b.k===2).length!==2||balls.some(b=>b!==tiny&&b.dy>=0)||score-before!==370)throw Error('first wave');
      for(let wave=1;wave<=3;wave++){
        drawStatus();if($('bomb-readout').hidden||bombFlash!==.42)throw Error('wave had no PopATTACK');
        const notice=$('bomb-readout').getBoundingClientRect(),bay=field.getBoundingClientRect();
        if(notice.top<bay.top||notice.bottom>bay.top+bay.height/3||Math.abs(notice.left+notice.width/2-bay.left-bay.width/2)>1)throw Error('bomb outside upper center');
        advanceBomb(.43);drawStatus();if(!$('bomb-readout').hidden)throw Error('sign visible between waves');
        advanceBomb(.57);
      }
      if(bombFlash||bombIn||!balls.includes(tiny)||balls.length!==11||balls.some(b=>b.k))throw Error('cascade did not finish');
      catchBox('bomb');drawStatus();if(bombIn||bombFlash||!$('bomb-readout').hidden)throw Error('phantom tiny-only explosion');
    }finally{sfx=play;}
    const a=new OfflineAudioContext(1,48000,48000);for(const name of Object.keys(sampleBank)){const wave=sampleBuffer(a,name).getChannelData(0);if(!wave.some(n=>Math.abs(n)>.02)||wave.some(n=>!Number.isFinite(n)||Math.abs(n)>1))throw Error('invalid cue '+name);}
  });
  await p.evaluate(()=>{
    stage=2;loadStage();setMode('playing');const heard=[],play=sfx;sfx=k=>heard.push(k);
    try{
      const first={x:player.x,y:ground-20},other={...first};gulls=[first,other];checkGullTouches();
      if(heard.join()!=='hurt'||!first.hitHero||other.hitHero)throw Error('simultaneous hero gull hit');
      first.x=0;gullTime=9.999;checkGullTouches();first.x=player.x;gullTime=10;gulls=[first];checkGullTouches();
      if(heard.length!==1)throw Error('hero cooldown or repeat hit');gulls.push(other);checkGullTouches();if(heard.length!==2||!other.hitHero)throw Error('other gull after ten seconds');
      gulls=[];togglePause();activity();const t=time,at=balls[0].x,bay=bayTime,gt=gullTime;fire();step(.999);step(.001);
      // Harbor motion is deliberately exempt from the resume hold, so only the
      // simulation clock, ball and input pause.
      if(time!==t||gullTime!==gt||balls[0].x!==at||shots.length||resumeHold)throw Error('resume freeze');step(.01);fire();if(time===t||shots.length!==1||heard.at(-1)!=='shot')throw Error('resume release');
      snacks=[{kind:1,x:player.x,y:ground-10}];collectSnacks();if(heard.at(-1)!=='crunch')throw Error('fruit sound');shotLock=1;const tethers=shots.length;fire();if(heard.at(-1)!=='error'||shots.length!==tethers)throw Error('jam error feedback');shotLock=0;
      dropBoost('clock',player.x,ground-18);updatePickup(0);if(heard.at(-1)!=='clock')throw Error('clock pickup sound');heard.length=0;clockLeft=1.01;step(.02);if(heard.join()!=='clock')throw Error('clock tick');
      lives=1;shield=false;invul=0;shots=[];bricks=[];balls=[newBall(player.x,ground-16,1,0,0)];heard.length=0;step(.001);step(.421);step(.1);if(mode!=='knockout'||heard.join()!=='balloon,hurt,gameover')throw Error('crying voice timing: '+mode+' '+heard);
    }finally{sfx=play;}
    const draws=[],paint=ctx.drawImage;try{ctx.drawImage=c=>draws.push(c.width);
      for(const f of [0,.125,.5,.875,1])drawBallShadow({x:50,y:ground-10-ground*f,r:10});
    }finally{ctx.drawImage=paint;}if(draws.join()!=='96,96,48,24,12,6,6')throw Error('shadow resolution blend');
  });
  await p.evaluate(()=>{
    loadStage();const style=getComputedStyle(document.querySelector('.hud'));if(style.backgroundImage!=='none'||style.backgroundColor!=='rgba(0, 0, 0, 0)')throw Error('HUD shade');
    pickups=[];dropSourceLoot('gull',40,60,()=>0);overtime=true;dropSourceLoot('gull',40,60,()=>0);overtime=false;dropBoost('clock',40,60);updatePickup(.1);
    if(Math.abs(pickups.at(-1).dy*.325-pickups[0].dy)>1e-8||pickups[0].fallFactor!==.325||pickups.find(p=>p.kind==='life').fallFactor!==.5)throw Error('gull crate gravity');
    snacks=[{kind:1,x:40,y:60,vy:7.5*.65,age:0}];moveSnacks(.1);if(Math.abs(snacks[0].vy-19.25*.65)>1e-8||snacks[0].age!==.1)throw Error('gull snack fall');
    const old=sfx;let cue;try{sfx=k=>cue=k;dropBoost('speed',player.x,ground-18);updatePickup(0);if(!speedBoots||cue!=='engine')throw Error('boots rev');}finally{sfx=old;}
    if(atob(sampleBank.shot).length/88200>.131)throw Error('long shot');
  });
  await p.evaluate(()=>{
    // Inspect the silhouette's draw transform without the body's stairs/hurt transforms.
    const original=ctx.drawImage,oldFeet=player.feet,samples=[];ctx.save();ctx.resetTransform();
    // The cast shadow reuses the posed body tile and stays on the floor.
    try{ctx.drawImage=(img,x,y)=>{if(x<0&&y<0)samples.push([img.width,ctx.getTransform().e,ctx.getTransform().f]);};
      player.feet=ground;drawPlayerShadow();player.feet=ground*.625;drawPlayerShadow();player.feet=ground*.3;drawPlayerShadow();
    }finally{ctx.drawImage=original;ctx.restore();player.feet=oldFeet;}
    if(samples.length!==3||!samples.every(s=>s[0]>0)||samples.some(s=>s[2]<ground||s[2]>ground+5))throw Error('hero floor projection/mips');
    if(groundSlope(W*.05)>=0||groundSlope(W*.95)<=0)throw Error('cast towards light');
    stage=4;score=5400;continuesLeft=maxContinues;
    for(let remaining=3;remaining>0;remaining--){lives=0;finish('Out of lives.');if($('action').textContent!=='Continue?')throw Error('continue prompt');activity();
      if(mode!=='countdown'||stage!==4||score!==5400||lives!==3||continuesLeft!==remaining-1||Number($('continues').textContent)!==continuesLeft)throw Error('bad continue');}
    finish('Out of lives.');if($('action').textContent!=='Play again'||$('primary').disabled||!$('main-menu').offsetWidth)throw Error('missing replay options');$('primary').click();if(mode!=='world'||continuesLeft!==3||stage||score||lives!==3)throw Error('new run');
  });
  await p.evaluate(()=>{
    stage=6;loadStage();setMode('playing');const hi={u:.72,y:90,large:true,railSides:rightRail},lo={u:.72,y:240,large:true};
    bricks=[hi,lo,{u:.72,y:66,large:false}];planStairs();
    if(!hi.railTop||lo.railTop||lo.railSides!==hi.railSides)throw Error('duplicated stacked shaft');
    player.x=edgeOf(hi,-1);useStairs();if(player.climb)throw Error('climbed nonexistent side');
    player.x=edgeOf(hi,1);const travel=(down,end)=>{const key=down?'descend':'climb';held[key].add('shaft');
      for(let i=0;i<700&&player.deck!==end;i++)moveOnStairs(1/120);held[key].clear();if(player.deck!==end)throw Error('missed shared shaft stop');};
    // A crossing on the outside half of a rail stops the climb, can be
    // shot from that rung, and no longer blocks once its actual brick is gone.
    balls=[];gulls=[];snacks=[];
    const barrier={u:(edgeOf(lo,1)+12)/W,y:lo.y+25,large:false,wood:0};bricks.push(barrier);
    held.climb.add('shaft');useStairs();for(let n=0;n<240;n++)moveOnStairs(1/120);
    if(player.climb?.block!==barrier||player.feet<=barrier.y)throw Error('walked through glass');
    fire();const arrow=shots.pop();arrow.tip=0;const impact=arrowContact(arrow);
    if(impact?.kind!=='brick'||bricks[impact.i]!==barrier||arrow.x!==player.x)throw Error('blocked rung cannot shoot glass');
    hitBrick(impact.i);held.climb.clear();
    travel(false,lo);travel(false,hi);travel(true,lo);
    for(const ot of [false,true]){loadStage();setMode('playing');overtime=ot;time=20;
      balls=Array.from({length:25},()=>newBall(40,ground-9,0,0,0));advanceDog(.01);pup.x=40;
      const before=kikaBites;for(let n=0;n<32;n++){for(const b of balls)b.x=pup.x;advanceDog(2.1);}
      if(before>1||kikaBites!==20||balls.length!==5)throw Error('stage bite cap');
    }
    loadStage();if(kikaBites!==0)throw Error('bite allowance not reset');shield=true;clearStage();if(clearAura!==1||clearAuraOpacity()!==1||shield)throw Error('clear shield snapshot');
    advanceCheer(.9);if(Math.abs(clearAuraOpacity()-.5)>.001)throw Error('shield fade midpoint');advanceCheer(1);if(clearAuraOpacity()!==0)throw Error('shield never faded');
    loadStage();if(celebrationScale()!==1||heroAura())throw Error('fresh round visuals');shield=true;greenLeft=.25;if(heroAura()!==3)throw Error('missing combined aura');greenLeft=0;if(heroAura()!==1)throw Error('lost blue aura');shield=false;greenLeft=2;if(heroAura()!==2)throw Error('lost green aura');clearStage();cheerTime=3;if(celebrationScale()!==1.55)throw Error('solo clear size');
    stage=0;loadStage();setMode('playing');
  });
  const campaign=await p.evaluate(()=>{
    stage=0;lives=3;loadStage();setMode('playing');const counts=[],paces=[];
    for(let i=0;i<10;i++){
      if(stage!==i||mode!=='playing')throw Error('stage progression');
      if($('scenery').dataset.clock!==String(i+1)||getComputedStyle(document.querySelector('.coastal-art')).backgroundImage==='none')throw Error('missing stage artwork');
      counts.push(balls.length);paces.push(stages[i].pace);draw();
      if(!balls.some(b=>b.k===3)||pickups.length||shield||breakLeft||twinArrows||speedBoots)throw Error('stage setup / upgrade reset');
      if(i===9 && balls.filter(b=>b.k===3&&b.r===43.7*.95*.90).length!==5)throw Error('finale must start with five large balls');
      // Deterministic integration scenario, independent of the natural rolls.
      dropPlan=new Map([[1,'arrows'],[2,'shield'],[3,'shield']]);
      invul=10;pop(0);pop(0);pop(0);
      if(pickups.map(p=>p.kind).join()!=='arrows,shield,shield'||!auraIcon.naturalWidth||!upgradeIcon.naturalWidth)throw Error('separate drops');
      for(const p of pickups)p.x=player.x;
      for(let n=0;n<360&&!(twinArrows&&shield);n++)step(1/120);
      bricks=[]; // Isolate the remaining independent-arrow checks from random obstacles.
      for(let n=0;n<360&&pickups.length;n++)step(1/120);
      if(!twinArrows||!shield||pickups.length)throw Error('collection / duplicate');
      draw();player.x=W*.5;invul=0;
      const hp=lives;
      const touch=()=>{balls=[newBall(player.x,ground-17,1,0,0)];step(1/120);};
      touch();draw();if(shield||!breakLeft||lives!==hp||invul!==1)throw Error('shield did not absorb one touch');
      setMode('paused');step(.3);if(invul!==1||breakLeft!==breakTime)throw Error('paused shield timer');setMode('playing');
      for(let n=0;n<119;n++)touch();
      if(lives!==hp||breakLeft)throw Error('shield break / grace interval');
      touch();touch();if(lives!==hp-1)throw Error('damage not restored after one second');
      lives=hp;player.x=30;pickups.push({kind:'shield',x:30,y:ground-pickupRadius,dy:0,groundTime:0});step(1/120);
      if(!shield||pickups.length)throw Error('second shield not collectible');
      dropPlan.clear();
      const tap=()=>{pressed('fire','test');unpress('fire','test');};
      player.x=W*.3;balls=[newBall(32,80,0,0,0)];tap();step(1/120);
      if(shots.length!==1)throw Error('one press must fire exactly one arrow');
      const first=shots[0];player.x=W*.7;tap();tap();
      if(shots.length!==2||first.x===shots[1].x||first.age<=shots[1].age)throw Error('independent second shot / capacity');
      balls.push(newBall(first.x,ground-30,0,0,0));step(1/120);tap();
      if(shots.length!==1||reels.length!==1)throw Error('retracting rope must occupy its slot');
      const second=shots[0];if(first.gold||!second.gold||reels[0].gold)throw Error('wrong twin cable finish');for(let n=0;n<18;n++)step(1/120);
      player.x=W*.5;tap();
      if(shots.length!==2||shots[0]!==second||reels.length)throw Error('reuse one free slot before other arrow disappears');

      balls=shots.map(s=>newBall(s.x,ground-30,0,0,0));step(1/120);
      if(mode!=='clear')throw Error('missing celebration');
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));
      window.dispatchEvent(new PointerEvent('pointerdown'));advanceCheer(2,clearDeadline-3000);togglePause();advanceCheer(2.999,clearDeadline-1);
      if(mode!=='paused'||cheerTime!==2||canEnterNextStage()||stage!==i||shots.length)throw Error('five-second controls lock');
      advanceCheer(.001,clearDeadline);if(i===9){if(mode!=='won')throw Error('final victory');activity();advanceWorld(6);}
      else{advanceCheer(10);if(mode!=='clear'||$('next-stage').hidden)throw Error('not waiting for fresh tap');
        window.dispatchEvent(new MouseEvent('click'));if(mode!=='clear')throw Error('held early tap leaked');
        window.dispatchEvent(new PointerEvent('pointerdown'));window.dispatchEvent(new MouseEvent('click'));if(stage!==i+1||mode!=='countdown'||countEnd!==3)throw Error('next stage tap leaked');}
      advanceCountdown(2.99);if(mode!=='countdown'||shots.length)throw Error('short stage intro');advanceCountdown(.011);
    }
    if(stage!==0||balls.length!==1)throw Error('restart did not reset campaign');
    return {counts,paces,fastest:198*paces[9]};
  });
  assert.deepEqual(campaign.counts,[1,2,3,4,5,6,7,8,9,10]);
  assert.deepEqual(campaign.paces,[.56,.62,.6575,.69125,.725,.75125,.7775,.80375,.83,.8525].map(n=>n*.85*.85));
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
  // All five labeled instruments and both controls must fit with a full
  // health bar, maximum three-digit timer and optional FPS on small phones.
  for(const width of [320,390,844]){
    await p.setViewportSize({width,height:width===844?390:844});
    await p.evaluate(async()=>{setMode('paused');lives=5;time=135;updateHUD(true);await document.fonts.ready;
      if(!document.fonts.check('16px QuayCircuit','0123456789'))throw Error('missing circuit digits');
      const labels=Array.from(document.querySelectorAll('.circuit-bank .stat>span'),n=>n.textContent);
      if(!fpsBadge.closest('.circuit-flight')||!$('pause').closest('.circuit-status')||$('stage').textContent!==two(stage+1))throw Error('stage or integrated pause');
      if(labels.join()!=='FPS,SCORE,STAGE,TIME,LIVES,CONTINUES')throw Error('missing HUD label');
      for(const visible of [false,true]){
        fpsBadge.hidden=!visible;
        const fieldRect=$('cabinet').getBoundingClientRect(),left=document.querySelector('.circuit-flight').getBoundingClientRect(),right=document.querySelector('.circuit-status').getBoundingClientRect();
        if(visible){const badge=fpsBadge.getBoundingClientRect(),score=$('score').parentElement.getBoundingClientRect();if(badge.width<=0||badge.left<left.left||badge.top<left.top||badge.bottom>left.bottom||badge.right>score.left+.5)throw Error('FPS over instrument');}
        if(Math.abs((left.left-fieldRect.left)-(fieldRect.right-right.right))>2)throw Error('asymmetric HUD '+innerWidth+' '+[left.left-fieldRect.left,fieldRect.right-right.right]);
        const boxes=[...document.querySelectorAll('.circuit-bank')].map(n=>n.getBoundingClientRect());
        if(boxes.some((r,i)=>r.left<0||r.right>innerWidth+.5||boxes.slice(i+1).some(b=>Math.min(r.right,b.right)-Math.max(r.left,b.left)>1&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>1)))throw Error('HUD overflow or overlap');
      }fpsBadge.hidden=!showFPS;
    });
  }
  await p.setViewportSize({width:390,height:844});
  // Re-enter all ten stages through actual Continue flow, with a rendered
  // countdown and some live simulation each time. Then recover an injected
  // paint failure on the live RAF (no extra charge or lost checkpoint).
  await p.evaluate(()=>{for(stage=0;stage<10;stage++){
    score=5400;lives=0;continuesLeft=3;finish('Out of lives.');activity();draw();advanceCountdown(3);
    for(let i=0;i<24;i++){step(1/120);draw();}if(stageFault||mode!=='playing'||continuesLeft!==2)throw Error('continue stress');
  }stage=9;beginStage();const real=draw;draw=()=>{draw=real;throw Error('injected recovery probe');};});
  await p.waitForFunction(()=>stageFault&&$('action').textContent==='Retry stage');await p.click('#primary');
  await p.waitForFunction(()=>!stageFault&&mode==='countdown'&&countTime>.05&&continuesLeft===2&&stage===9&&score===5400);
  await p.evaluate(()=>{stage=0;beginStage();advanceCountdown(3);});
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await p.locator('#harbor-motion').count(),0);
  await p.evaluate(()=>setMode('paused'));
  const pausedTime=await p.evaluate(()=>bayTime);
  await p.waitForFunction(t=>bayTime>t+.1,pausedTime);
  assert.equal(await p.locator('.tide').isVisible(), true);
  assert.deepEqual(errors, []);
  // A WebView without WebGL still plays: the baked pose atlas covers every
  // actor, and the game must not throw or stall when Sculpt is unavailable.
  const fallback=await browser.newPage();await fallback.addInitScript(()=>{
    const real=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,...a){return /webgl/.test(k)?null:real.call(this,k,...a);};
  });
  const fallbackErrors=[];fallback.on('pageerror',e=>fallbackErrors.push(e.message));
  await fallback.goto(pathToFileURL(resolve(process.argv[2] || 'PopAttack.html')).href);
  await fallback.evaluate(()=>{worldTime=worldDuration;});
  await fallback.waitForTimeout(600);await fallback.click('#primary');
  await fallback.waitForFunction(()=>mode==='countdown'||mode==='playing');
  await fallback.evaluate(()=>{advanceCountdown(3);mode='playing';player.moving=true;draw();draw();});
  assert.equal(await fallback.evaluate(()=>Sculpt.unavailable()),true);
  assert.deepEqual(fallbackErrors,[]);
  await fallback.close();
} finally {
  await browser.close();
}
