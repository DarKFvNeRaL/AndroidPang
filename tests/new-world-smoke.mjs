// Local browser smoke test. Requires npm ci and CHROME_BIN (no APK build).
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const chrome=process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome';
const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:3004/?map',{waitUntil:'load'});
 await page.waitForTimeout(300);
 for(let w=0;w<5;w++){
  const info=await page.evaluate(w=>{
   setWorld(w); const names=[];for(let i=0;i<10;i++){stage=i;loadStage();names.push(stages[i].name);}
   return {names,maps:stageMaps.length,pace:stages.map(s=>s.pace),world:worldKey()};
  },w);
  assert.equal(info.maps,10);assert.equal(new Set(info.names).size,10);
  if(w>2){assert.equal(info.world,w===3?'mars':'moon');assert(info.pace.every((p,i)=>!i||p>info.pace[i-1]),`${info.world} pace must rise`);}
 }
 const picker=await page.evaluate(()=>{WorldMap.open();return {debug:WorldMap._debug(),unlocked:[...unlockedWorlds()]};});
 assert.deepEqual(picker.unlocked,['mercury','venus','earth','mars','moon']);
 assert(picker.debug.pos.find(n=>n.key==='mars').x!==null);
 assert(picker.debug.pos.find(n=>n.key==='moon').x!==null);
 await page.evaluate(()=>document.getElementById('world-modal').close());
 for(const w of [3,4]){
  await page.evaluate(w=>{setWorld(w);stage=0;beginStage();},w);
  await page.waitForTimeout(300);
  const active=await page.evaluate(()=>({mode,world:worldKey(),backdrop:getComputedStyle(document.querySelector('.coastal-art')).backgroundImage}));
  assert.equal(active.mode,'countdown');assert(active.backdrop.includes(active.world+'-backdrop.webp'));
 }
 // Earth 10 must offer Mars, and Mars 10 must offer Moon.
 for(const w of [2,3]){
  const ok=await page.evaluate(w=>{setWorld(w);stage=9;mode='clear';clearUnlocked=true;return canEnterNextStage();},w);
  assert(ok,`world ${w+1} must advance`);
 }
 assert.deepEqual(errors,[]);console.log('PASS: 50 stage loads; picker exposes five worlds; Mars/Moon render; Earth/Mars progression enabled; no page errors.');
} finally {await browser.close();}
