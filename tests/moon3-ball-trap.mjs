import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage({viewport:{width:1280,height:720}});await page.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');
 for(const width of [185,300,536,850])for(const breakAt of [1,3,7,15]){const r=await page.evaluate(({width,breakAt})=>{setWorld(4);W=width;stage=2;loadStage();
  const wall=bricks.filter(x=>!x.large&&x.spec?.c?.[0]===0&&x.spec?.c?.[1]===110).sort((a,b)=>b.y-a.y),bottom=wall[0],edge=bottom.u*W+brickWidth(bottom)/2;
  const ball=balls.find(x=>x.k===1);let maxClosed=-Infinity;
  for(let i=0;i<breakAt*120;i++){moveBall(ball,1/120);bounceOnBricks(ball);maxClosed=Math.max(maxClosed,ball.x-ball.r);}
  const x=bottom.u*W,hit=arrowContact({x,originY:ground,base:ground,dir:0,travel:ground});
  const correct=hit?.kind==='brick'&&bricks[hit.i]===bottom;if(correct)hitBrick(hit.i,x);
  let escapeSeconds=null;for(let i=0;i<2400;i++){moveBall(ball,1/120);bounceOnBricks(ball);if(ball.x-ball.r>edge+1){escapeSeconds=(i+1)/120;break;}}
  return {count:wall.length,correct,escapeSeconds,maxClosed,edge};},{width,breakAt});
  assert.equal(r.count,18,JSON.stringify({width,breakAt,r}));assert(r.maxClosed<=r.edge+.1,JSON.stringify({width,breakAt,r}));assert(r.correct,JSON.stringify({width,breakAt,r}));assert(r.escapeSeconds!==null,JSON.stringify({width,breakAt,r}));
 }
 console.log('PASS Moon 3 containment/release at 4 widths and 4 break times; escape can take up to ~10 trajectory-seconds in sampled cases.');
}finally{await browser.close();}
