import {chromium} from 'playwright-core';import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const p=await browser.newPage({viewport:{width:1280,height:720}});await p.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');
 for(const [w,st] of [[3,4],[4,1]])for(const width of [185,300,536,850]){const result=await p.evaluate(({w,st,width})=>{
  setWorld(w);W=width;stage=st;loadStage();mode='playing';const upper=bricks.find(x=>x.large&&x.wantLadder);const lower=bricks.find(x=>x.large&&!x.wantLadder);
  player.x=edgeOf(upper,1);held.climb.add('test');for(let t=0;t<600&&player.deck!==upper;t++)moveOnStairs(1/60,1/60);held.climb.delete('test');
  const climbed=player.deck===upper;const feet=player.feet;
  // Walk left exactly as step() does and let moveOnStairs apply falling/landing.
  held.left.add('test');for(let t=0;t<500&&player.deck!==lower;t++){if(!player.falling)player.x=clamp(player.x-playerBaseSpeed/60,15,W-15);else held.left.delete('test');moveOnStairs(1/60,1/60);}held.left.delete('test');
  return {climbed,feet,landed:player.deck===lower,x:player.x,y:player.feet,upper:upper.y,lower:lower.y};
 },{w,st,width});assert(result.climbed&&result.landed,JSON.stringify({w,st,width,result}));}
 console.log('PASS Mars 5 and Moon 2 real ladder and walking/drop onto terrace at four widths (no ball interference).');
}finally{await browser.close();}
