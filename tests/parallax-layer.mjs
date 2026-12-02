// The layer hint must not change the actual harbor pixels, and should not
// reserve moving layers on the title or in Low mode. Accept a source URL,
// standalone HTML or extracted APK assets/index.html.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const input=process.argv[2]||'http://127.0.0.1:3012/';
const entry=/^(https?:|file:)/.test(input)?input:pathToFileURL(resolve(input)).href;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
  args:JSON.parse(process.env.CHROME_ARGS||'["--no-sandbox","--disable-gpu"]')});
try{
 for(const [width,height,density] of [[1280,800,1],[844,390,3]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:density});
  if(entry.startsWith('file:'))await context.setOffline(true);
  await context.addInitScript(()=>localStorage.setItem('pop-panic-low','off'));
  const page=await context.newPage();
  await page.goto(entry,{waitUntil:'load',timeout:180000});
  await page.evaluate(()=>{draw=()=>{};paintShimmer=()=>{};});
  await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}'});
  const styles=()=>page.evaluate(()=>{
    const view=document.querySelector('.harbor-view'),tide=document.querySelector('.tide');
    return [getComputedStyle(view).willChange,getComputedStyle(tide).willChange,getComputedStyle(tide).display];
  });
  assert.deepEqual((await styles()).slice(0,2),['auto','auto'],'title reserves no parallax layer');
  await page.evaluate(async()=>{
    field.dataset.mode='playing';document.body.dataset.mode='playing';
    scenery.style.setProperty('--harbor-shift','.36%');scenery.style.setProperty('--tide-shift','-.1152%');
    const tide=document.querySelector('.tide');if(!tide.src)tide.src=tide.dataset.src;await tide.decode();
  });
  assert.deepEqual((await styles()).slice(0,2),['transform','transform'],'active parallax layers are promoted');
  const promoted=await page.screenshot({scale:'css'});
  const override=await page.addStyleTag({content:'.harbor-view,.harbor-view .tide{will-change:auto!important}'});
  const unpromoted=await page.screenshot({scale:'css'});
  const diff=await page.evaluate(async ([a,b])=>{
    const read=async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
      const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);return g.getImageData(0,0,c.width,c.height).data;};
    const x=await read(a),y=await read(b);let sum=0,max=0;
    for(let i=0;i<x.length;i++){const d=Math.abs(x[i]-y[i]);sum+=d;max=Math.max(max,d);}
    return {mean:sum/x.length,max};
  },[promoted.toString('base64'),unpromoted.toString('base64')]);
  // A compositor can round blended pixels differently by a few byte values.
  assert.ok(diff.max<=3&&diff.mean<.05,`layer promotion changed pixels: ${JSON.stringify(diff)}`);
  await override.evaluate(node=>node.remove());
  await page.evaluate(()=>document.body.classList.add('low-graphics'));
  assert.deepEqual(await styles(),['auto','auto','none'],'Low mode cancels promotion and hides the tide as before');
  console.log(`PASS ${width}x${height} DPR ${density}: parallax RGB rounding max ${diff.max}, mean ${diff.mean.toFixed(3)}/255; ready and Low overrides`);
  await context.close();
 }
}finally{await browser.close();}
