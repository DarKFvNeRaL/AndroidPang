import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map',{waitUntil:'load'});
 for(const [w,expected] of [[0,'ufo'],[1,'ufo'],[2,'gull'],[3,'ufo'],[4,'gull'],[2,'gull'],[0,'ufo'],[4,'gull']]){
  const data=await page.evaluate(async w=>{setWorld(w);await Promise.all(['gull-atlas','gull-shadow-art','gull-drop-art'].map(id=>{const im=document.getElementById(id);if(!im.getAttribute('src'))im.src=im.dataset.src;return im.decode();}));return ['gull-atlas','gull-shadow-art','gull-drop-art'].map(id=>({src:document.getElementById(id).dataset.src,width:document.getElementById(id).naturalWidth}));},w);
  assert(data.every(x=>x.src.includes(expected)&&x.width>0),`${w}: ${JSON.stringify(data)}`);
 }
 const geometry=await page.evaluate(()=>{
  setWorld(4);stage=0;loadStage();const before=drawMoonGullHelmet;let count=0;drawMoonGullHelmet=function(g){count++;return before(g);};
  for(let i=0;i<24;i++)for(const dir of [-1,1]){gulls=[{x:300,y:130,dx:dir*100,vy:0,phase:(i+.1)*2*Math.PI/24,scared:false}];drawGulls();}
  const moon=count;setWorld(2);gulls=[{x:300,y:130,dx:100,vy:0,phase:0,scared:false}];drawGulls();const earth=count-moon;drawMoonGullHelmet=before;
  return {moon,earth};
 });
 assert.equal(geometry.moon,48);assert.equal(geometry.earth,0);assert.deepEqual(errors,[]);
 console.log('PASS Moon gull flight, shadow and drops sheets, switches among worlds, helmet draws for all 24 frames and both directions only on Moon.');
}finally{await browser.close();}
