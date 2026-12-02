// Focused regressions for near-ground gulls and deliberate ladder entry.
// Accepts an HTTP URL, standalone HTML, or extracted APK assets/index.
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
const near=(a,b,msg,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${msg}: ${a} vs ${b}`);
try{
 for(const scenario of (process.env.ENERGY_CONTEXTS||'normal,low').split(',')){
  const low=scenario==='low',context=await browser.newContext({viewport:{width:844,height:390}});
  if(entry.startsWith('file:'))await context.setOffline(true);
  await context.addInitScript(low=>{
    localStorage.setItem('pop-panic-low',low?'on':'off');window.requestAnimationFrame=()=>0;
    if(!low)window.Worker=undefined;
  },low);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(entry,{waitUntil:'load',timeout:180000});
  await page.evaluate(async()=>{
    activity();await energyWarmup;beginStage();advanceCountdown(3);
    window.prepareMatch=()=>{
      releaseAll();stage=0;loadStage();setMode('playing');time=120;resumeHold=0;
      balls=[newBall(30,60,0,0,0)];ballStartHold=1000;invul=1000;
      bricks=[];stairDecks=[];gulls=[];snacks=[];pickups=[];shots=[];reels=[];
      shield=speedBoots=false;greenLeft=shotLock=gullSlow=0;overtime=false;setTwinArrows(false);
      player.x=W/2;player.feet=ground;player.deck=player.climb=null;player.falling=false;player.dy=0;
      heroShotAge=Infinity;resetHeroMotionIfNeeded();
    };
    window.matchStack=()=>{
      prepareMatch();
      const top={u:.5,y:ground-220,large:true,columns:1,wantLadder:true,railSides:[-1,1],wood:0};
      const mid={u:.5,y:ground-150,large:true,columns:1,wood:0};
      const low={u:.5,y:ground-80,large:true,columns:1,wood:0};
      bricks=[top,mid,low];planStairs();return {top,mid,low};
    };
  });
  assert.deepEqual(await page.evaluate(()=>energyLoadFailures),[]);

  const entries=await page.evaluate(()=>{
    const result=[];
    for(const side of [-1,1])for(const off of [-18,-17.5,-12,-1,0,1,12,17.5,18]){
      const {top,mid}=matchStack(),rail=edgeOf(top,side);player.x=rail+off;
      const start=player.x;useStairs();const attached=!!player.climb,initial=player.x,saved=player.climb?.off;
      held.climb.add('up');for(let i=0;i<24;i++)moveOnStairs(1/120);held.climb.clear();
      const moving=player.x,feet=player.feet;
      const b=player.climb?ladderOffsets(player.climb.deck,player.climb.side):null;
      moveOnStairs(.1);const heldX=player.x;
      const bHeld=player.climb?ladderOffsets(player.climb.deck,player.climb.side):null;
      result.push({side,off,start,attached,initial,saved,moving,heldX,feet,ground,rail,b,bHeld});
      const other=matchStack();player.x=edgeOf(other.top,side)+off;player.deck=other.mid;player.feet=other.mid.y-brickHalf;
      const lower=player.x;useStairs();result.push({side,off,lower,lowerAttached:!!player.climb,lowerAfter:player.x,lowerOff:player.climb?.off});
    }
    const outside=[];
    for(const side of [-1,1])for(const off of [-18.01,18.01]){
      const {top}=matchStack();player.x=edgeOf(top,side)+off;useStairs();outside.push(!!player.climb);
    }
    return {result,outside};
  });
  for(const e of entries.result){
    if('lower' in e){assert.ok(e.lowerAttached,`${e.side}/${e.off}: lower deck re-entry`);near(e.lowerAfter,e.lower,'no re-entry snap');near(e.lowerOff,e.off,'re-entry offset');}
    else{
      assert.ok(e.attached,`${e.side}/${e.off}: entry covers visible ladder frame`);
      near(e.initial,e.start,'pressing Up preserves x');near(e.saved,e.off,'attachment offset');
      // Strafing and holding stay on the painted rail span. An attachment
      // that began in the tile's transparent margin glides onto the rails at
      // the 46-unit shuffle speed instead of snapping or staying in the air.
      const towards=(from,to,bounds,dt)=>from+Math.max(-46*dt,Math.min(46*dt,
        Math.max(bounds.left,Math.min(bounds.right,from))-from));
      near(e.moving,e.rail+towards(e.off,null,e.b,.2),`${e.side}/${e.off}: climbing glides onto the rails`,1.6);
      near(e.heldX,e.rail+towards(e.moving-e.rail,null,e.bHeld,.1),`${e.side}/${e.off}: holding keeps gliding onto the rails`,1.6);
      assert.ok(e.feet<e.ground,'actually climbs');
    }
  }
  assert.deepEqual(entries.outside,[false,false,false,false],'do not grab beyond the painted frame');

  const entryGate=await page.evaluate(()=>{
    const analogAttempt=(x,y,fire=false)=>{
      const {top}=matchStack();player.x=edgeOf(top,1);player.feet=ground;
      analog.x=x;analog.y=y;if(fire)held.fire.add('fire');moveOnStairs(1/120);held.fire.clear();
      return !!player.climb;
    };
    const degree=a=>a*Math.PI/180;
    const results={
      horizontal:analogAttempt(1,0),
      // The entry cone is 20 degrees each side of straight up (70-110 on a
      // protractor). The snapped axes are unit strength, so depth no longer
      // gates entry -- the angle alone decides.
      shallowLeft:analogAttempt(Math.sin(degree(25)),-Math.cos(degree(25))),
      shallowRight:analogAttempt(-Math.sin(degree(25)),-Math.cos(degree(25))),
      outsideMargin:analogAttempt(Math.sin(degree(21)),-Math.cos(degree(21))),
      insideMargin:analogAttempt(Math.sin(degree(19)),-Math.cos(degree(19))),
      fireHeld:analogAttempt(0,-1,true),
      straightUp:analogAttempt(0,-1),
      shallowTilt:analogAttempt(0,-.94),
    };
    const {top}=matchStack();player.x=edgeOf(top,1);pressed('climb','ArrowUp');
    results.keyboardUp=!!player.climb;held.climb.clear();
    const stack=matchStack(),rail=edgeOf(stack.top,1),strafeOffsets=[];
    for(const side of [-1,1]){
      player.x=rail;player.feet=ground;player.climb={deck:stack.top,side:1,off:0};
      held[side<0?'left':'right'].add('strafe');moveOnStairs(.1);strafeOffsets.push(player.climb?.off);
      held[side<0?'left':'right'].clear();
    }
    const before=player.feet;held.climb.add('up');moveOnStairs(.1);held.climb.clear();
    results.strafeLeft=strafeOffsets[0];results.strafeRight=strafeOffsets[1];
    results.climbDelta=before-player.feet;results.stillLatched=!!player.climb;
    return results;
  });
  assert.deepEqual({horizontal:entryGate.horizontal,shallowLeft:entryGate.shallowLeft,shallowRight:entryGate.shallowRight,
    outsideMargin:entryGate.outsideMargin,fireHeld:entryGate.fireHeld},
    {horizontal:false,shallowLeft:false,shallowRight:false,outsideMargin:false,fireHeld:false},
    'sideways, beyond-20-degree and fire-held pushes cannot attach');
  assert.equal(entryGate.insideMargin,true,'a 19-degree push attaches just inside the 70-110 protractor band');
  assert.equal(entryGate.straightUp,true,'a straight-up push attaches');
  assert.equal(entryGate.shallowTilt,true,'strength no longer gates entry: a snapped push is unit strength');
  assert.equal(entryGate.keyboardUp,true,'keyboard up remains a deliberate entry command');
  assert.ok(entryGate.strafeLeft<0&&entryGate.strafeRight>0&&entryGate.climbDelta>0&&entryGate.stillLatched,
    'left/right strafe and normal climbing remain available after attachment');

  const transfers=await page.evaluate(()=>{
    const out=[];
    for(const side of [-1,1])for(const off of [-18,0,18]){
      const {top}=matchStack(),rail=edgeOf(top,side);player.x=rail+off;held.climb.add('up');
      let maxJump=0,last=player.x,saw=false;
      for(let n=0;n<500&&player.deck!==top;n++){
        moveOnStairs(1/120);maxJump=Math.max(maxJump,Math.abs(player.x-last));last=player.x;saw ||= !!player.climb?.transfer;
      }
      const landed=player.deck===top,landingX=player.x;held.climb.clear();moveOnStairs(1/120);
      const stable=player.deck===top&&!player.falling;
      // Start descending from within the visible frame and observe the full hatch.
      player.deck=top;player.feet=top.y-brickHalf;player.x=rail+off;useStairs(true);
      const before=player.x,hasHatch=!!player.climb?.transfer;moveOnStairs(1/120);
      const first=player.x;for(let n=0;n<100&&player.climb?.transfer;n++)moveOnStairs(1/120);
      const end=player.x,stillClimbing=!!player.climb&&!player.climb.transfer;
      out.push({side,off,saw,landed,stable,landingX,maxJump,before,first,end,hasHatch,stillClimbing});
    }
    return out;
  });
  for(const t of transfers){
    assert.ok(t.saw&&t.landed&&t.stable,`${t.side}/${t.off}: smooth top transfer and stable landing`);
    assert.ok(t.maxJump<2,`${t.side}/${t.off}: no x snap in top transfer: ${t.maxJump}`);
    assert.ok(t.hasHatch&&t.stillClimbing);near(t.first,t.before,'descending hatch starts at exact deck x');near(t.end,t.before,'descending hatch keeps its shaft offset');
  }

  const gull=await page.evaluate(()=>{
    prepareMatch();const random=Math.random;
    const bird=(y,extra={})=>({age:.2,dropWait:5,x:W/2,y,base:y,dx:90,vy:0,target:y,steer:0,swell:0,frequency:1,phase:0,contacts:new Set(),...extra});
    try{
      Math.random=()=>.999999;gullTime=15;nextGull=0;advanceGulls(0);
      const spawned={y:gulls[0].y,base:gulls[0].base,limit:gullLowestCenter(),head:ground-heroHeight,radius:gullPaintRadius};
      Math.random=()=>0;gulls=[bird(gullLowestCenter()-65)];nextGull=Infinity;
      let max=-Infinity,min=Infinity,sawDive=false,sawRecovery=false;
      for(let i=0;i<700&&gulls.length;i++){
        advanceGulls(1/120);const g=gulls[0];if(!g)break;
        max=Math.max(max,g.y);min=Math.min(min,g.y);sawDive ||= g.vy>5;sawRecovery ||= g.vy<-5;
      }
      const flight={max,min,sawDive,sawRecovery};
      gulls=[bird(gullLowestCenter()-1,{vy:150,steer:10,target:gullLowestCenter()})];advanceGulls(.05);
      const overshoot={y:gulls[0].y,vy:gulls[0].vy,target:gulls[0].target};
      gulls=[bird(gullLowestCenter(),{scared:true,panic:0,fleeSide:1})];advanceGulls(.2);
      const frightened=gulls[0]?.y;
      const fixed=gullLowestCenter();player.feet=ground-160;const climbingLimit=gullLowestCenter();
      // The existing ball-contact cooldown and dropped snacks remain in use.
      gullTime=1;const g=bird(fixed-15,{dropWait:0});gulls=[g];balls=[{x:g.x,y:g.y,r:8,dx:47}];
      deflectBalls();const deflected=balls[0].dx;tryGullDrop(g,.01);
      const drop=snacks[0]&&{kind:snacks[0].kind,y:snacks[0].y};
      return {spawned,flight,overshoot,frightened,fixed,climbingLimit,deflected,drop,ground};
    }finally{Math.random=random;}
  });
  near(gull.spawned.limit,gull.ground-14,'low-dive limit returns to 14 units above the quay');
  near(gull.spawned.y,gull.spawned.base,'bird still spawns at its selected altitude');
  assert.ok(gull.flight.sawDive&&gull.flight.sawRecovery,'dives and recovery remain visible');
  assert.ok(gull.flight.max>=gull.fixed-1e-7,'a dive reaches the near-ground lane');
  assert.ok(gull.flight.max<=gull.fixed+1e-7,'ground safety limit prevents clipping below the lane');
  near(gull.overshoot.y,gull.fixed,'overshoot clamps at the boundary');assert.ok(gull.overshoot.vy<0,'overshoot banks up');
  assert.ok(gull.frightened<gull.fixed);near(gull.climbingLimit,gull.fixed,'limit does not track the climbing player');
  assert.equal(gull.deflected,-47,'ball deflection retained');assert.equal(gull.drop.kind,3);assert.ok(gull.drop.y<=gull.fixed,'drops still originate at the bird');

  const hits=await page.evaluate(()=>{
    const result=[];
    for(const dir of [-1,0,1]){
      // Live shots carry an explicit travel distance; translate this legacy
      // fixture's forced tip into the equivalent ray length.
      prepareMatch();analog.x=dir;analog.y=dir?-1:0;fire();const shot=shots[0];
      shot.travel=(shot.originY+300)/(dir?beamDiagonalUnit:1);
      const path=energyPath(shot);
      const y=Math.min(gullLowestCenter()-12,shot.originY-12),d=(shot.originY-y)/(-path.dy),point=beamPoint(path,d);
      gulls=[{age:.2,dropWait:50,x:point.x,y:point.y,base:point.y,dx:80,vy:0,target:point.y,steer:10,swell:0,frequency:1,phase:0,contacts:new Set()}];
      balls=[newBall(30,60,3,0,1)];const contact=arrowContact(shots[0]),before=score;step(.001);
      result.push({dir,contact:contact?.kind,remaining:gulls.length,earned:score-before,feathers:feathers.length});
    }
    return result;
  });
  for(const hit of hits){assert.equal(hit.contact,'gull');assert.equal(hit.remaining,0);assert.equal(hit.earned,150);assert.ok(hit.feathers>=7);}
  assert.deepEqual(errors,[]);
  console.log(`PASS ${scenario}: near-ground gull dives/hits/drops, strict ladder entry, strafe, deck re-entry and top transfers`);
  await context.close();
 }
}finally{await browser.close();}
