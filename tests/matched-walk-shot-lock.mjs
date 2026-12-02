// Focused playback and control-lock checks for the matched 2D walk revision.
// Accepts a source URL, offline HTML, or extracted signed-APK assets/index.html.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const input=process.argv[2]||'http://127.0.0.1:3024/';
const entry=/^(https?:|file:)/.test(input)?input:pathToFileURL(resolve(input)).href;
const args=JSON.parse(process.env.CHROME_ARGS||JSON.stringify([
 '--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle',
 '--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'
]));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args});
const near=(a,b,what,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${what}: ${a} != ${b}`);
const scenarios=(process.env.ENERGY_CONTEXTS||'normal,low').split(',');
try{
 for(const scenario of scenarios){
  const low=scenario==='low';
  const context=await browser.newContext({viewport:{width:844,height:390}});
  if(entry.startsWith('file:'))await context.setOffline(true);
  // Use synchronous WebGL in Normal here; separate integration tests cover
  // the asynchronous worker and its fallback behavior.
  await context.addInitScript(low=>{
    localStorage.setItem('pop-panic-low',low?'on':'off');
    window.requestAnimationFrame=()=>0;if(!low)window.Worker=undefined;
  },low);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(entry,{waitUntil:'load',timeout:180000});
  await page.evaluate(async()=>{
    activity();await energyWarmup;beginStage();advanceCountdown(3);
    window.prepareMatched=()=>{
      releaseAll();stage=0;loadStage();setMode('playing');time=120;resumeHold=0;
      balls=[newBall(30,60,0,0,0)];ballStartHold=1000;invul=1000;
      bricks=[];stairDecks=[];gulls=[];snacks=[];pickups=[];shots=[];reels=[];
      shield=speedBoots=false;greenLeft=shotLock=gullSlow=0;overtime=false;setTwinArrows(false);
      player.x=W/2;player.feet=ground;player.deck=player.climb=null;player.falling=false;player.dy=0;
      resetHeroMotionIfNeeded();
    };
    window.matchedStack=()=>{
      prepareMatched();
      const top={u:.5,y:ground-220,large:true,columns:1,wantLadder:true,railSides:[-1,1],wood:0};
      const mid={u:.5,y:ground-150,large:true,columns:1,wood:0};
      const low={u:.5,y:ground-80,large:true,columns:1,wood:0};
      bricks=[top,mid,low];planStairs();return {top,mid,low};
    };
  });
  assert.deepEqual(await page.evaluate(()=>energyLoadFailures),[],`${scenario}: decode`);

  const gait=await page.evaluate(()=>{
    const out=[];
    for(const side of [-1,1])for(const boost of [false,true]){
      prepareMatched();speedBoots=boost;held[side<0?'left':'right'].add('walk');
      const x=player.x;for(let i=0;i<60;i++)step(1/120);draw();
      out.push({side,boost,distance:player.x-x,stride:heroWalkStride,
        cycle:heroWalkStride/(boost?playerBoostSpeed:playerBaseSpeed),
        walkDistance:heroWalkDistance,rect:{...heroPaintRect}});
    }
    return out;
  });
  for(const g of gait){
    near(g.distance,g.side*(g.boost?154:123.2)*.5,'unchanged movement speed');
    near(g.stride,81.9,'twice the former distance per gait cycle');
    near(g.cycle,81.9/(g.boost?154:123.2),'cadence follows speed');
    near(g.walkDistance,Math.abs(g.distance),'distance-driven phase');
    assert.equal(g.rect.source,'walk-matched');assert.equal(g.rect.mirrored,g.side<0);
    assert.equal(g.rect.turnWidth,1,'matched art keeps its proportions');
    if(g.boost)assert.equal(g.rect.boots?.length,2,'boost effect follows boot landmarks');
  }
  near(gait[0].cycle,.6647727272727273,'base gait is about two-thirds of a second');

  const frames=await page.evaluate(()=>{
    // The gait is a phase of the active variant's frame count: 48 baked
    // frames normally, 24 in the low set.
    const n=energyState('walk-matched').frameCount;
    const out=[],fractions=[];const render=EnergyLighting.render;
    EnergyLighting.render=(...args)=>{if(args[0]===energyStateKey('walk-matched'))fractions.push(args[2]);return render(...args);};
    for(const side of [-1,1]){
      prepareMatched();player.face=side;held[side<0?'left':'right'].add('walk');heroIntensity=1;
      for(let frame=0;frame<n;frame++){
        heroPose=side<0?'walk-left':'walk-right';heroTransition=null;
        heroWalkDistance=heroWalkStride*(frame+.37)/n;draw();
        out.push({side,expected:frame,source:heroPaintRect.source,frame:heroPaintRect.frame,
          mirrored:heroPaintRect.mirrored,width:heroPaintRect.turnWidth});
      }
    }
    EnergyLighting.render=render;return {n,out,fractions};
  });
  for(const f of frames.out){
    assert.equal(f.source,'walk-matched');assert.equal(f.frame,f.expected);
    assert.equal(f.mirrored,f.side<0);assert.equal(f.width,1);
  }
  if(low)assert.equal(frames.fractions.length,0);
  else{assert.equal(frames.n,48,'normal graphics plays the 48 baked frames');
    assert.equal(frames.fractions.length,96);assert.ok(frames.fractions.every(f=>f===0),'no optical-flow leg warping');}

  const groundShots=await page.evaluate(()=>{
    const out=[];
    for(const side of [-1,1])for(const boost of [false,true]){
      prepareMatched();speedBoots=boost;held[side<0?'left':'right'].add('walk');
      for(let i=0;i<30;i++)step(1/120);
      analog.y=-1;const x=player.x,feet=player.feet,distance=heroWalkDistance;fire();
      const shot=shots[0],origin={x:shot.x,y:shot.originY,dir:shot.dir,age:shot.age},lock=heroControlLockRemaining();
      step(.03);
      const during={x:player.x,feet:player.feet,distance:heroWalkDistance,age:heroShotAge,tip:shot.tip};
      step(.04);draw();
      out.push({side,boost,x,feet,distance,origin,lock,during,
        after:{x:player.x,age:heroShotAge,distance:heroWalkDistance,source:heroPaintRect.source},
        beam:{x:shot.x,originY:shot.originY}});
    }
    return out;
  });
  for(const s of groundShots){
    assert.equal(s.origin.dir,s.side,'moving shots fire the diagonal in the walking direction');assert.equal(s.origin.age,0,'shot fires immediately');
    // The leading arm raises (user-corrected): moving right uses the
    // viewer-right palm.
    assert.ok(s.side*(s.origin.x-s.x)>5,'one-arm beam launches from the leading palm, not the body center');
    near(s.lock,.05,'user-selected movement recovery is 50 ms');
    near(s.during.x,s.x,'movement stays locked during the first 30 ms');near(s.during.feet,s.feet,'standing remains on floor');
    near(s.during.distance,s.distance,'walking phase does not advance during the lock');near(s.during.age,.03,'shot pose advances independently');
    assert.ok(s.during.tip<s.origin.y,'beam and world continue during the lock');
    near(s.after.x,s.x+s.side*(s.boost?154:123.2)*.02,'held input resumes in the tick crossing 50 ms');
    near(s.after.distance,s.distance+(s.boost?154:123.2)*.02,'gait advances with recovered movement');
    near(s.after.age,.07,'visual shot animation remains in progress');assert.equal(s.after.source,'matched-shoot-diagonal');
    near(s.beam.x,s.origin.x,'beam x stays at launch');near(s.beam.originY,s.origin.y,'beam y stays at launch');
  }

  const ladder=await page.evaluate(()=>{
    const out=[];
    for(const side of [-1,1])for(const vertical of [-1,1]){
      const {top}=matchedStack(),rail=edgeOf(top,side);
      player.x=rail;player.feet=ground-110;player.climb={deck:top,side,off:0,moving:player.feet};
      held[vertical<0?'climb':'descend'].add('vertical');held.right.add('shuffle');
      fire();const origin={dir:shots[0].dir,x:shots[0].x},lock=heroControlLockRemaining();const x=player.x,feet=player.feet;
      step(.03);
      const during={x:player.x,feet:player.feet,off:player.climb?.off,climbing:!!player.climb};
      step(.04);
      out.push({side,vertical,origin,lock,x,feet,during,
        after:{x:player.x,feet:player.feet,off:player.climb?.off,climbing:!!player.climb}});
    }
    return out;
  });
  for(const s of ladder){
    assert.equal(s.origin.dir,0,'ladder fire remains vertical');assert.equal(s.during.climbing,true);near(s.lock,.05);
    near(s.during.x,s.x,'ladder shuffle is locked during the first 30 ms');near(s.during.feet,s.feet,'climbing is locked');near(s.during.off,0,'rung offset held');
    assert.equal(s.after.climbing,true);near(s.after.x,s.x+46*.02,'shuffle resumes after the 50 ms lock');
    near(s.after.feet,s.feet+s.vertical*98*.02,'climbing resumes after the 50 ms lock');
  }
  const entryAndExit=await page.evaluate(()=>{
    let {top}=matchedStack(),rail=edgeOf(top,1);player.x=rail;fire();pressed('climb','press');
    const immediate=!!player.climb;step(.03);const locked=!player.climb;step(.03);
    const attachedAfterLock=!!player.climb;step(.24);
    const resumed={climbing:!!player.climb,feet:player.feet,ground};
    const stack=matchedStack();top=stack.top;rail=edgeOf(top,1);
    player.x=rail-climbReach();player.feet=stack.mid.y-brickHalf;player.climb={deck:top,side:1,off:-climbReach()};
    held.left.add('exit');fire();step(.03);const heldRung=!!player.climb&&!player.deck;
    step(.03);const landed=player.deck===stack.mid&&!player.climb&&!player.falling;
    return {immediate,locked,attachedAfterLock,resumed,heldRung,landed};
  });
  assert.equal(entryAndExit.immediate,false,'direct climb press cannot bypass the shot lock');
  assert.equal(entryAndExit.locked,true,'held climb remains blocked during the first 30 ms');
  assert.equal(entryAndExit.attachedAfterLock,true,'held climb attaches after 50 ms');assert.equal(entryAndExit.resumed.climbing,true);
  assert.ok(entryAndExit.resumed.feet<entryAndExit.resumed.ground,'held climb continues after the lock');
  assert.equal(entryAndExit.heldRung,true,'sideways ladder exit waits during the lock');assert.equal(entryAndExit.landed,true,'intermediate deck exit resumes after the lock');

  const physics=await page.evaluate(()=>{
    prepareMatched();const deck={u:.5,y:ground-50,large:true,columns:1,wood:0};bricks=[deck];
    player.feet=deck.y-brickHalf-9;player.falling=true;player.dy=150;player.dropStart=player.feet;
    held.right.add('air');ballStartHold=0;const x=player.x,feet=player.feet,bx=balls[0].x,by=balls[0].y,t=time;
    fire();for(let i=0;i<24;i++)step(1/120);
    return {x,feet,bx,by,t,after:{x:player.x,feet:player.feet,deck:player.deck===deck,falling:player.falling,
      bx:balls[0].x,by:balls[0].y,t:time},surface:deck.y-brickHalf};
  });
  near(physics.after.x,physics.x+123.2*.15,'air control resumes after 50 ms');assert.ok(physics.after.feet>physics.feet,'gravity continues');
  near(physics.after.feet,physics.surface,'fall collision still lands on deck');assert.equal(physics.after.deck,true);
  assert.equal(physics.after.falling,false);assert.ok(physics.after.t<physics.t,'game time continues');
  assert.ok(physics.after.bx!==physics.bx||physics.after.by!==physics.by,'ball physics continues');

  const retries=await page.evaluate(()=>{
    prepareMatched();held.right.add('walk');setTwinArrows(true);fire();const x=player.x;step(.2);fire();
    const second={count:shots.length,age:heroShotAge,x:player.x};step(.1);fire();
    const refused={count:shots.length,age:heroShotAge};step(.1);const heldX=player.x;step(.05);const resumed=player.x;
    prepareMatched();held.right.add('walk');shotLock=2;const jamStart=player.x;fire();step(.1);
    const jam={shots:shots.length,moved:player.x-jamStart,remaining:heroControlLockRemaining()};
    prepareMatched();held.right.add('walk');const releaseX=player.x;fire();step(.15);held.right.clear();const atRelease=player.x;step(.4);draw();
    const released={x:player.x,atRelease,source:heroPaintRect.source};
    const {top}=matchedStack();player.x=edgeOf(top,1);player.climb={deck:top,side:1,off:0,transfer:{down:true,t:0,deckX:player.x,rise:29}};
    fire();const blockedTransfer={shots:shots.length,remaining:heroControlLockRemaining()};
    return {x,second,refused,heldX,resumed,jam,releaseX,released,blockedTransfer};
  });
  assert.equal(retries.second.count,2,'twin shot remains available');near(retries.second.age,0,'successful second shot refreshes lock');
  assert.equal(retries.refused.count,2);near(retries.refused.age,.1,'rejected shot does not refresh lock');
  near(retries.resumed,retries.heldX+123.2*.05,'movement remains live after the 50 ms lock');
  assert.equal(retries.jam.shots,0);near(retries.jam.moved,123.2*.1,'jammed shot does not stop movement');near(retries.jam.remaining,0,'jam does not start a lock');
  near(retries.released.atRelease,retries.releaseX+123.2*.1,'movement resumes after 50 ms before release');
  near(retries.released.x,retries.released.atRelease,'released input does not restart movement');assert.equal(retries.released.source,'matched-idle');
  assert.equal(retries.blockedTransfer.shots,0);near(retries.blockedTransfer.remaining,0,'a forbidden transfer shot does not start a lock');
  assert.deepEqual(errors,[]);
  console.log(`PASS ${scenario}: every matched walk frame both directions, gait/boost cadence, immediate shots, 50 ms recovery, ladders, gravity, collisions and retries`);
  await context.close();
 }
}finally{await browser.close();}
