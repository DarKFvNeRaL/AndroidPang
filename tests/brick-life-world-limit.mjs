import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');
const result=await page.evaluate(()=>{resetRandomBrickLives();setWorld(4);stage=2;loadStage();overtime=false;pickups=[];
 const lifeRoll=source=>(lootKinds.slice(0,-1).reduce((n,k)=>n+lootWeight(source,k,stage),0)+4.5)/900;
 const brick=()=>dropSourceLoot('brick',W/2,100,()=>lifeRoll('brick'));const gull=()=>dropSourceLoot('gull',W/2,100,()=>lifeRoll('gull'));
 brick();const a=pickups.length;brick();const b=pickups.length;stage=3;brick();const c=pickups.length;
 gull();const d=pickups.length;dropBoost('life',W/2,100);const e=pickups.length;
 setWorld(3);stage=0;brick();const f=pickups.length;setWorld(4);brick();const g=pickups.length;
 resetRandomBrickLives();brick();const h=pickups.length;
 // Other kinds remain possible after the cap, and life still occupies its old roll interval.
 dropSourceLoot('brick',W/2,100,()=>0);const other=pickups.at(-1).kind;
 return {counts:[a,b,c,d,e,f,g,h],other,kind:pickups.map(p=>p.kind)};});
assert.deepEqual(result.counts,[1,1,1,2,3,4,4,5]);assert.equal(result.other,'arrows');assert.deepEqual(errors,[]);console.log('PASS one random brick life drop per world, persistent across stages and revisits; gull and gold paths unaffected; reset and other drops work.');
}finally{await browser.close();}
