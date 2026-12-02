// Real browser coverage for the three beam paths, controls, gap and poses.
// Pass an HTTP URL, standalone HTML, or an extracted APK assets/index.html.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const input=process.argv[2]||'http://127.0.0.1:3013/';
const entry=/^(https?:|file:)/.test(input)?input:pathToFileURL(resolve(input)).href;
const args=JSON.parse(process.env.CHROME_ARGS||JSON.stringify([
 '--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle',
 '--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'
]));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args});
const scenarios=(process.env.ENERGY_CONTEXTS||'normal,low').split(',');
try{
 for(const scenario of scenarios){
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  if(entry.startsWith('file:'))await context.setOffline(true);
  await context.addInitScript(low=>{
    localStorage.setItem('pop-panic-low',low?'on':'off');
    window.requestAnimationFrame=()=>0;
  },scenario==='low');
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(entry,{waitUntil:'load',timeout:180000});
  await page.evaluate(async()=>{activity();await energyWarmup;beginStage();advanceCountdown(3);});
  assert.deepEqual(await page.evaluate(()=>energyLoadFailures),[],`${scenario}: image decoding`);
  await page.evaluate(()=>{
    window.prepareDirectional=()=>{
      releaseAll();stage=0;loadStage();setMode('playing');
      player.x=W/2;player.feet=ground;player.climb=null;player.deck=null;
      balls=[newBall(35,60,3,0,1)];ballStartHold=100;invul=100;
      bricks=[];gulls=[];snacks=[];shots=[];reels=[];pickups=[];
      shield=false;greenLeft=0;shotLock=0;resumeHold=0;setTwinArrows(false);
    };
    prepareDirectional();
  });

  // The chosen touch sector is sampled only on Fire; moving the stick later
  // cannot bend an already-launched beam or steal the fire finger.
  const touch=await page.evaluate(()=>{
    const area=$('cabinet'),box=area.getBoundingClientRect(),cy=box.top+box.height*.6;
    const moveX=box.left+box.width*.25,fireX=box.left+box.width*.75;
    const send=(type,id,x,y)=>area.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,
      pointerId:id,clientX:x,clientY:y,button:0}));
    send('pointerdown',1,moveX,cy);send('pointermove',1,moveX+35,cy-35);
    send('pointerdown',2,fireX,cy);const first={dir:shots[0].dir,owner:analog.owner,fire:firePointers.size};
    send('pointermove',1,moveX-35,cy-35);const changed={dir:shots[0].dir,axis:analog.x};
    const start={...energyPath(shots[0])};for(let i=0;i<12;i++)step(1/120);
    const after=energyPath(shots[0]);send('pointerup',2,fireX,cy);send('pointerup',1,moveX-35,cy-35);
    const neutral={x:analog.x,y:analog.y,owner:analog.owner,hidden:stick.hidden,thumb:stick.firstElementChild.style.transform};
    shots=[];reels=[];fire();const neutralFire={dir:shots[0].dir,originY:shots[0].originY,feet:player.feet};
    return {first,changed,start,after,neutral,neutralFire,empty:firePointers.size,owner:analog.owner};
  });
  // Movement-driven shooting: the rightward drag walks right, so the fire
  // launches the up-right diagonal; moving the stick afterwards cannot
  // bend the already-launched beam.
  assert.deepEqual(touch.first,{dir:1,owner:1,fire:1});
  // The 360-degree stick keeps the exact deflection direction: a 45-degree
  // drag reports +-sqrt(1/2) per axis instead of a snapped sector.
  assert.equal(touch.changed.dir,1);
  assert.ok(Math.abs(touch.changed.axis+Math.SQRT1_2)<1e-12,`diagonal axis ${touch.changed.axis}`);
  assert.ok(Math.abs(touch.after.length-32.14)<1e-5,'same 321.4-unit/s travel at 45 degrees');
  assert.ok(Math.abs((touch.after.endX-touch.start.x)+(touch.after.endY-touch.start.y))<1e-5,'45-degree up-right ray');
  assert.equal(touch.empty,0);assert.equal(touch.owner,null);
  assert.deepEqual(touch.neutral,{x:0,y:0,owner:null,hidden:true,thumb:'translate(0px, 0px)'},
    'lifting the movement finger immediately neutralizes both axes and visibly recenters the thumb');
  assert.equal(touch.neutralFire.dir,0,'a fire after releasing movement aims vertical');
  assert.equal(touch.neutralFire.originY,touch.neutralFire.feet,'vertical shot begins at the feet line');

  // Exercise trusted Chromium multi-touch and pointer capture in both layouts.
  const cdp=await context.newCDPSession(page);
  const sendTouch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  for(const reversed of [false,true]){
    await page.evaluate(reversed=>{prepareDirectional();reverseControls=reversed;touchLayout();},reversed);
    const stick={id:11,x:reversed?700:140,y:320},fireFinger={id:12,x:reversed?140:700,y:320};
    const moved={...stick,x:stick.x+(reversed?-40:40),y:stick.y-40};
    await sendTouch('touchStart',[stick]);await sendTouch('touchMove',[moved]);
    await sendTouch('touchStart',[moved,fireFinger]);
    const observed=await page.evaluate(()=>({x:analog.x,y:analog.y,dir:shots[0]?.dir,fire:firePointers.size}));
    assert.ok(Math.abs(observed.x-(reversed?-Math.SQRT1_2:Math.SQRT1_2))<1e-12&&Math.abs(observed.y+Math.SQRT1_2)<1e-12,
      `trusted diagonal touch axes, including reversed layout: ${JSON.stringify(observed)}`);
    assert.deepEqual([observed.dir,observed.fire],[reversed?-1:1,1],'trusted touch fire follows the walking direction');
    await sendTouch('touchEnd',[]);
    assert.deepEqual(await page.evaluate(()=>[analog.owner,firePointers.size,analog.x,analog.y]),[null,0,0,0]);
  }
  await page.evaluate(()=>{reverseControls=false;touchLayout();});

  const sectors=await page.evaluate(()=>{
    const values=[];
    for(const [x,y] of [[-1,-1],[1,-1],[0,-1],[-1,0],[1,0],[0,0],[-1,1],[1,1],[0,1]]){
      // dirX mirrors what analog.js latches: the sign of a deflection past
      // the 25% direction band.
      prepareDirectional();analog.x=x;analog.y=y;analog.dirX=Math.abs(x)>=.25?Math.sign(x):0;fire();values.push(shots[0].dir);
    }
    return values;
  });
  // Movement-driven shooting: the latched sideways direction fires the
  // diagonal in that direction; otherwise vertical.
  assert.deepEqual(sectors,[-1,1,0,-1,1,0,-1,1,0],'beam direction follows horizontal movement only');
  const boundaries=await page.evaluate(()=>{
    const at=deg=>{const a=deg*Math.PI/180;prepareDirectional();
      analog.x=Math.sin(a);analog.y=-Math.cos(a);
      analog.dirX=Math.abs(Math.sin(a))>=.25?Math.sign(Math.sin(a)):0;
      fire();return shots[0].dir;};
    return [at(19),at(21),at(69),at(71),at(-19),at(-21),at(-69),at(-71),at(170),at(-170)];
  });
  // sin(19 deg)=.33 already crosses the 25% walking dead zone; sin(170)=.17
  // does not, so steep-down deflections stand still and fire vertical.
  assert.deepEqual(boundaries,[1,1,1,1,-1,-1,-1,-1,0,0],'direction tracks the walking dead zone, not aim zones');
  const keys=await page.evaluate(()=>{
    const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
    prepareDirectional();key('keydown','ArrowUp');key('keydown','ArrowLeft');key('keydown','Space');
    const left=shots[0].dir;key('keyup','Space');key('keyup','ArrowLeft');key('keyup','ArrowUp');
    prepareDirectional();key('keydown','KeyE');key('keydown','KeyD');key('keydown','Space');
    const right=shots[0].dir;key('keyup','Space');key('keyup','KeyD');key('keyup','KeyE');
    return [left,right,held.left.size,held.climb.size,held.fire.size];
  });
  assert.deepEqual(keys,[-1,1,0,0,0],'keyboard movement picks the diagonal');

  const poses=await page.evaluate(()=>{
    const results=[];
    // Leading arm (user-corrected): moving left raises the mirrored
    // viewer-left arm (pose -1); moving right the unmirrored viewer-right
    // arm (+1); standing fires two-handed.
    for(const move of [-1,0,1]){
      prepareDirectional();
      analog.x=move;analog.y=0;analog.dirX=move;
      const feet=player.feet;fire();
      const initial={...shots[0]};draw();const first={...heroPaintRect};
      releaseAll();for(let i=0;i<12;i++)step(1/120);draw();
      results.push({dir:move,feet,initial,first,after:{...heroPaintRect},shot:{...shots[0]}});
    }
    return results;
  });
  const shotSource=dir=>dir?'matched-shoot-diagonal':'matched-shoot-up';
  for(const item of poses){
    assert.equal(item.initial.age,0,'beam launches immediately');
    assert.equal(item.initial.dir,item.dir,'the beam follows the walking direction');
    assert.equal(item.initial.tip,item.initial.originY,'beam begins at its fixed base');
    // Diagonal and horizontal show their raised/level-palm pose at once on
    // the fixed body pivot; only the two-handed vertical shot keeps the
    // brief raise transition.
    assert.equal(item.first.source,item.dir?shotSource(item.dir):'matched-raise-both','direction-specific raise starts immediately');
    assert.equal(item.first.mirrored,item.dir<0);
    if(item.dir){
      // The authored ~59-degree arm and diagonal ray share the leading palm.
      assert.ok(Math.sign(item.dir)*(item.initial.x-item.first.x)>5,'diagonal origin sits at the leading palm, not the body center');
      assert.ok(Math.abs(item.first.palm.x-item.shot.x)<.2,'diagonal palm and fixed beam coincide at launch');
    }else{
      assert.equal(item.initial.originY,item.feet,'vertical beam starts on the local floor line');
    }
    assert.equal(item.after.source,shotSource(item.dir));
    assert.equal(item.after.mirrored,item.dir<0);
    assert.equal(item.after.shotDirection,item.dir);
    if(item.dir){
      assert.ok(Math.abs(item.after.palm.x-item.shot.x)<.3,'active diagonal palm stays at the fixed launch point');
      assert.ok(Math.abs(item.after.palm.y-item.shot.originY)<.6,'diagonal palm recoil stays near muzzle');
    }else assert.equal(item.shot.originY,item.feet,'vertical origin stays on the feet line');
  }
  const gait=await page.evaluate(()=>{
    prepareDirectional();const start=player.x;held.right.add('walk');for(let i=0;i<60;i++)step(1/120);draw();
    return {distance:player.x-start,stride:heroWalkStride,rect:{...heroPaintRect},
      authored:energyMeta.states['walk-matched'].cadenceDistancePerCycle*heroUnit};
  });
  assert.ok(Math.abs(gait.distance-61.6)<1e-5,'walking speed is unchanged');
  assert.ok(Math.abs(gait.stride-81.9)<1e-5&&gait.stride===gait.authored,'half-speed distance-driven cadence');
  assert.equal(gait.rect.source,'walk-matched');

  // Test each finite ray against round targets, its lower cap, its advancing tip,
  // and obstructions deliberately presented in the wrong array order.
  const geometry=await page.evaluate(()=>{
    prepareDirectional();const out=[];
    for(const dir of [-2,-1,0,1,2]){
      const s={x:W/2,originY:ground-53,base:ground-1,tip:ground-53-180,travel:180,dir,age:0};
      const path=energyPath(s),at=(d)=>beamPoint(path,d),normal={x:-path.dy,y:path.dx};
      const on=at(70),beyond=at(path.length+12),lower={x:s.x,y:s.originY+8};
      balls=[{x:on.x,y:on.y,r:5}];bricks=[];gulls=[];snacks=[];const hit=arrowContact(s);
      balls=[{x:on.x+normal.x*7.1,y:on.y+normal.y*7.1,r:5}];const off=arrowContact(s);
      balls=[{x:beyond.x,y:beyond.y,r:5}];const beyondHit=arrowContact(s);
      balls=[{x:lower.x,y:lower.y,r:5}];const under=arrowContact(s);
      balls=[{x:s.x,y:s.originY+6.9,r:5}];const cap=arrowContact(s);
      const near=at(60),far=at(120);
      const tile={u:near.x/W,y:near.y,large:false,columns:1};
      const deck={u:far.x/W,y:far.y,large:true,columns:1};
      balls=[{x:at(155).x,y:at(155).y,r:5}];bricks=[deck,tile];
      const ordered=arrowContact(s);
      balls=[{x:at(15).x,y:at(15).y,r:5}];const ballFirst=arrowContact(s);
      balls=[];bricks=[];gulls=[{x:near.x,y:near.y}];const gull=arrowContact(s);
      gulls=[];snacks=[{x:near.x,y:near.y,kind:0}];const snack=arrowContact(s);
      out.push({dir,path,hit,off,beyondHit,under,cap,ordered,ballFirst,gull,snack});
    }
    // The painted tip glow can meet a reinforced beam up to 8 units ahead.
    const s={x:W/2,originY:300,tip:300-39,dir:0},deck={u:.5,y:250,large:true};
    balls=[];gulls=[];snacks=[];bricks=[deck];const head=arrowContact(s);
    return {out,head};
  });
  for(const item of geometry.out){
    assert.equal(item.hit?.kind,'ball',`${item.dir}: ball on beam`);
    assert.equal(item.off,null,`${item.dir}: outside beam width`);
    assert.equal(item.beyondHit,null,`${item.dir}: beyond advancing tip`);
    assert.equal(item.under,null,`${item.dir}: clear space below lower cap`);
    assert.equal(item.cap?.kind,'ball',`${item.dir}: ball touching lower cap`);
    assert.equal(item.ordered?.kind,'brick');assert.equal(item.ordered.i,1,'nearest brick wins');
    assert.equal(item.ballFirst?.kind,'ball');
    assert.equal(item.gull?.kind,'gull');assert.equal(item.snack?.kind,'snack');
  }
  assert.equal(geometry.head?.kind,'brick','reinforced head clearance');

  const gap=await page.evaluate(()=>{
    prepareDirectional();analog.x=1;analog.dirX=1;fire();const s=shots[0];s.tip=s.originY-150;
    const startX=s.x;player.x=Math.min(W-15,startX+120);ballStartHold=0;
    const moving=newBall(startX-6,ground-sizes[0],0,1,0,0,1,400);
    balls=[moving,newBall(30,60,3,0,1)];const before=score;
    let crossed=false,minimumClearance=Infinity;
    for(let i=0;i<12;i++){
      step(1/120);crossed ||= moving.x>startX;
      minimumClearance=Math.min(minimumClearance,moving.y-moving.r-s.originY);
    }
    const passed={crossed,alive:balls.includes(moving),score:score-before,minimumClearance,shots:shots.length};
    // Diagonal palm beams retain a clear lower gap; it does not disable the normal player hitbox.
    shots=[];reels=[];balls=[newBall(player.x,ground-sizes[0],0,0,0),newBall(30,60,3,0,1)];
    invul=0;shield=false;greenLeft=0;ballStartHold=100;const oldLives=lives;step(1/120);
    return {passed,oldLives,lives};
  });
  assert.equal(gap.passed.crossed,true);assert.equal(gap.passed.alive,true);
  assert.equal(gap.passed.score,0);assert.ok(gap.passed.minimumClearance>2);
  assert.equal(gap.lives,gap.oldLives-1,'body contact still costs a life');

  const ladder=await page.evaluate(()=>{
    prepareDirectional();stage=2;loadStage();setMode('playing');balls=[newBall(30,60,3,0,1)];ballStartHold=100;invul=100;
    const deck=stairDecks[0];player.x=edgeOf(deck,deck.railSides[0]);useStairs();
    held.climb.add('hold');for(let i=0;i<35;i++)step(1/120);held.climb.clear();draw();
    analog.x=-1;analog.y=-1;analog.dirX=-1;shots=[];reels=[];fire();draw();
    const result={on:!!player.climb,dir:shots[0]?.dir,source:heroPaintRect.source,origin:shots[0]?.originY,
      expected:player.feet};
    shots=[];reels=[];player.climb.transfer={t:0};fire();result.duringTransfer=shots.length;
    player.climb.transfer=null;return result;
  });
  assert.equal(ladder.on,true);assert.equal(ladder.dir,0);assert.equal(ladder.source,'matched-climb');
  assert.equal(ladder.origin,ladder.expected);assert.equal(ladder.duringTransfer,0);
  const blockedLadder=await page.evaluate(()=>{
    prepareDirectional();stage=2;loadStage();setMode('playing');
    const deck=stairDecks[0],side=deck.railSides[0],rail=edgeOf(deck,side);
    const obstacle={u:(rail+2*side)/W,y:ground-70,large:false,columns:1};
    bricks=[deck,obstacle];player.x=rail;player.feet=ground-42;player.deck=null;
    player.climb={deck,side,off:0};held.climb.add('block');moveOnStairs(1/120);
    const blocked=player.climb?.block===obstacle;shots=[];reels=[];fire();
    const shot=shots.pop();shot.tip=0;shot.travel=shot.originY;const hit=arrowContact(shot);
    return {blocked,origin:shot.originY,feet:player.feet,gapFromGround:ground-player.feet,
      hitsObstacle:hit?.kind==='brick'&&bricks[hit.i]===obstacle,onLadder:!!player.climb};
  });
  assert.equal(blockedLadder.blocked,true);assert.equal(blockedLadder.origin,blockedLadder.feet);
  assert.equal(blockedLadder.gapFromGround,42);assert.equal(blockedLadder.hitsObstacle,true);
  assert.equal(blockedLadder.onLadder,true,'vertical ladder beam starts at the rung/feet line and reaches glass above');

  // At a narrow stage-five stacked landing the clear shaft no longer acts as
  // solid timber. The separate ground-side firing lane still clears glass.
  const groundLane=await page.evaluate(()=>{
    const savedWidth=W,random=Math.random;
    try{
      W=175;Math.random=()=>.999;stage=4;loadStage();setMode('playing');
      balls=[newBall(30,50,3,0,1)];ballStartHold=1000;invul=1000;gulls=[];snacks=[];
      const deck=bricks.find(b=>b.large&&b.y===101);
      // The stage-five top deck moved down to clear the hero's head, so the clay
      // beside this landing shifted too: take the right-lane course nearest it.
      const target=bricks.filter(b=>!b.large&&b.u*W>W/2).sort((a,b)=>Math.abs(a.y-deck.y)-Math.abs(b.y-deck.y))[0];
      if(!deck||!target)throw Error('missing stacked-landing test fixture');
      player.x=target.u*W-brickWidth(target)/2;player.feet=160.9;player.deck=null;
      player.climb={deck,side:1,off:0};fire();const ladderShot=shots.pop();ladderShot.tip=0;ladderShot.travel=ladderShot.originY;
      const first=arrowContact(ladderShot),blockedByDeck=first?.kind==='brick'&&bricks[first.i]===deck;
      player.climb=null;player.falling=false;player.deck=null;player.feet=ground;
      player.x=deck.u*W+brickWidth(deck)/2+4.3;
      let attempts=0,unchanged=false;
      while(bricks.includes(target)&&attempts++<20){
        const count=bricks.length;shots=[];reels=[];fire();
        for(let i=0;i<500&&(shots.length||reels.length);i++)step(1/120);
        if(bricks.length===count){unchanged=true;break;}
      }
      return {blockedByDeck,removed:!bricks.includes(target),attempts,unchanged};
    }finally{W=savedWidth;Math.random=random;}
  });
  assert.equal(groundLane.blockedByDeck,false,'the clear shaft is not blocked by the lower landing');
  assert.equal(groundLane.removed,true,'a real ground-side firing lane clears that glass');
  assert.equal(groundLane.unchanged,false,'each ground shot reaches a breakable course');

  const twin=await page.evaluate(()=>{
    prepareDirectional();setTwinArrows(true);analog.x=-1;analog.y=-1;analog.dirX=-1;fire();
    analog.x=1;analog.dirX=1;fire();const first=shots.map(s=>({dir:s.dir,gold:s.gold}));
    const path=energyPath(shots[0]),near=beamPoint(path,0);
    balls=[{x:near.x,y:near.y,r:5,k:0,c:0},newBall(30,60,3,0,1)];
    // Hit only the first beam's origin; leave the second in flight.
    shots[1].x+=80;ballStartHold=100;step(1/120);
    const middle={shots:shots.length,reels:reels.length,dir:reels[0]?.dir};
    fire();const locked=shots.length;for(let i=0;i<18;i++)step(1/120);fire();
    return {first,middle,locked,after:shots.length};
  });
  assert.deepEqual(twin.first,[{dir:-1,gold:false},{dir:1,gold:true}]);
  assert.deepEqual(twin.middle,{shots:1,reels:1,dir:-1});
  assert.equal(twin.locked,1,'retracting slot cannot be reused');
  assert.equal(twin.after,2,'each independent slot frees after retracting');

  // Sample actual painted pixels, not only the calculated path.
  const paint=await page.evaluate(()=>{
    const old=lowGraphics;lowGraphics=true;canvas.width=canvas.width;ctx.setTransform(1,0,0,1,0,0);
    const samples=[];
    for(const dir of [-2,-1,0,1,2]){
      ctx.clearRect(0,0,canvas.width,canvas.height);
      drawEnergyShot({x:200,originY:200,tip:100,travel:100,dir,age:.2,gold:false});
      const level=Math.abs(dir)===2,sx=level?Math.sign(dir)*30:dir*30,sy=level?200:170;
      const on=ctx.getImageData(200+sx,sy,1,1).data[3];
      const off=ctx.getImageData(200-(sx||-30),sy,1,1).data[3];
      const gap=ctx.getImageData(200,210,1,1).data[3];samples.push({dir,on,off,gap});
    }
    lowGraphics=old;return samples;
  });
  for(const p of paint){assert.ok(p.on>100,`${p.dir}: painted beam`);assert.equal(p.off,0);assert.equal(p.gap,0);}
  assert.deepEqual(errors,[]);
  console.log(`PASS ${scenario}: touch/keyboard aiming, latched rays, poses, gait, lower gap, collisions, ladder, twin slots and painted paths`);
  await context.close();
 }
}finally{await browser.close();}
