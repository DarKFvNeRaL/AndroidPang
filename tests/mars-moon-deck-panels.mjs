import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');
 const result=await page.evaluate(()=>{
  const sig=c=>Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data).join(',');let out={};
  for(const w of [0,1,2,3,4]){setWorld(w);stage=1;loadStage();const swatches=masonry.map(m=>sig(m[1]));const widths=[30,85,190],segments=[[0,1],[0,.75],[.25,1]];let variantMatch=true;
   if(w>=3)for(const width of widths)for(const [start,end] of segments){const r=masonry.map((_,k)=>sig(prism({large:true,wood:k},width,start,end).tile));if(new Set(r).size!==1)variantMatch=false;}
   const geom=bricks.filter(p=>p.large).map(p=>({w:brickWidth(p),core:coreWidth(p),x:p.u*W,y:p.y}));out[worldKey()]={swatches:new Set(swatches).size,variantMatch,geom};
  }return out;
 });
 assert.equal(result.mars.swatches,1);assert.equal(result.moon.swatches,1);assert(result.mars.variantMatch&&result.moon.variantMatch);
 assert(result.mercury.swatches>1);assert(result.venus.swatches>1);assert(result.earth.swatches>1);assert.deepEqual(errors,[]);
 console.log('PASS aligned Mars/Moon source panels and full/trimmed rendered variants; Mercury/Venus/Earth keep their material variation.');
}finally{await browser.close();}
