// Exercise Chromium's trusted multi-touch / pointer-capture path (not just DOM events).
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'[]')});
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:844,height:390}});
 await page.goto(pathToFileURL(resolve(process.argv[2]||'PopAttack.html')).href);
 const shimmer=async()=>{if(await page.evaluate(()=>mode==='ready'||mode==='paused')){
   // Isolate the ink: no rocking logo, moving background or animated mascots.
   const style=await page.addStyleTag({content:'#headline{animation:none!important;background:#262626!important}'});
   try{const heading=page.locator('#headline');const first=await heading.screenshot();await page.waitForTimeout(280);assert(!first.equals(await heading.screenshot()),'static sign pixels');}finally{await style.evaluate(el=>el.remove());}return;}
   const ink=page.locator('.sign-sweep');const initial=await ink.evaluate(el=>el.style.backgroundPositionX);assert(initial);await page.waitForFunction(x=>document.querySelector('.sign-sweep')?.style.backgroundPositionX!==x,initial);};
 await shimmer();await page.evaluate(()=>{beginStage();advanceCountdown(3);togglePause()});await shimmer();
 // Same input task (no intermediate paint), then successive paint frames.
 for(const frames of [false,true]){await page.evaluate(async frames=>{for(let i=0;i<8;i++){ $('pause').click();if(frames)await new Promise(requestAnimationFrame);$('pause').click();}if(mode!=='paused')throw Error('lost pause');},frames);await shimmer();await page.waitForTimeout(1450);await shimmer();}
 await page.evaluate(()=>{setMode('clear')});await shimmer();
 await page.evaluate(()=>{setMode('playing');balls=[newBall(32,70,0,1,0)];bricks=[];window.shotPresses=0;const shoot=fire;fire=()=>{window.shotPresses++;shoot()}});
 const cdp=await page.context().newCDPSession(page);
 const touch=async(type,...touchPoints)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const a={id:1,x:150,y:370}, b={id:2,x:710,y:200}, moving={...a,x:185}, across={...b,x:350};
 const state=()=>page.evaluate(()=>[analog.x,analog.owner!==null,firePointers.size,window.shotPresses]);
 await touch('touchStart',a);await touch('touchMove',moving);await touch('touchStart',moving,b);
 assert.deepEqual(await state(),[27/34,true,1,1]);await page.waitForTimeout(800);await touch('touchMove',moving,across);
 assert.deepEqual(await state(),[27/34,true,1,1]);await touch('touchEnd');assert.deepEqual(await state(),[0,false,0,1]);
 // Fire first, then steer back and forth while it stays held.
 await touch('touchStart',b);await touch('touchStart',b,a);await touch('touchMove',b,moving);assert.deepEqual(await state(),[27/34,true,1,2]);
 await touch('touchMove',b,{...a,x:130});assert.deepEqual(await state(),[-12/34,true,1,2]);await touch('touchCancel');
 assert.deepEqual(await state(),[0,false,0,2]);
 await page.evaluate(()=>{$('option-reverse').click()});await touch('touchStart',b);await touch('touchMove',{...b,x:680});await touch('touchStart',{...b,x:680},a);assert.deepEqual(await state(),[-22/34,true,1,3]);await touch('touchCancel');
 await page.reload();assert(await page.locator('#option-reverse').isChecked());await page.emulateMedia({reducedMotion:'reduce'});for(const mode of ['paused','clear','over','won','ready','paused']){await page.evaluate(m=>setMode(m),mode);await shimmer();}
 console.log('Trusted two-thumb default and reversed, persistence, and repeated visible sign shimmer passed.');
}finally{await browser.close()}
