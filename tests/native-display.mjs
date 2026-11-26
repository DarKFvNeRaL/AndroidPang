// Check real backing pixels, not just the CSS size, including a density-only switch.
import {chromium} from 'playwright-core';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'["--no-sandbox","--disable-gpu"]')});try{
 const p=await browser.newPage({viewport:{width:860,height:400},deviceScaleFactor:3,isMobile:true});await p.goto(pathToFileURL(resolve(process.argv[2]||'PopAttack.html')).href);
 await p.evaluate(()=>{beginStage();advanceCountdown(3);togglePause()});const cdp=await p.context().newCDPSession(p);
 for(const [width,height,density] of [[860,400,3],[860,400,2.625],[400,860,2.625],[640,360,1.5]]){
   await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:density,mobile:true});
   await p.waitForFunction(d=>{const r=field.getBoundingClientRect();return devicePixelRatio===d&&canvas.width===Math.round(r.width*d)&&canvas.height===Math.round(r.height*d);},density,{timeout:4000});
   const info=await p.evaluate(()=>[canvas.width,canvas.height,W/H,field.offsetWidth/field.offsetHeight]);assert.equal(info[0],Math.round(width*density));assert(Math.abs(info[2]-info[3])<.005);console.log({width,height,density,pixels:info.slice(0,2)});
 }
}finally{await browser.close()}
