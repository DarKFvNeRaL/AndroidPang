import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
try {await page.goto('http://127.0.0.1:3004/?map');await page.waitForTimeout(800);
 const result=await page.evaluate(()=>{setWorld(0);const out=[];for(let i=0;i<10;i++){stage=i;loadStage();const solids=mercurySolids();let maxOverlap=0,bad=0;for(let n=0;n<1200;n++)for(const b of balls){moveMercuryStone(b,1/60*stages[stage].pace,solids);let overlap=0;for(const q of solids)if(hexBoxOverlap(b,q))overlap++;maxOverlap=Math.max(maxOverlap,overlap);if(!Number.isFinite(b.x)||!Number.isFinite(b.y)||b.x < -b.r||b.x>W+b.r||b.y<-b.r||b.y>ground+b.r)bad++;}out.push({stage:i+1,maxOverlap,bad});}return out;});assert(result.every(x=>x.maxOverlap===0&&x.bad===0),JSON.stringify(result));console.log('PASS: Mercury starting waves stayed in bounds without persistent solid overlap for 20 seconds of stage time:', JSON.stringify(result));
}finally{await browser.close();}
