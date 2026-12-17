import {chromium} from 'playwright-core';import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');
 const result=await page.evaluate(()=>{const issues=[];for(const width of [185,300,536,850])for(let w=0;w<5;w++){setWorld(w);W=width;for(let i=0;i<10;i++){stage=i;loadStage();const label=`${worldKey()} ${i+1} width ${width}`;
  for(const b of balls){const [x,y,r]=[b.x,b.y,b.r];const inside=bricks.some(p=>{const cx=Math.max(p.u*W-brickWidth(p)/2,Math.min(x,p.u*W+brickWidth(p)/2)),cy=Math.max(p.y-brickHalf,Math.min(y,p.y+brickHalf));return (x-cx)**2+(y-cy)**2<(r-.1)**2;});if(inside)issues.push(label+' spawn intersects brick');}
  const solids=w===0?mercurySolids():null;
  for(let tick=0;tick<600;tick++)for(const b of balls){if(w===0)moveMercuryStone(b,stages[stage].pace/60,solids);else{moveBall(b,stages[stage].pace/60);bounceOnBricks(b);}if(!Number.isFinite(b.x+b.y+b.dx+b.dy)||b.x<-b.r||b.x>W+b.r||b.y < -b.r||b.y>ground+b.r){issues.push(label+' invalid/outside');break;}}
 }}return issues;});
 console.log(JSON.stringify(result));assert.deepEqual(result,[]);assert.deepEqual(errors,[]);console.log('PASS: 50 stages at 4 widths, spawn/10 seconds movement bounds. Not a completion or difficulty test.');
}finally{await browser.close();}
