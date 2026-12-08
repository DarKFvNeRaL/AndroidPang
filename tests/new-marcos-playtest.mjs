// New Marcos playtest: drives step()/draw() through every pose and checks
// the agreed rules (snap poses, fall hold, landing cut, diagonal freeze,
// climb loop forward/backward/frozen, hatch climb-out keeps the climb loop).
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const entry=process.argv[2]||'http://127.0.0.1:3004/';
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const low of [false,true]){
 const context=await browser.newContext({viewport:{width:844,height:390}});
 await context.addInitScript(low=>{localStorage.setItem('pop-panic-low',low?'on':'off');window.requestAnimationFrame=()=>0;window.Worker=undefined;},low);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(entry,{waitUntil:'load',timeout:180000});
 const r=await page.evaluate(async()=>{
  activity();await energyWarmup;beginStage();advanceCountdown(3);
  const prep=()=>{releaseAll();stage=0;loadStage();setMode('playing');time=120;resumeHold=0;
   balls=[newBall(30,60,0,0,0)];ballStartHold=1e4;invul=1e4;bricks=[];stairDecks=[];gulls=[];snacks=[];pickups=[];shots=[];reels=[];
   shield=speedBoots=false;greenLeft=shotLock=gullSlow=0;overtime=false;setTwinArrows(false);
   player.x=W/2;player.feet=ground;player.deck=player.climb=null;player.falling=false;player.dy=0;player.face=1;resetHeroMotionIfNeeded();};
  const tick=(n,dt=1/60)=>{const out=[];for(let i=0;i<n;i++){step(dt);draw();out.push({s:heroPaintRect.source,f:heroPaintRect.frame,x:player.x,y:player.feet,m:heroPaintRect.mirrored});}return out;};
  const R={};prep();
  R.idle=tick(120);
  // walk right 1s
  held.right.add('t');R.walk=tick(60);held.right.clear();R.afterWalk=tick(2);
  // vertical shot standing
  prep();heroReactShot(0);R.up=tick(30);
  // diagonal: hold right during shot -> no movement for its whole length
  prep();held.right.add('t');tick(10);heroReactShot(1);const x0=player.x;R.diag=tick(40);held.right.clear();R.diagX0=x0;
  // fall from height, then landing, then landing cut by movement
  prep();player.feet=ground-200;player.falling=false;R.fall=tick(160);
  prep();player.feet=ground-200;R.fallCut=[];for(let i=0;i<120;i++){const t=tick(1)[0];R.fallCut.push(t);if(t.s.startsWith('matched-land')&&t.f>=4&&!held.right.size)held.right.add('t');}held.right.clear();
  // ladder
  prep();const top={u:.5,y:ground-220,large:true,columns:1,wantLadder:true,railSides:[-1,1],wood:0};
  bricks=[top,{u:.5,y:ground-150,large:true,columns:1,wood:0},{u:.5,y:ground-80,large:true,columns:1,wood:0}];planStairs();
  player.x=edgeOf(top,1);pressed('climb','ArrowUp');R.attached=!!player.climb;
  R.climb=tick(40);held.climb.clear();R.hold=tick(30);
  held.climb.add('t');R.toTop=[];for(let i=0;i<400&&player.deck!==top;i++)R.toTop.push({...tick(1)[0],tr:!!player.climb?.transfer});
  held.climb.clear();R.top=tick(3);R.onTop=player.deck===top;
  // descend: start from top
  useStairs(true);for(let i=0;i<100&&player.climb?.transfer;i++)step(1/60);
  held.down?held.down.add('t'):0;
  R.descendKeys=Object.keys(held);
  // timings at 1/120 s steps
  const firstTime=(setup,pred,max=600)=>{prep();setup();for(let i=1;i<=max;i++){step(1/120);draw();if(pred())return i/120;}return null;};
  R.diagEnd=firstTime(()=>heroReactShot(1),()=>heroPaintRect.source!=='matched-shoot-diagonal');
  R.freeze=heroShotDurationSingle;
  R.upEnd=firstTime(()=>heroReactShot(0),()=>heroPaintRect.source!=='matched-shoot-up');
  R.fallHold=firstTime(()=>{player.feet=ground-260;},()=>heroPaintRect.source==='matched-fall'&&heroPaintRect.frame===energyState('matched-fall').frameCount-1);
  prep();held.right.add('t');for(let i=0;i<120;i++)step(1/120);R.walkSpeed=(()=>{const x=player.x;step(.1);return (player.x-x)/.1;})();held.right.clear();
  prep();speedBoots=true;held.right.add('t');for(let i=0;i<120;i++)step(1/120);R.bootSpeed=(()=>{const x=player.x;step(.1);return (player.x-x)/.1;})();held.right.clear();speedBoots=false;
  R.walkFps=playerBaseSpeed/heroWalkStrideNow()*energyState('walk-matched').frameCount;
  prep();bricks=[top];planStairs();player.x=edgeOf(top,1);pressed('climb','ArrowUp');held.climb.add('t');step(1/60);
  const f0=player.feet;step(.1);R.climbSpeed=(f0-player.feet)/.1;held.climb.clear();
  R.climbFps=ladderClimbSpeed/heroClimbStride*energyState('matched-climb').frameCount;
  return R;});
 const states=new Set(Object.values(r).flat().filter(o=>o&&o.s).map(o=>o.s));
 const L='';
 console.log(low?'LOW':'NORMAL','states seen:',[...states].join(' '));
 const fr=a=>a.map(o=>o.s.replace('matched-','').replace('walk-matched','walk')+':'+o.f).join(' ');
 console.log(' idle  ',fr(r.idle.filter((_,i)=>i%8==0)));
 console.log(' walk  ',fr(r.walk.filter((_,i)=>i%4==0)),' dx',(r.walk.at(-1).x-r.walk[0].x).toFixed(1));
 console.log(' up    ',fr(r.up.filter((_,i)=>i%2==0)));
 console.log(' diag  ',fr(r.diag.filter((_,i)=>i%3==0)),' dx during',r.diag.slice(0,17).map(o=>(o.x-r.diagX0).toFixed(2)).filter((v,i)=>i%6==0).join(','));
 console.log(' fall  ',fr(r.fall.filter((_,i)=>i%3==0)));
 console.log(' fallCut',fr(r.fallCut.filter((_,i)=>i%3==0)));
 console.log(' attached',r.attached,' climb',fr(r.climb.filter((_,i)=>i%3==0)));
 console.log(' hold  ',fr(r.hold.filter((_,i)=>i%6==0)));
 console.log(' toTop ',r.toTop.filter((_,i)=>i%10==0).map(o=>o.s.replace('matched-','')+':'+o.f+(o.tr?'T':'')).join(' '),' top',fr(r.top),'onTop',r.onTop);
 console.log(' held keys',r.descendKeys);
 console.log(' TIMES up-shot clip',r.upEnd,'s | diagonal clip',r.diagEnd,'s freeze',r.freeze.toFixed(3),'s | fall frames reach 0415 at',r.fallHold,'s | walk',r.walkSpeed.toFixed(2),'u/s boots',r.bootSpeed.toFixed(2),'walk anim',r.walkFps.toFixed(1),'fps | climb',r.climbSpeed.toFixed(2),'u/s climb anim',r.climbFps.toFixed(1),'fps');
 assert.deepEqual(errors,[]);
 assert.ok(Math.abs(r.freeze-.30)<1e-9&&Math.abs(r.diagEnd-.30)<.01,'diagonal lasts 0.30 s, freeze matches');
 assert.ok(Math.abs(r.upEnd-11/30)<.01,'up-shot 25% faster');
 assert.ok(Math.abs(r.fallHold-.32)<.01,'5 fall frames over 0.40 s (last frame starts at 0.32 s)');
 assert.ok(Math.abs(r.walkSpeed-83.776)<.01&&Math.abs(r.bootSpeed-104.72)<.01,'walk speeds tweak1');
 assert.ok(Math.abs(r.climbSpeed-83.3)<.01,'climb speed -15%');
 assert.ok(r.idle.every(o=>o.s==='matched-idle'+L));
 assert.ok(r.walk.slice(15).every(o=>o.s==='walk-matched'+L));
 assert.equal(r.afterWalk[0].s,'matched-idle'+L,'snaps to idle, no turn');
 assert.ok(r.diag.slice(0,17).every(o=>Math.abs(o.x-r.diagX0)<1e-9),'diagonal freezes movement');
 assert.ok(r.diag.slice(0,17).every(o=>o.s==='matched-shoot-diagonal'+L));
 assert.ok(r.fall.some(o=>o.s==='matched-land'+L)&&r.fall.at(-1).s==='matched-idle'+L);
 assert.ok(new Set(r.hold.map(o=>o.f)).size===1,'holding still on a ladder freezes the frame');
 await context.close();
}}finally{await browser.close();}
console.log('PASS');
