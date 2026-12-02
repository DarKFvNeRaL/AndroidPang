// Focused coverage for the approved shaft, pickup, pose and boost revisions.
// Accepts a source URL, offline HTML, or extracted APK assets/index.html.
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
  const context=await browser.newContext({viewport:{width:844,height:390}});
  if(entry.startsWith('file:'))await context.setOffline(true);
  await context.addInitScript(low=>{localStorage.setItem('pop-panic-low',low?'on':'off');window.requestAnimationFrame=()=>0;},scenario==='low');
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(entry,{waitUntil:'load',timeout:180000});
  await page.evaluate(async()=>{
    activity();await energyWarmup;beginStage();advanceCountdown(3);
    window.prepareRevision=()=>{
      releaseAll();stage=4;loadStage();setMode('playing');time=120;
      balls=[newBall(30,60,0,0,0)];ballStartHold=1000;invul=1000;
      gulls=[];snacks=[];pickups=[];shots=[];reels=[];dropPlan=new Map();
      shield=false;speedBoots=false;greenLeft=bombIn=bombFlash=0;overtime=false;
      player.x=W/2;player.feet=ground;player.deck=null;player.climb=null;player.falling=false;
    };
    window.stackFixture=()=>{
      prepareRevision();
      const top={u:.5,y:ground-220,large:true,columns:1,wantLadder:true,railSides:[-1,1],wood:0};
      const mid={u:.5,y:ground-150,large:true,columns:1,wood:0};
      const low={u:.5,y:ground-80,large:true,columns:1,wood:0};
      bricks=[top,mid,low];planStairs();return {top,mid,low};
    };
  });
  assert.deepEqual(await page.evaluate(()=>energyLoadFailures),[],`${scenario}: asset decoding`);

  const traversal=await page.evaluate(()=>{
    const runs=[];
    for(const side of [-1,1]){
      const {top,mid,low}=stackFixture(),rail=edgeOf(top,side),up=[],down=[];
      player.x=rail;held.climb.add('up');
      for(let n=0;n<700&&player.deck!==top;n++){
        step(1/120);up.push({feet:player.feet,deck:player.deck===mid?'mid':player.deck===low?'low':null,
          transfer:!!player.climb?.transfer});
      }
      held.climb.clear();const atTop=player.deck===top,topHatch=up.some(e=>e.transfer);
      held.descend.add('down');
      step(1/120); // Start the top latch before following the shaft down.
      for(let n=0;n<700&&player.climb;n++){
        down.push({feet:player.feet,deck:player.deck===mid?'mid':player.deck===low?'low':null,
          transfer:!!player.climb?.transfer});step(1/120);
      }
      held.descend.clear();
      const crossed=(events,deck)=>events.some(e=>e.feet<deck.y-brickHalf-2)&&events.some(e=>e.feet>deck.y-brickHalf+2);
      const transferAt=(events,deck)=>events.some(e=>e.transfer&&Math.abs(e.feet-(deck.y-brickHalf))<15);
      runs.push({side,atTop,topHatch,atGround:!player.climb&&player.feet===ground,
        upMid:crossed(up,mid),upLow:crossed(up,low),downMid:crossed(down,mid),downLow:crossed(down,low),
        stopped:up.concat(down).some(e=>e.deck),midTransfer:transferAt(up.concat(down),mid)||transferAt(up.concat(down),low)});
    }
    return runs;
  });
  for(const r of traversal){
    assert.equal(r.atTop,true,`${r.side}: reaches top`);assert.equal(r.topHatch,true,'top keeps its latch');
    assert.equal(r.atGround,true,'continuous descent reaches ground');
    assert.ok(r.upMid&&r.upLow&&r.downMid&&r.downLow,'both intermediate decks pass continuously in both directions');
    assert.equal(r.stopped,false,'no automatic intermediate landing');assert.equal(r.midTransfer,false,'no intermediate hatch animation');
  }

  const exits=await page.evaluate(()=>{
    const out=[];
    for(const side of [-1,1])for(const level of ['mid','low'])for(const direction of ['climb','descend']){
      const decks=stackFixture(),target=decks[level],top=decks.top;
      player.x=edgeOf(top,side);
      if(direction==='descend'){player.deck=top;player.feet=top.y-brickHalf;}
      held[direction].add('vertical');
      for(let n=0;n<700&&Math.abs(player.feet-(target.y-brickHalf))>.55;n++)step(1/120);
      const near=Math.abs(player.feet-(target.y-brickHalf)),onShaft=!!player.climb&&!player.climb.transfer;
      held[direction].clear();held[side===1?'left':'right'].add('exit');
      for(let n=0;n<100&&!player.deck;n++)step(1/120);
      releaseAll();const landed=player.deck===target&&!player.falling&&!player.climb;
      step(1/120);const stable=player.deck===target&&!player.falling;
      held[direction].add('reenter');step(1/120);held[direction].clear();
      out.push({side,level,direction,near,onShaft,landed,stable,reentered:!!player.climb,
        hatch:!!player.climb?.transfer,correctShaft:player.climb?.deck===top});
    }
    // An outward shove away from a deck continues to drop, not teleport onto it.
    const {top}=stackFixture();player.x=edgeOf(top,1);player.feet=ground-55;player.climb={deck:top,side:1,off:0};
    held.right.add('out');for(let n=0;n<100&&player.climb;n++)step(1/120);
    return {out,falls:player.falling&&!player.deck};
  });
  for(const r of exits.out){
    assert.ok(r.near<=.55&&r.onShaft,`reachable ${JSON.stringify(r)}`);
    assert.ok(r.landed&&r.stable,`sideways exit ${JSON.stringify(r)}`);
    assert.ok(r.reentered&&r.correctShaft&&!r.hatch,`re-entry without latch ${JSON.stringify(r)}`);
  }
  assert.equal(exits.falls,true,'outward exit still falls');

  const rays=await page.evaluate(()=>{
    const result=[];
    for(const side of [-1,1]){
      const {top,mid,low}=stackFixture(),rail=edgeOf(top,side);
      balls=[];gulls=[];snacks=[];
      const shot=x=>({x,originY:ground-30,tip:0,dir:0});
      const on=arrowContact(shot(rail)),solid=arrowContact(shot(rail-side*25));
      const obstacle={u:rail/W,y:ground-60,large:false,columns:1,wood:0};bricks.push(obstacle);
      const glass=arrowContact(shot(rail));bricks.pop();
      balls=[{x:rail,y:ground-55,r:5,k:0,c:0}];const ball=arrowContact(shot(rail));balls=[];
      const diagonal={x:rail-30,originY:low.y+30,tip:low.y-13,dir:1};
      const clearDiagonal=arrowContact(diagonal);
      const solidDiagonal=arrowContact({...diagonal,x:rail-side*25-30});
      result.push({side,top:on?.kind==='brick'&&bricks[on.i]===top,
        solid:solid?.kind==='brick'&&bricks[solid.i]===low,
        glass:glass?.kind==='brick'&&glass.i===3,ball:ball?.kind==='ball',
        clearDiagonal:clearDiagonal===null,solidDiagonal:solidDiagonal?.kind==='brick'&&bricks[solidDiagonal.i]===low});
    }
    return result;
  });
  for(const r of rays)assert.ok(r.top&&r.solid&&r.glass&&r.ball&&r.clearDiagonal&&r.solidDiagonal,`shaft ray ${JSON.stringify(r)}`);

  const bomb=await page.evaluate(()=>{
    prepareRevision();const tiny=newBall(30,80,0,0,0);balls=[newBall(60,80,3,0,1),tiny,newBall(90,80,1,0,1)];
    const before=score;dropBoost('bomb',player.x,ground-18);updatePickup(0);drawStatus();
    const first={count:balls.length,medium:balls.filter(b=>b.k===2).length,score:score-before,
      flash:bombFlash,next:bombIn,visible:!$('bomb-readout').hidden};
    const scoreAfter=score;dropBoost('bomb',player.x,ground-18);updatePickup(0);
    const duplicate={count:balls.length,award:score-scoreAfter,next:bombIn};
    advanceBomb(.42);drawStatus();const gap={hidden:$('bomb-readout').hidden,next:bombIn,count:balls.length};
    advanceBomb(.57);setMode('paused');step(1);const paused={next:bombIn,count:balls.length};setMode('playing');
    advanceBomb(.01);drawStatus();const second={count:balls.length,flash:bombFlash,next:bombIn,visible:!$('bomb-readout').hidden};
    advanceBomb(1);const third={count:balls.length,next:bombIn,flash:bombFlash,allTiny:balls.every(b=>b.k===0)};
    bombFlash=0;dropBoost('bomb',player.x,ground-18);updatePickup(0);drawStatus();
    return {first,duplicate,gap,paused,second,third,tinyOnly:{flash:bombFlash,next:bombIn,hidden:$('bomb-readout').hidden}};
  });
  assert.deepEqual(bomb.first,{count:5,medium:2,score:370,flash:.42,next:1,visible:true});
  assert.deepEqual(bomb.duplicate,{count:5,award:500,next:1});
  assert.equal(bomb.gap.hidden,true);assert.ok(Math.abs(bomb.gap.next-.58)<1e-9);assert.equal(bomb.gap.count,5);
  assert.ok(Math.abs(bomb.paused.next-.01)<1e-9);assert.equal(bomb.paused.count,5);
  assert.equal(bomb.second.count,7);assert.equal(bomb.second.flash,.42);assert.equal(bomb.second.visible,true);
  assert.equal(bomb.third.count,11);assert.equal(bomb.third.next,0);assert.equal(bomb.third.allTiny,true);
  assert.deepEqual(bomb.tinyOnly,{flash:0,next:0,hidden:true});

  const poses=await page.evaluate(()=>{
    const directions=[];
    for(const move of [-1,0,1]){
      // Vertical-only: movement picks the one-arm pose on the leading side
      // (.21 s); standing fires the two-handed shot, which keeps the .135 s
      // raise but holds .42 s, so its last-frame phases land later. Tick
      // plans sample: mid-raise, raised, hold frame 22, frame 23, after.
      const dir=move,plan=move?[6,6,9,2,3]:[6,6,29,5,5];
      prepareRevision();analog.x=move;analog.y=0;analog.dirX=move;fire();draw();
      const initial={source:heroPaintRect.source,mirrored:heroPaintRect.mirrored,shot:shots[0]?.dir,age:shots[0]?.age};
      releaseAll();for(let i=0;i<plan[0];i++)step(1/120);draw();const mid={source:heroPaintRect.source,mirrored:heroPaintRect.mirrored};
      for(let i=0;i<plan[1];i++)step(1/120);draw();const raised={source:heroPaintRect.source,mirrored:heroPaintRect.mirrored};
      for(let i=0;i<plan[2];i++)step(1/120);draw();const frame22=heroPaintRect.frame,source22=heroPaintRect.source;
      for(let i=0;i<plan[3];i++)step(1/120);draw();const frame23=heroPaintRect.frame,source23=heroPaintRect.source;
      for(let i=0;i<plan[4];i++)step(1/120);draw();const after=heroPaintRect.source;
      directions.push({dir,initial,mid,raised,frame22,source22,frame23,source23,after});
    }
    const stops=[];
    for(const side of ['left','right']){
      prepareRevision();held[side].add('walk');for(let n=0;n<45;n++)step(1/120);draw();const walking=heroPaintRect.source;
      held[side].clear();draw();stops.push({side,walking,stopped:heroPaintRect.source});
    }
    const {top}=stackFixture();player.x=edgeOf(top,1);held.climb.add('ladder');
    for(let n=0;n<40;n++)step(1/120);held.climb.clear();draw();const before=heroPaintRect.source;
    held.right.add('shuffle');step(1/120);held.right.clear();draw();
    return {directions,stops,ladder:{before,after:heroPaintRect.source,climbing:!!player.climb}};
  });
  for(const p of poses.directions){
    assert.equal(p.initial.shot,p.dir,'beam direction follows movement');assert.equal(p.initial.age,0,'shot launches without waiting');
    // Diagonals draw their raised-palm pose at once on the fixed pivot; the
    // vertical shot keeps its brief two-handed raise.
    assert.equal(p.initial.source,p.dir?'matched-shoot-diagonal':'matched-raise-both');
    assert.equal(p.mid.source,p.dir?'matched-shoot-diagonal':'matched-raise-both');
    assert.equal(p.mid.mirrored,p.dir<0);
    assert.equal(p.raised.source,p.dir?'matched-shoot-diagonal':'matched-shoot-up');
    assert.equal(p.raised.mirrored,p.dir<0);
    assert.equal(p.frame22,22);assert.equal(p.frame23,23);
    assert.equal(p.source22,p.dir?'matched-shoot-diagonal':'matched-shoot-up');assert.equal(p.source23,p.source22);
    assert.equal(p.after,'matched-idle','release does not interrupt shot but returns to idle after it');
  }
  for(const s of poses.stops){assert.equal(s.walking,'walk-matched');assert.equal(s.stopped,'matched-idle',s.side+' release is immediate');}
  assert.ok(poses.ladder.climbing);assert.notEqual(poses.ladder.after,'matched-idle','release never cancels climbing');

  const boost=await page.evaluate(()=>{
    prepareRevision();const x=player.x;dropBoost('speed',player.x,ground-18);updatePickup(0);
    held.right.add('boost');for(let i=0;i<60;i++)step(1/120);draw();
    const motion={distance:player.x-x,active:speedBoots,boots:heroPaintRect.boots,frame:heroPaintRect.frame};
    held.right.clear();draw();const idle={source:heroPaintRect.source,boots:heroPaintRect.boots};
    const icon=speedAuraIcon.id,ink=getComputedStyle($('clock-readout')).getPropertyValue('--ink').trim();
    const oldTick=tick,oldRect=heroPaintRect;
    canvas.width=canvas.width;ctx.setTransform(1,0,0,1,0,0);
    player.x=200;player.feet=200;player.falling=false;player.climb=null;heroPaintRect={boots:[{x:190,y:200},{x:210,y:200}]};
    tick=0;drawSpeedBootFire();const pixels=ctx.getImageData(175,174,50,32).data;
    let left=0,right=0,red=0,blue=0;
    for(let y=0;y<32;y++)for(let x=0;x<50;x++){
      const i=(y*50+x)*4;if(pixels[i+3]){if(x<25)left++;else right++;red+=pixels[i];blue+=pixels[i+2];}
    }
    ctx.clearRect(0,0,canvas.width,canvas.height);tick=.13;drawSpeedBootFire();
    const later=ctx.getImageData(175,174,50,32).data;let diff=0;for(let i=0;i<pixels.length;i++)diff+=Math.abs(pixels[i]-later[i]);
    ctx.clearRect(0,0,canvas.width,canvas.height);speedBoots=false;drawSpeedBootFire();
    const off=ctx.getImageData(175,174,50,32).data.some(v=>v!==0);
    heroPaintRect=oldRect;tick=oldTick;
    return {motion,idle,icon,ink,left,right,red,blue,diff,off};
  });
  assert.equal(boost.motion.active,true);assert.ok(Math.abs(boost.motion.distance-77)<1e-5,'boost speed unchanged');
  assert.equal(boost.motion.boots?.length,2);assert.equal(boost.idle.source,'matched-idle');assert.equal(boost.idle.boots?.length,2);
  assert.equal(boost.icon,'speed-aura-icon');assert.equal(boost.ink,'#ff9512','clock readout uses the orange fruit pigment');
  assert.ok(boost.left>30&&boost.right>30&&boost.red>boost.blue*2&&boost.diff>1000,'both amber flames animate');
  assert.equal(boost.off,false,'no flames without speed boots');
  assert.deepEqual(errors,[]);
  console.log(`PASS ${scenario}: continuous shafts, optional landings, ray obstruction, pickup timing, immediate idle, three shot poses and animated speed boots`);
  await context.close();
 }
}finally{await browser.close();}
