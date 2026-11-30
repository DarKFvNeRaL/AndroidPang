// Compare the real software-worker output with the actual WebGL shader at
// full source resolution, including flow and blue light. The optional second
// argument can be the preserved baseline HTML for a before/after comparison.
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
   ['idle',0,0,0],['walk',5,.5,0],['walk',5,.5,1],['walk',5,1,0],
   ['climb',12,.8,0],['descend',13,.3,1],['shoot',5,0,1],
   ['turn-front',0,0,0],['turn-back',0,0,1],['attack-mid',0,0,1],['ladder-mid',0,0,0]
 ];
 for(const [name,frame,fraction,energy] of cases){
   const args={name,frame,fraction,energy};
   const baseline=await gpu.page.evaluate(({name,frame,fraction,energy})=>{
     const c=document.createElement('canvas');c.width=384;c.height=640;const g=c.getContext('2d');
     const img=EnergyLighting.render(name,frame,fraction,energyImages(name),[-.4,.5,.9],[.9,.95,1],[.55,.19],energy);
     if(!img)throw Error('reference shader unavailable: '+EnergyLighting.info().error);
     g.drawImage(img,0,0);return c.toDataURL('image/png');
   },args);
   const result=await cpu.page.evaluate(async ({name,frame,fraction,energy,baseline})=>{
     const params=[name,frame,fraction,energyImages(name),[-.4,.5,.9],[.9,.95,1],[.55,.19],energy];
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
     g.drawImage(img,0,0);const a=g.getImageData(0,0,384,640).data;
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
     assert.ok(result.info.cacheBytes<=48*1024*1024,'frame-cache bound');
     assert.ok(result.info.sourceBytes<=56*1024*1024,'atlas-cache bound');
   }
   console.log(`${name} frame ${frame}, flow ${fraction}, light ${energy}: RGB MAE ${result.mae.toFixed(3)}/255, alpha MAE ${result.alphaMean.toFixed(3)}/255`);
 }
 assert.deepEqual(gpu.errors,[]);assert.deepEqual(cpu.errors,[]);
 await gpu.context.close();await cpu.context.close();
 console.log(`PASS: ${targetBackend} lighting, flow and silhouette match the WebGL reference within rounding tolerance`);
}finally{await browser.close();}
