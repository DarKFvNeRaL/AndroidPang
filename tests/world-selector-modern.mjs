import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:844,height:390}]){
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:3005/?map');await page.waitForFunction(()=>typeof WorldMap!=='undefined');
  await page.evaluate(()=>WorldMap.open());await page.waitForTimeout(150);
  const state=await page.evaluate(()=>({canvas:[document.getElementById('map-canvas').width,document.getElementById('map-canvas').height],render:getComputedStyle(document.getElementById('map-canvas')).imageRendering,assets:['mercury','venus','earth','mars','moon'].map(k=>document.getElementById('selector-'+k+'-art').naturalWidth),worlds:WorldMap._debug().pos.filter(p=>p.x!==null).length,dialog:document.getElementById('world-modal').getBoundingClientRect().toJSON()}));
  assert.deepEqual(state.canvas,[1280,720]);assert.equal(state.render,'auto');assert(state.assets.every(x=>x>0));assert.equal(state.worlds,5);assert(state.dialog.width<=viewport.width+1&&state.dialog.height<=viewport.height+1);
  const before=await page.evaluate(()=>WorldMap._debug().sel);await page.keyboard.press('ArrowRight');const after=await page.evaluate(()=>WorldMap._debug().sel);assert.notEqual(before,after);
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.getElementById('world-modal').open),false);assert.deepEqual(errors,[]);await page.close();
 }
 console.log('PASS selector 720p backing, image assets, keyboard, close, three responsive viewports');
}finally{await browser.close();}
