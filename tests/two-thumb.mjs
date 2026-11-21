// Exercise Chromium's trusted multi-touch / pointer-capture path (not just DOM events).
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'[]')});
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:844,height:390}});
 await page.goto(pathToFileURL(resolve(process.argv[2]||'Pop-Attack.html')).href);
 const sheen=()=>page.locator('#headline').evaluate(el=>{const css=getComputedStyle(el,'::after');return [css.animationName,css.animationDuration,css.animationTimingFunction]});
 const title=await sheen();assert.deepEqual(title,['neon-sheen','1.4s','ease-in-out']);
 await page.evaluate(()=>{beginStage();advanceCountdown(3);togglePause()});assert.deepEqual(await sheen(),title);
 await page.evaluate(()=>{setMode('clear')});assert.deepEqual(await sheen(),title);
 await page.evaluate(()=>{setMode('playing');balls=[newBall(32,70,0,1,0)];bricks=[];window.shotPresses=0;const shoot=fire;fire=()=>{window.shotPresses++;shoot()}});
 const cdp=await page.context().newCDPSession(page);
 const touch=async(type,...touchPoints)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const a={id:1,x:150,y:370}, b={id:2,x:710,y:200}, moving={...a,x:185}, across={...b,x:350};
 const state=()=>page.evaluate(()=>[analog.x,analog.owner!==null,firePointers.size,window.shotPresses]);
 await touch('touchStart',a);await touch('touchMove',moving);await touch('touchStart',moving,b);
 assert.deepEqual(await state(),[1,true,1,1]);await page.waitForTimeout(800);await touch('touchMove',moving,across);
 assert.deepEqual(await state(),[1,true,1,1]);await touch('touchEnd');assert.deepEqual(await state(),[0,false,0,1]);
 // Fire first, then steer back and forth while it stays held.
 await touch('touchStart',b);await touch('touchStart',b,a);await touch('touchMove',b,moving);assert.deepEqual(await state(),[1,true,1,2]);
 await touch('touchMove',b,{...a,x:130});assert.deepEqual(await state(),[-1,true,1,2]);await touch('touchCancel');
 assert.deepEqual(await state(),[0,false,0,2]);await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>setMode('ready'));
 assert.equal((await sheen())[0],'none');console.log('Two trusted contacts, both press orders, hold, drift, cancellation and title shimmer passed.');
}finally{await browser.close()}
