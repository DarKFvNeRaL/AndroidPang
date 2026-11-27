// Bake front/left/right views from the exact 2K static GLB using the game renderer.
// Requires playwright-core and CHROME_BIN pointing to a WebGL-capable Chromium.
import {chromium} from 'playwright-core';
import {readFile, writeFile, mkdir, unlink} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, join, resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),temp=join(root,'build','static-model-bake');
await mkdir(temp,{recursive:true});
const gzip=await readFile(join(root,'web/assets/marcos-static.glb.gz')),decodedBytes=gunzipSync(gzip).length;
const dataPath=join(temp,'model-data.js'),htmlPath=join(temp,'index.html');
await writeFile(dataPath,`window.POP_ATTACK_MARCOS_MODEL={decodedBytes:${decodedBytes},gzipBase64:"${gzip.toString('base64')}"};`);
const source=name=>pathToFileURL(join(root,'web',name)).href;
await writeFile(htmlPath,`<!doctype html><meta charset="utf-8"><script>window.lowGraphics=false;window.POP_ATTACK_FORCE_WEBGL=true;</script>
<script src="${source('three.min.js')}"></script><script src="${source('GLTFLoader.js')}"></script>
<script src="${source('fflate.min.js')}"></script><script src="${pathToFileURL(dataPath).href}"></script>
<script src="${source('marcos-model.js')}"></script>`);
const args=['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'];
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||JSON.stringify(args))});
try {
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(htmlPath).href,{waitUntil:'load',timeout:180000});
 await page.evaluate(()=>MarcosModel.ensure());
 await page.waitForFunction(()=>['ready','failed','fallback'].includes(MarcosModel.info().state),null,{timeout:180000});
 const status=await page.evaluate(()=>MarcosModel.info());if(status.state!=='ready')throw Error(JSON.stringify(status));
 const images=await page.evaluate(()=>{
  const n=MarcosModel.size,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});
  const out={};for(const [name,moving,dir] of [['idle',false,1],['right',true,1],['left',true,-1]]){
   const image=MarcosModel.renderFrame(moving,dir);if(!image)throw Error('render failed');
   g.clearRect(0,0,n,n);g.drawImage(image,0,0);const px=g.getImageData(0,0,n,n).data;let minX=n,minY=n,maxX=-1,maxY=-1;
   for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(px[4*(y*n+x)+3]>96){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
   if(minX<=0||minY<=0||maxX>=n-1||maxY>=n-1||maxY<0)throw Error('cropped or empty '+name);
   out[name]={uri:c.toDataURL('image/webp',.98),bounds:[minX,minY,maxX,maxY]};
  }return out;
 });
 if(errors.length)throw Error(errors.join('\n'));
 for(const [name,{uri,bounds}] of Object.entries(images)){
  if(!uri.startsWith('data:image/webp;base64,'))throw Error('WebP unavailable');
  const path=join(root,`web/assets/marcos-${name}.webp`);await writeFile(path,Buffer.from(uri.split(',')[1],'base64'));console.log(path,bounds);
 }
} finally {await browser.close();await unlink(dataPath).catch(()=>{});await unlink(htmlPath).catch(()=>{});}
