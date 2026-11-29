// Focused smoke check: selected breathing/walking character and gameplay.
// Pass an HTTP source URL, extracted APK assets/index.html, or standalone HTML.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const input=process.argv[2]||'http://127.0.0.1:8000/';
const entry=/^(https?:|file:)/.test(input)?input:pathToFileURL(resolve(input)).href;
const args=['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'];
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||JSON.stringify(args))});
try {
 for(const low of [false,true]){
  const context=await browser.newContext({viewport:{width:844,height:390}});
  if(entry.startsWith('file:'))await context.setOffline(true);
  await context.addInitScript(low=>{localStorage.setItem('pop-panic-low',low?'on':'off');window.requestAnimationFrame=()=>0;window.POP_ATTACK_FORCE_WEBGL=true;},low);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(entry,{waitUntil:'load',timeout:180000});
  await page.waitForFunction(()=>document.getElementById('marcos-idle').naturalWidth>0,null,{polling:100,timeout:60000});
  await page.evaluate(()=>{beginStage();advanceCountdown(3);balls=[];gulls=[];pickups=[];snacks=[];bricks=[];pops=[];labels=[];shots=[];reels=[];pup=null;shield=false;greenLeft=breakLeft=invul=heartTime=clearAura=0;draw();});
  if(!low){
   await page.waitForFunction(()=>['ready','failed','fallback'].includes(MarcosModel.info().state),null,{polling:100,timeout:180000});
   const model=await page.evaluate(()=>MarcosModel.info());assert.equal(model.state,'ready',model.reason);assert.equal(model.details.joints,41);
   assert.deepEqual(model.details.textures,[2048,2048]);assert.deepEqual(model.details.clips,['Idle','Walk_Left','Walk_Right']);
  }
  const capture=()=>page.evaluate(()=>{
   const r={...heroPaintRect},image=r.source==='live'?MarcosModel.image():document.getElementById('marcos-'+r.source);
   const c=document.createElement('canvas');c.width=c.height=320;const x=r.source==='live'?0:r.frame%6*320,y=r.source==='live'?0:Math.floor(r.frame/6)*320;
   c.getContext('2d').drawImage(image,x,y,320,320,0,0,320,320);return {rect:r,pixels:c.toDataURL('image/png')};
  });
  await page.evaluate(()=>draw());const idle0=await capture();
  await page.evaluate(()=>{for(let i=0;i<6;i++){tick+=.25;draw();}});const idle1=await capture();
  assert.notEqual(idle0.pixels,idle1.pixels,`${low?'Low':'Normal'}: idle must breathe`);
  await page.evaluate(()=>{player.moving=true;player.face=1;tick+=.01;draw();});
  if(low)await page.waitForFunction(()=>document.getElementById('marcos-right').naturalWidth>0,null,{polling:100,timeout:60000});
  await page.evaluate(()=>draw());const right0=await capture();
  await page.evaluate(()=>{tick+=.22;draw();});const right1=await capture();
  assert.equal(right1.rect.source,low?'right':'live');assert.notEqual(right0.pixels,right1.pixels,`${low?'Low':'Normal'}: walk must move`);
  await page.evaluate(()=>{player.face=-1;tick+=.05;draw();});
  if(low)await page.waitForFunction(()=>document.getElementById('marcos-left').naturalWidth>0,null,{polling:100,timeout:60000});
  await page.evaluate(()=>draw());const left=await capture();assert.equal(left.rect.source,low?'left':'live');assert.notEqual(left.pixels,right1.pixels);
  await page.evaluate(()=>{loadStage();setMode('playing');bricks=[];balls=[newBall(30,80,0,0,0)];player.x=W/2;ballStartHold=10;window.startX=player.x;});
  await page.keyboard.down('ArrowRight');await page.evaluate(()=>{for(let i=0;i<24;i++)step(1/120);});await page.keyboard.up('ArrowRight');
  assert.ok(Math.abs(await page.evaluate(()=>player.x-window.startX)-24.64)<1e-6,'movement speed');
  await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>shots.length),1,'firing');
  assert.deepEqual(errors,[]);console.log(`PASS ${low?'Low fallback':'Normal 3D'}: breathing, walking left/right, movement and firing`);
  await context.close();
 }
}finally{await browser.close();}
