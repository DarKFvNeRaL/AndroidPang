import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const p=await browser.newPage();await p.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');const data=await p.evaluate(()=>{const issues=[];for(let w=0;w<5;w++){setWorld(w);W=536;for(let i=0;i<10;i++){stage=i;loadStage();const expected=balls.reduce((n,b)=>n+2**(b.k+1)-1,0);let popsMade=0;
 while(balls.length&&popsMade<500){const prev=balls.length,k=balls[0].k;pop(0,true);popsMade++;if(balls.length!==prev+(k>0?1:-1))issues.push(`${worldKey()} ${i+1}: unexpected split count`);if(!balls.every(b=>Number.isFinite(b.x+b.y+b.dx+b.dy)))issues.push(`${worldKey()} ${i+1}: invalid child`);}
 if(popsMade!==expected||balls.length)issues.push(`${worldKey()} ${i+1}: ${popsMade} vs ${expected}`);
 }}return issues;});assert.deepEqual(data,[]);console.log('PASS: all 50 starting split trees terminate with expected binary counts (scripted hits, not player completion).');}finally{await browser.close();}
