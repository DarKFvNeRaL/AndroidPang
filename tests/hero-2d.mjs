// Focused shipping smoke check for the 2D character and unchanged mechanics.
// Accepts an HTTP URL, a standalone HTML path, or extracted APK index.html.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const input=process.argv[2]||'http://127.0.0.1:8010/';
const entry=/^(https?:|file:)/.test(input)?input:pathToFileURL(resolve(input)).href;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
try {
 for(const low of [false,true]) {
  const context=await browser.newContext({viewport:{width:844,height:390}});
  if(entry.startsWith('file:'))await context.setOffline(true);
  await context.addInitScript(low=>{localStorage.setItem('pop-panic-low',low?'on':'off');window.requestAnimationFrame=()=>0;},low);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(entry,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>['idle','walk','shoot-walk','shoot-idle','climb','clear'].every(k=>document.getElementById('hero-2d-'+k).naturalWidth),null,{timeout:60000});
  await page.evaluate(()=>{beginStage();advanceCountdown(3);balls=[];gulls=[];pickups=[];snacks=[];bricks=[];shots=[];reels=[];shield=false;greenLeft=breakLeft=invul=heartTime=0;draw();});
  assert.equal(await page.evaluate(()=>mode),'playing');
  const frames=await page.evaluate(()=>{
   const image=document.getElementById('hero-2d-idle'),c=document.createElement('canvas');c.width=256;c.height=320;
   const g=c.getContext('2d'),at=n=>{g.clearRect(0,0,256,320);g.drawImage(image,n%4*256,Math.floor(n/4)*320,256,320,0,0,256,320);return c.toDataURL();};
   return [at(0),at(6),at(17)];
  });
  assert.notEqual(frames[0],frames[1],'idle breathing');assert.notEqual(frames[0],frames[2],'idle blink');
  await page.evaluate(()=>{player.moving=true;player.face=1;draw();tick+=.21;draw();});
  let rect=await page.evaluate(()=>({...heroPaintRect}));assert.equal(rect.source,'walk');assert.equal(rect.mirrored,false);
  const rightFrame=rect.frame;
  await page.evaluate(()=>{tick+=.21;draw();});rect=await page.evaluate(()=>({...heroPaintRect}));assert.notEqual(rect.frame,rightFrame,'alternating walk frames');
  await page.evaluate(()=>{player.face=-1;draw();});assert.equal(await page.evaluate(()=>heroPaintRect.mirrored),true,'left-facing walk');
  await page.evaluate(()=>{player.face=1;player.moving=true;shots=[];reels=[];fire();draw();});
  rect=await page.evaluate(()=>({...heroPaintRect}));assert.equal(rect.source,'shoot-walk');assert.equal(await page.evaluate(()=>shots.length),1,'shot launches immediately');
  await page.evaluate(()=>{balls=[newBall(30,60,3,0,1)];ballStartHold=10;held.right.add('test');window.beforeShotMove=player.x;for(let i=0;i<12;i++)step(1/120);draw();held.right.clear();});
  assert.ok(await page.evaluate(()=>player.x-window.beforeShotMove)>10,'walking is not locked by firing');
  assert.equal(await page.evaluate(()=>heroPaintRect.source),'shoot-walk','aim while walking');
  if(!low && process.env.HERO_SCREENSHOT)await page.screenshot({path:process.env.HERO_SCREENSHOT});
  await page.evaluate(()=>{shots=[];reels=[];player.moving=false;fire();draw();});
  assert.equal(await page.evaluate(()=>heroPaintRect.source),'shoot-idle','stationary aim');
  assert.equal(await page.evaluate(()=>heroPaintRect.mirrored),false,'right-facing stationary aim');
  await page.evaluate(()=>{player.face=-1;draw();});
  assert.equal(await page.evaluate(()=>heroPaintRect.mirrored),true,'left-facing stationary aim');
  await page.evaluate(()=>{player.moving=true;draw();});
  assert.equal(await page.evaluate(()=>heroPaintRect.source),'shoot-walk','left-facing moving aim');
  assert.equal(await page.evaluate(()=>heroPaintRect.mirrored),true,'left-facing moving aim');
  await page.evaluate(()=>{stage=2;loadStage();setMode('playing');ballStartHold=10;balls=[newBall(30,60,3,0,1)];bricks=bricks.filter(b=>b.large);const d=stairDecks[0];player.x=edgeOf(d,d.railSides[0]);useStairs();draw();window.climbInitial=heroClimbFrame;held.climb.add('test');for(let i=0;i<25;i++){step(1/120);draw();}held.climb.clear();window.topFeet=player.feet;window.upFrame=heroClimbFrame;});
  assert.ok(await page.evaluate(()=>!!player.climb),'entered actual ladder');
  assert.notEqual(await page.evaluate(()=>heroClimbFrame),await page.evaluate(()=>window.climbInitial),'climbing alternates limbs');
  await page.evaluate(()=>{for(let i=0;i<8;i++){step(1/120);draw();}});
  assert.equal(await page.evaluate(()=>heroClimbFrame),await page.evaluate(()=>window.upFrame),'released ladder freezes limbs');
  await page.evaluate(()=>{held.descend.add('test');for(let i=0;i<10;i++){step(1/120);draw();}held.descend.clear();});
  assert.ok(await page.evaluate(()=>player.feet-window.topFeet)>0,'descends');
  assert.ok(await page.evaluate(()=>heroClimbFrame-window.upFrame)<0,'descending reverses limb cycle');
  assert.equal(await page.evaluate(()=>heroPaintRect.source),'climb');
  await page.evaluate(()=>{shots=[];reels=[];fire();draw();});
  assert.equal(await page.evaluate(()=>shots.length),1,'ladder fire still works');
  assert.equal(await page.evaluate(()=>heroPaintRect.source),'climb','rifle stays strapped on the ladder');
  await page.evaluate(()=>{player.heroShotAt=-Infinity;player.climb=null;player.deck=null;player.feet=ground-30;player.falling=true;draw();});
  assert.equal(await page.evaluate(()=>heroPaintRect.falling),true,'fall reaction');
  await page.evaluate(()=>{player.feet=ground;player.falling=false;player.x=W/2;player.moving=false;bricks=[];balls=[newBall(player.x,ground-30,0,0,0),newBall(30,60,3,0,1)];shield=false;greenLeft=invul=0;ballStartHold=10;window.beforeLives=lives;step(1/120);draw();});
  assert.equal(await page.evaluate(()=>lives),await page.evaluate(()=>window.beforeLives-1),'normal hit costs a life');
  assert.equal(await page.evaluate(()=>heroPaintRect.hit),true,'hit reaction');
  await page.evaluate(()=>{clearStage();draw();});assert.equal(await page.evaluate(()=>heroPaintRect.source),'clear','clear reaction');
  assert.deepEqual(errors,[]);console.log(`PASS ${low?'Low':'Normal'}: idle, walk, shooting while moving, ladder up/down/hold, fall, hit and clear`);
  await context.close();
 }
}finally{await browser.close();}
