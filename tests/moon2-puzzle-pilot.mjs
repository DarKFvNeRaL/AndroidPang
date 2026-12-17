import {chromium} from 'playwright-core';import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const p=await b.newPage({viewport:{width:1280,height:720}});await p.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');
 for(const width of [185,300,536,850]){const r=await p.evaluate(width=>{
  setWorld(4);W=width;stage=1;loadStage();balls=[];const gold=bricks.find(x=>x.gold),lower=bricks.find(x=>x.large&&!x.wantLadder),upper=bricks.find(x=>x.large&&x.wantLadder),x=gold.u*W;
  const contact=(originY,deck)=>{player.deck=deck;player.feet=originY;const hit=arrowContact({x,originY,base:originY,dir:0,travel:400});return hit?{kind:hit.kind,gold:!!bricks[hit.i]?.gold,large:!!bricks[hit.i]?.large}:null;};
  const floor=contact(ground,null),terrace=contact(lower.y-brickHalf,lower);
  let groundBypass=false;
  for(let px=15;px<W-15;px+=2)for(const dir of [-1,0,1]){player.x=px;player.feet=ground;player.deck=null;player.face=dir||1;const origin=heroShotOrigin(dir),hit=arrowContact({x:origin.x,originY:origin.y,base:ground,dir,travel:1000});if(hit?.kind==='brick'&&bricks[hit.i]===gold)groundBypass=true;}
  const upperL=upper.u*W-coreWidth(upper)/2,lowL=lower.u*W-coreWidth(lower)/2,lowR=lower.u*W+coreWidth(lower)/2;
  const dropInside=upperL>lowL+18*mapScale()&&upperL<lowR-18*mapScale();
  const goldCount=bricks.filter(x=>x.gold).length;
  player.x=Math.max(20,x-90);pickups=[];hitBrick(bricks.indexOf(gold),x);
  const spawned=pickups[0]?.kind;
  for(let i=0;i<120&&pickups.length;i++)updatePickup(1/60);
  const resting=pickups[0]&&Math.abs(pickups[0].y+pickupRadius-(lower.y-brickHalf))<.1;
  lives=1;player.x=x;player.feet=lower.y-brickHalf;updatePickup(1/60);const collected=lives===2&&!pickups.length;
  return {floor,terrace,groundBypass,dropInside,goldCount,spawned,resting:!!resting,collected};
 },width);
 assert.equal(r.goldCount,1,JSON.stringify({width,r}));assert.equal(r.floor?.large,true,JSON.stringify({width,r}));assert.equal(r.terrace?.gold,true,JSON.stringify({width,r}));assert.equal(r.groundBypass,false,JSON.stringify({width,r}));assert(r.dropInside,JSON.stringify({width,r}));assert.equal(r.spawned,'life',JSON.stringify({width,r}));assert.equal(r.resting,true,JSON.stringify({width,r}));assert.equal(r.collected,true,JSON.stringify({width,r}));
 }console.log('PASS Moon 2: floor shot blocked, terrace shot reaches gold, upper-deck drop aligns with lower terrace at four widths; not a full playthrough.');
}finally{await b.close();}
