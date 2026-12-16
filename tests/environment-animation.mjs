// Smoke-check the development-only environmental drawings in a real browser.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1280,height:720}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto('http://127.0.0.1:3004/',{waitUntil:'load'});
 for(const world of [3,4]){
  await p.evaluate(w=>{lowGraphics=false;setWorld(w);stage=0;beginStage()},world);
  await p.waitForFunction(w=>{const prefix=w===3?'mars':'moon';return [1,2,3,4,5].every(i=>{const im=document.getElementById(prefix+'-rock-art'+(i===1?'':'-'+i));return im&&im.complete&&im.naturalWidth>0})},world);
  const result=await p.evaluate(w=>{
   const snap=t=>{ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.clearRect(0,0,W,H);drawNewWorldLife(t,w===3);return ctx.getImageData(0,0,canvas.width,canvas.height).data;};
   const a=snap(1), b=snap(2);let changed=0,visible=0;
   for(let i=0;i<a.length;i+=4){if(a[i+3]||b[i+3])visible++;if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])changed++;}
   return {changed,visible};
  },world);
  assert(result.visible>100&&result.changed>100,`world ${world} needs visible, changing effects: ${JSON.stringify(result)}`);
  console.log(`${world===3?'Mars':'Moon'}: visible pixels ${result.visible}, changed pixels ${result.changed}`);
 }
 assert.deepEqual(errors,[]);
}finally{await b.close();}
