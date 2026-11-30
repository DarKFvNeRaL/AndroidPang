// Crate snapshots must preserve the existing art and keep a synchronous
// fallback when bitmap creation is unavailable or blocked. Pass an HTTP URL,
// standalone HTML or an extracted APK assets/index.html.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const input=process.argv[2] || 'http://127.0.0.1:3012/';
const entry=/^(https?:|file:)/.test(input)?input:pathToFileURL(resolve(input)).href;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
  args:JSON.parse(process.env.CHROME_ARGS||'["--no-sandbox","--disable-gpu"]')});
try{
 for(const scenario of ['bitmap','blocked','unavailable']){
  const context=await browser.newContext({viewport:{width:844,height:390}});
  if(entry.startsWith('file:'))await context.setOffline(true);
  await context.addInitScript(scenario=>{
    window.requestAnimationFrame=()=>0;
    if(scenario==='blocked')window.createImageBitmap=()=>Promise.reject(new Error('blocked'));
    if(scenario==='unavailable')window.createImageBitmap=undefined;
  },scenario);
  const page=await context.newPage();const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(entry,{waitUntil:'load',timeout:180000});
  const result=await page.evaluate(async scenario=>{
    const report=[];
    for(const kind of lootKinds){
      const original=crateTile(kind),promise=crateSnapshots.get(kind);
      if(!original)throw Error('crate icon did not load: '+kind);
      if(promise)await promise;
      const cached=crates.get(kind);
      const snapshot=typeof ImageBitmap==='function'&&cached instanceof ImageBitmap;
      let max=0,total=0,changed=0;
      if(snapshot){
        // Compare both transparent and opaque backing, fractional placement,
        // and the same high-quality resampling used in the game.
        for(const [scale,x,y,background] of [[.28,9.3,11.7,false],[.63,3.8,6.2,true],[1.17,5.1,3.9,true]]){
          const render=image=>{
            const c=surface(260,260),g=c.getContext('2d');
            if(background){g.fillStyle='#217187';g.fillRect(0,0,c.width,c.height);}
            g.globalAlpha=.83;g.imageSmoothingQuality='high';
            g.drawImage(image,x,y,192*scale,192*scale);
            return g.getImageData(0,0,c.width,c.height).data;
          };
          const a=render(original),b=render(cached);
          for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);max=Math.max(max,d);total+=d;if(d)changed++;}
        }
      }
      report.push({kind,snapshot,sameFallback:cached===original,max,total,changed});
    }
    return {report,pending:crateSnapshots.size};
  },scenario);
  for(const item of result.report){
    if(scenario==='bitmap'){
      assert.equal(item.snapshot,true,`${item.kind}: snapshot should be usable`);
      assert.equal(item.max,0,`${item.kind}: snapshot must match the original tile pixel-for-pixel`);
    }else{
      assert.equal(item.snapshot,false,`${item.kind}: no bitmap on ${scenario}`);
      assert.equal(item.sameFallback,true,`${item.kind}: retain the original tile`);
    }
  }
  assert.equal(result.pending,0,'completed snapshots are not retained');
  assert.deepEqual(errors,[]);
  console.log(`PASS ${scenario}: ${result.report.length} crates, lossless snapshots and safe fallback`);
  await context.close();
 }
}finally{await browser.close();}
