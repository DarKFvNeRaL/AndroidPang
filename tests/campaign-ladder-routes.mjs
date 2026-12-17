import {chromium} from 'playwright-core';import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage();await page.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');const result=await page.evaluate(()=>{const failures=[],cleared=[];
 for(const width of [185,300,536,850])for(let w=0;w<5;w++){setWorld(w);W=width;for(let st=0;st<10;st++){
  stage=st;loadStage();mode='playing';const ladders=bricks.filter(x=>x.large&&x.railTop);
  for(const deck of ladders)for(const side of deck.railSides){
   const reset=()=>{player={x:edgeOf(deck,side),feet:ground,climb:null,deck:null,falling:false,dy:0,face:1,moving:false};};
   const climb=()=>{reset();held.climb.add('test');for(let i=0;i<500&&player.deck!==deck;i++)moveOnStairs(1/60,1/60);held.climb.delete('test');return player.deck===deck;};
   if(climb())continue;
   let shots=0,success=false;balls=[];
   for(;shots<12;shots++){reset();const shot=arrowContact({x:player.x,originY:ground,base:ground,dir:0,travel:ground});if(!shot||shot.kind!=='brick'||bricks[shot.i].large)break;hitBrick(shot.i,player.x);if(climb()){success=true;shots++;break;}}
   const item={width,world:worldKey(),stage:st+1,side,y:deck.y,shots};if(success)cleared.push(item);else failures.push(item);
  }
 }}return {failures,cleared};});assert.deepEqual(result.failures,[],JSON.stringify(result));console.log('PASS: all ladder shafts reachable at four widths in hazard-free simulation; some require clearing glass:',JSON.stringify(result.cleared));}finally{await browser.close();}
