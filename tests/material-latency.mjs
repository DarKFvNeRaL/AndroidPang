// Use the same Chromium binary for both builds. Pass a standalone HTML path.
// This is a deliberately bursty draw-cost probe, not an estimate of game FPS.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'[]')});
try{
  const samples=[];
  for(let n=0;n<5;n++){
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    await page.goto(pathToFileURL(resolve(process.argv[2]||'Pop-Attack.html')).href);
    await page.click('#primary');await page.waitForFunction(()=>mode==='playing');
    samples.push(await page.evaluate(()=>{
      const f={x:150,y:100,k:3,r:sizes[3],age:.04,angle:1,c:4},start=performance.now();
      for(let c=0;c<colors.length;c++){f.c=c;drawBall(f);drawBubblePop(f);}
      ctx.getImageData(100,100,1,1); // Include pending raster work on both builds.
      return performance.now()-start;
    }));await page.close();
  }
  console.log({samplesMs:samples,medianMs:[...samples].sort((a,b)=>a-b)[2]});
}finally{await browser.close();}
