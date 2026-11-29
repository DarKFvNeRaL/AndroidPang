// Bake same-model breathing idle and actual left/right walks for Low and
// no-WebGL gameplay. Requires playwright-core and WebGL-capable Chromium.
import {chromium} from 'playwright-core';
import {readFile, writeFile, mkdir, unlink} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, join, resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),temp=join(root,'build','animated-marcos-bake');
await mkdir(temp,{recursive:true});
const gzip=await readFile(join(root,'web/assets/marcos-animated.glb.gz')),decodedBytes=gunzipSync(gzip).length;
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
  const n=MarcosModel.size,columns=6,out={};
  for(const [name,moving,dir,count,duration] of [['idle',false,1,36,MarcosModel.idleDuration],['right',true,1,24,MarcosModel.walkDuration],['left',true,-1,24,MarcosModel.walkDuration]]){
   const atlas=document.createElement('canvas');atlas.width=columns*n;atlas.height=Math.ceil(count/columns)*n;
   const g=atlas.getContext('2d'),sample=document.createElement('canvas');sample.width=sample.height=n;
   const scan=sample.getContext('2d',{willReadFrequently:true});let union=[n,n,-1,-1],first=null;
   for(let frame=0;frame<count;frame++){
    const image=MarcosModel.renderFrame(moving,dir,frame*duration/count);if(!image)throw Error('render failed '+name);
    g.drawImage(image,frame%columns*n,Math.floor(frame/columns)*n);
    scan.clearRect(0,0,n,n);scan.drawImage(image,0,0);const px=scan.getImageData(0,0,n,n).data;let box=[n,n,-1,-1];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(px[4*(y*n+x)+3]>96){box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],y);box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],y);}
    if(box[0]<=0||box[1]<=0||box[2]>=n-1||box[3]>=n-1||box[3]<0)throw Error('cropped or empty '+name+' '+frame);
    if(!first)first=box;union=[Math.min(union[0],box[0]),Math.min(union[1],box[1]),Math.max(union[2],box[2]),Math.max(union[3],box[3])];
   }
   out[name]={uri:atlas.toDataURL('image/webp',.97),first,union,count};
  }return out;
 });
 if(errors.length)throw Error(errors.join('\n'));
 for(const [name,{uri,first,union,count}] of Object.entries(images)){
  if(!uri.startsWith('data:image/webp;base64,'))throw Error('WebP unavailable');
  const path=join(root,`web/assets/marcos-animated-${name}.webp`);await writeFile(path,Buffer.from(uri.split(',')[1],'base64'));console.log(path,{count,first,union});
 }
} finally {await browser.close();await unlink(dataPath).catch(()=>{});await unlink(htmlPath).catch(()=>{});}
