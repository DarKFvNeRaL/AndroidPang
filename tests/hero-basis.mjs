// tweak4: Basis Universal hero textures. With the WebGL shader active, every
// state's KTX2 data must transcode to a GPU format and become resident, and
// the lit hero rendered from the resident compressed textures must stay
// within the tweak4 quality rule (at most 10% lost) of the original
// per-frame upload path, frame by frame. Usage: node tests/hero-basis.mjs <index.html>
// HIDE_EXT=a,b hides WebGL extensions to exercise the ETC2/BC7/BC3 targets.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const asURL=value=>/^(https?:|file:)/.test(value)?value:pathToFileURL(resolve(value)).href;
const target=asURL(process.argv[2]||'web/index.html');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||JSON.stringify([
 '--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'
]))});
try{
 const context=await browser.newContext({viewport:{width:844,height:390}});
 if(target.startsWith('file:'))await context.setOffline(true);
 await context.addInitScript(hide=>{window.requestAnimationFrame=()=>0;localStorage.setItem('pop-panic-low','off');window.Worker=undefined;
   if(hide.length)for(const C of [WebGLRenderingContext,window.WebGL2RenderingContext].filter(Boolean)){const real=C.prototype.getExtension;
     C.prototype.getExtension=function(name){return hide.includes(name)?null:real.call(this,name);};}
 },(process.env.HIDE_EXT||'').split(',').filter(Boolean));
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(target,{waitUntil:'load',timeout:180000});
 await page.evaluate(async()=>{activity();await energyWarmup;});
 const result=await page.evaluate(async()=>{
   if(!EnergyLighting.probe()||!EnergyLighting.gpuActive())return {skip:'no GPU lighting: '+JSON.stringify(EnergyLighting.info())};
   const read=c=>{const s=document.createElement('canvas');s.width=c.width;s.height=c.height;const g=s.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0);return g.getImageData(0,0,c.width,c.height).data;};
   const sun=[-.6,.5,.8],sky=[.9,.95,1],point=[.5,.3];
   const names=Object.keys(energyMeta.states).filter(k=>!k.endsWith('-low')),report={};
   for(const name of names){
     const images=energyImages(name);
     for(const im of images){if(!im.getAttribute('src'))im.src=im.dataset.src;await im.decode();}
     const n=energyMeta.states[name].frameCount,ref=[];
     // Reference: the original per-frame upload path (Basis lookups hidden).
     const real=EnergyBasis.textures;EnergyBasis.textures=()=>null;
     try{for(let f=0;f<n;f++){EnergyLighting.render(name,(f+1)%n,.0001,images,sun,sky,point,0);
       ref.push(read(EnergyLighting.render(name,f,0,images,sun,sky,point,0)));}}
     finally{EnergyBasis.textures=real;}
     const ok=await EnergyBasis.prepare(name);
     // No compressed format: the original upload path must simply keep working.
     if(!EnergyBasis.info().format){if(ok||EnergyBasis.textures(name,0)||ref.some(r=>!r.some(v=>v)))return {error:'fallback broken'};report[name]='upload path';continue;}
     if(!ok||!EnergyBasis.textures(name,n-1))return {error:'not resident: '+name+' '+JSON.stringify(EnergyBasis.info())};
     let sum=0,weight=0,worst=0,alpha=0;
     for(let f=0;f<n;f++){
       EnergyLighting.render(name,(f+1)%n,.0001,images,sun,sky,point,0); // force a rebind
       const got=read(EnergyLighting.render(name,f,0,images,sun,sky,point,0)),want=ref[f];
       let fs=0,fw=0;
       for(let i=0;i<want.length;i+=4){const a=Math.max(want[i+3],got[i+3])/255;
         fs+=a*(Math.abs(want[i]-got[i])+Math.abs(want[i+1]-got[i+1])+Math.abs(want[i+2]-got[i+2]))/3;fw+=a;alpha+=Math.abs(want[i+3]-got[i+3]);}
       sum+=fs;weight+=fw;worst=Math.max(worst,fs/Math.max(fw,1)/2.55);
     }
     report[name]={frames:n,pct:+(sum/weight/2.55).toFixed(3),worstFramePct:+worst.toFixed(3),alphaMeanAbs:+(alpha/(n*192*320)).toFixed(3)};
   }
   return {info:EnergyBasis.info(),report};
 });
 if(result.skip){console.log('SKIP',result.skip);}
 else{
   assert.ok(!result.error,result.error);
   if(!result.info.format){assert.equal(result.info.states.length,0);console.log('PASS fallback (no compressed format):',result.info.failure);}
   else assert.equal(result.info.states.length,7,'all seven states resident');
   if(result.info.format)for(const [name,r] of Object.entries(result.report)){
     assert.ok(r.worstFramePct<=10,`${name} lost more than 10%: ${JSON.stringify(r)}`);
   }
   if(result.info.format)console.log('PASS',result.info.format,result.info.textures,'resident textures',JSON.stringify(result.report));
 }
 assert.deepEqual(errors,[]);
 await context.close();
}finally{await browser.close();}
