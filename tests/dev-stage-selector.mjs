import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:844,height:390}]){
 const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');
 await page.waitForFunction(()=>document.getElementById('dev-stage-open')&&!document.getElementById('dev-stage-open').hidden);
 await page.click('#dev-stage-open');assert.equal(await page.locator('#dev-stage-dialog').evaluate(el=>el.open),true);assert.equal(await page.locator('#dev-stage-worlds button').count(),5);
 for(let w=0;w<5;w++){await page.locator('#dev-stage-worlds button').nth(w).click();assert.equal(await page.locator('#dev-stage-list button').count(),10);const names=await page.locator('#dev-stage-list button').allTextContents();assert.equal(new Set(names).size,10);}
 const rect=await page.locator('#dev-stage-dialog').boundingBox();assert(rect.width<=viewport.width&&rect.height<=viewport.height);
 const before=await page.evaluate(()=>({unlock:localStorage.getItem('pop-attack-worlds'),best:localStorage.getItem('pop-panic-best')}));
 await page.locator('#dev-stage-list button').nth(1).click();await page.waitForFunction(()=>world===4&&stage===1&&mode==='countdown');
 const started=await page.evaluate(()=>({name:stages[stage].name,devStageTesting,lives,score,unlock:localStorage.getItem('pop-attack-worlds')}));assert.equal(started.name,'Silver Rim');assert(started.devStageTesting);assert.equal(started.lives,3);assert.equal(started.score,0);assert.equal(started.unlock,before.unlock);
 await page.evaluate(()=>{setMode('playing');points(999999)});await page.waitForTimeout(50);const best=await page.evaluate(()=>localStorage.getItem('pop-panic-best'));assert.equal(best,before.best);
 await page.click('#dev-stage-open');assert.equal(await page.evaluate(()=>mode),'paused');await page.click('#dev-stage-close');await page.waitForFunction(()=>mode==='playing');
 await page.click('#dev-stage-open');await page.locator('#dev-stage-worlds button').nth(0).click();await page.locator('#dev-stage-list button').nth(0).click();await page.waitForFunction(()=>world===0&&stage===0&&mode==='countdown');assert.equal(await page.evaluate(()=>localStorage.getItem('pop-attack-worlds')),before.unlock);
 assert.deepEqual(errors,[]);await page.close();
 }console.log('PASS temporary selector: all 50 listed, direct stage jumps, play/pause cancel, no saved score/unlock, 3 viewport sizes.');
}finally{await browser.close();}
