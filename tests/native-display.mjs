// Test actual backing pixels at mobile/desktop DPRs, not just CSS dimensions.
// Pass the source URL, a standalone HTML path, or extracted APK index.html.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const input=process.argv[2] || 'http://127.0.0.1:3012/';
const entry=/^(https?:|file:)/.test(input)?input:pathToFileURL(resolve(input)).href;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
  args:JSON.parse(process.env.CHROME_ARGS||'["--no-sandbox","--disable-gpu"]')});
try{
 const p=await browser.newPage({viewport:{width:860,height:400},deviceScaleFactor:3,isMobile:true});
 await p.addInitScript(()=>{
   window.gameBufferAllocations=[];
   for(const axis of ['width','height']){
     const descriptor=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,axis);
     Object.defineProperty(HTMLCanvasElement.prototype,axis,{...descriptor,set(value){
       descriptor.set.call(this,value);
       if(this.id==='game')window.gameBufferAllocations.push([this.width,this.height]);
     }});
   }
 });
 await p.goto(entry,{waitUntil:'load',timeout:180000});
 await p.evaluate(()=>{beginStage();advanceCountdown(3);togglePause();});
 const cdp=await p.context().newCDPSession(p);
 let previous;
 for(const [width,height,density] of [
   [860,400,3], [860,400,2.625], [860,400,1],
   [400,860,3], [1080,1920,1], [2160,3840,1],
   [1920,1080,1], [3840,2160,1], [2560,1080,2], [640,360,1.5]
 ]){
   await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:density,mobile:true});
   // Density changes do not necessarily fire ResizeObserver on Android.
   await p.waitForFunction(d=>{
     const r=field.getBoundingClientRect(),landscape=r.width>=r.height;
     const mw=landscape?1920:1080,mh=landscape?1080:1920;
     const s=Math.min(d,mw/r.width,mh/r.height);
     return devicePixelRatio===d&&dpr===d&&
       canvas.width===Math.max(1,Math.min(mw,Math.round(r.width*s)))&&
       canvas.height===Math.max(1,Math.min(mh,Math.round(r.height*s)));
   },density,{timeout:12000});
   const info=await p.evaluate(()=>{
     const r=field.getBoundingClientRect();drawStructureShadows();
     return {field:[r.width,r.height],pixels:[canvas.width,canvas.height],
       world:W/H,playerX:player.x,shadow:structureShade&&[structureShade.tile.width,structureShade.tile.height]};
   });
   const [rw,rh]=info.field,[bw,bh]=info.pixels,landscape=rw>=rh;
   assert.ok(bw<=(landscape?1920:1080)&&bh<=(landscape?1080:1920),'orientation-aware Full HD ceiling');
   assert.ok(Math.abs(info.world-rw/rh)<1e-7,'world layout still follows the CSS aspect');
   assert.ok(Math.abs(bw/rw-bh/rh)<1/rw+1/rh,'uniform scale apart from subpixel rounding');
   assert.ok(info.shadow[0]<=1920&&info.shadow[1]<=1080,'offscreen shadow surface is capped');
   if(previous&&previous.width===width&&previous.height===height)
     assert.equal(info.playerX,previous.playerX,'DPR-only changes do not reposition the player');
   previous={width,height,playerX:info.playerX};
   console.log({viewport:[width,height],density,field:info.field.map(n=>+n.toFixed(2)),pixels:info.pixels,shadow:info.shadow});
 }
 const sizes=await p.evaluate(()=>[
   renderBufferSize(3840,2160,1),renderBufferSize(2160,3840,1),
   renderBufferSize(5000,1000,1),renderBufferSize(1000,5000,1),
   renderBufferSize(720,1280,1),renderBufferSize(640,360,1.5)
 ]);
 assert.deepEqual(sizes,[[1920,1080],[1080,1920],[1920,384],[384,1920],[720,1280],[960,540]]);
 // The 720p performance option swaps the bound without touching layout math;
 // small screens still never upscale.
 const hdSizes=await p.evaluate(()=>{
   render720=true;
   const out=[renderBufferSize(1920,1080,1),renderBufferSize(1080,1920,3),
              renderBufferSize(3840,2160,1),renderBufferSize(640,360,1.5)];
   render720=false;return out;
 });
 assert.deepEqual(hdSizes,[[1280,720],[720,1280],[1280,720],[960,540]]);
 const allocations=await p.evaluate(()=>window.gameBufferAllocations);
 assert.ok(allocations.length>2,'observed real backing-store allocations');
 for(const [w,h] of allocations)
   assert.ok(Math.max(w,h)<=1920&&Math.min(w,h)<=1080,`transient allocation ${w}x${h} exceeded Full HD`);
 console.log('PASS: native up to Full HD, portrait/landscape/ultrawide caps, resize allocations and layout');
}finally{await browser.close();}
