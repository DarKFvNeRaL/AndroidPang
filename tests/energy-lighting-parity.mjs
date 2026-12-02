// Compare the real software-worker output with the actual WebGL shader at
// full source resolution, including flow and blue light. The optional second
// argument can be another HTML with the same runtime atlas names.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const asURL=value=>/^(https?:|file:)/.test(value)?value:pathToFileURL(resolve(value)).href;
const target=asURL(process.argv[2]||'http://127.0.0.1:3012/');
const reference=asURL(process.argv[3]||target);
const targetBackend=process.env.ENERGY_PARITY_TARGET||'software-worker';
assert.ok(['software-worker','webgl'].includes(targetBackend));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||JSON.stringify([
 '--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'
]))});
try{
 async function open(url,forceWebGL){
   const context=await browser.newContext({viewport:{width:844,height:390}});
   if(url.startsWith('file:'))await context.setOffline(true);
   await context.addInitScript(force=>{
     window.requestAnimationFrame=()=>0;localStorage.setItem('pop-panic-low','off');
     if(force)window.Worker=undefined;
   },forceWebGL);
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url,{waitUntil:'load',timeout:180000});
   await page.evaluate(async()=>{activity();await energyWarmup;});
   return {context,page,errors};
 }
 const gpu=await open(reference,true),cpu=await open(target,targetBackend==='webgl');
 assert.equal(await cpu.page.evaluate(()=>EnergyLighting.info().backend),targetBackend,
   'the worker parity test requires a software WebGL renderer and a working bitmap worker');
 const cases=[
   ['matched-idle',0,0,0],['walk-matched',5,0,0],['walk-matched',5,0,1],['matched-climb',5,.5,0],['matched-climb',5,1,0],
   ['matched-climb',12,.8,0],['matched-descend',13,.3,1],['matched-shoot-up',5,0,1],['matched-shoot-diagonal',5,0,1],
   ['matched-turn-front',0,0,0],['matched-turn-back',0,0,1],['matched-raise-both',0,0,1],['matched-ladder-mid',0,0,0],
   // Identical pose and frame under two different stage skies and suns.
   ['walk-matched',5,0,0,[-.9,.28,.9],[1,.85,.72],[.42,.19]],
   ['walk-matched',5,0,1,[.9,1.1,.9],[.8,.9,1],[.62,.19]]
 ];
 async function compare([name,frame,fraction,energy,sun=[-.4,.5,.9],sky=[.9,.95,1],point=[.55,.19]]){
   // The worker shades the half-density art; feed the WebGL reference the
   // same `-low` pixels (its nearest-neighbour density stretch keeps them
   // exact) so both backends light identical input.
   const args={name,frame,fraction,energy,sun,sky,point};
   const baseline=await gpu.page.evaluate(async({name,frame,fraction,energy,sun,sky,point})=>{
     const key=name+'-low',images=energyImagesByKey(key);
     await Promise.all(images.map(loadEnergyImage));
     const c=document.createElement('canvas');c.width=384;c.height=640;const g=c.getContext('2d');
     const img=EnergyLighting.render(key,frame,fraction,images,sun,sky,point,energy);
     if(!img)throw Error('reference shader unavailable: '+EnergyLighting.info().error);
     g.imageSmoothingEnabled=false;g.drawImage(img,0,0,384,640);return c.toDataURL('image/png');
   },args);
   const result=await cpu.page.evaluate(async ({name,frame,fraction,energy,sun,sky,point,baseline})=>{
     const key=name+'-low',images=energyImagesByKey(key);
     await Promise.all(images.map(loadEnergyImage));
     const params=[key,frame,fraction,images,sun,sky,point,energy];
     let img=EnergyLighting.render(...params),info=EnergyLighting.info();
     if(info.backend==='software-worker'){
       const target=info.software.requested,deadline=performance.now()+30000;
       while(EnergyLighting.info().software?.completed<target){
         if(EnergyLighting.info().backend!=='software-worker'||performance.now()>deadline)throw Error('worker did not finish');
         await new Promise(resolve=>setTimeout(resolve,10));
       }
       img=EnergyLighting.render(...params);
     }
     if(!img)throw Error('renderer produced no matching pose');
     const c=document.createElement('canvas');c.width=384;c.height=640;const g=c.getContext('2d',{willReadFrequently:true});
     g.imageSmoothingEnabled=false;g.drawImage(img,0,0,384,640);const a=g.getImageData(0,0,384,640).data;
     const ref=new Image();ref.src=baseline;await ref.decode();g.clearRect(0,0,384,640);g.drawImage(ref,0,0);
     const b=g.getImageData(0,0,384,640).data;let visible=0,n=0,error=0,alpha=0,max=0;
     for(let i=0;i<a.length;i+=4){
       alpha+=Math.abs(a[i+3]-b[i+3]);
       if(a[i+3]>128&&b[i+3]>128){visible++;for(let j=0;j<3;j++){
         const d=Math.abs(a[i+j]-b[i+j]);error+=d;n++;max=Math.max(max,d);
       }}
     }
     return {visible,mae:error/n,alphaMean:alpha/(a.length/4),max,info:EnergyLighting.info().software};
   },{...args,baseline});
   assert.ok(result.visible>10000,`${name}: visible sprite`);
   assert.ok(result.mae<1.5,`${name}: visible RGB mean error ${result.mae}/255`);
   assert.ok(result.alphaMean<.12,`${name}: mean alpha error ${result.alphaMean}/255`);
   if(result.info){
     assert.ok(result.info.cacheBytes<=32*1024*1024,'frame-cache bound');
     assert.ok(result.info.sourceBytes<=56*1024*1024,'atlas-cache bound');
   }
   console.log(`${name} frame ${frame}, flow ${fraction}, light ${energy}: RGB MAE ${result.mae.toFixed(3)}/255, alpha MAE ${result.alphaMean.toFixed(3)}/255`);
 }
 for(const item of cases)await compare(item);
 if(targetBackend==='software-worker'){
   // Visit enough ladder and shooting frames to force both LRUs to evict, then
   // revisit an earlier lit walk frame. This tests real transfers and reloads,
   // not just the controller's fake-worker scheduling checks.
   const stats=await cpu.page.evaluate(async()=>{
     // The raised 32/56 MB budgets hold a whole stage's rotation, so the
     // stress must walk the entire roster at both densities to overflow them.
     const roster=['matched-climb','matched-descend','walk-matched','matched-shoot-up','matched-shoot-diagonal',
                   'matched-idle','matched-fall','matched-raise-both','matched-turn-front','matched-turn-back',
                   'matched-ladder-mid','matched-hatch'];
     for(const name of roster)for(const density of ['','-low'])for(let frame=0;frame<24;frame++){
       const key=name+density;await Promise.all(energyImagesByKey(key).map(loadEnergyImage));
       const params=[key,frame,name==='walk-matched'?0:.5,energyImagesByKey(key),[-.4,.5,.9],[.9,.95,1],[.55,.19],1];
       EnergyLighting.render(...params);const target=EnergyLighting.info().software.requested;
       const deadline=performance.now()+30000;
       while(EnergyLighting.info().software?.completed<target){
         if(EnergyLighting.info().backend!=='software-worker'||performance.now()>deadline)throw Error('cache stress worker timed out');
         await new Promise(resolve=>setTimeout(resolve,5));
       }
     }
     return EnergyLighting.info().software;
   });
   assert.ok(stats.sourceEvictions>0,'atlas cache was actually evicted');
   assert.ok(stats.frameEvictions>0,'frame cache was actually evicted');
   assert.ok(stats.cacheBytes<=32*1024*1024&&stats.sourceBytes<=56*1024*1024,'LRUs remain bounded');
   console.log(`Cache stress: ${stats.sourceEvictions} atlas and ${stats.frameEvictions} frame evictions`);
   await compare(['walk-matched',5,0,1]);
 }
 assert.deepEqual(gpu.errors,[]);assert.deepEqual(cpu.errors,[]);
 await gpu.context.close();await cpu.context.close();
 console.log(`PASS: ${targetBackend} lighting, flow and silhouette match the WebGL reference within rounding tolerance`);
}finally{await browser.close();}
