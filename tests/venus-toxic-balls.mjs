import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.GAME_URL||'http://127.0.0.1:3005/?map');
await page.evaluate(()=>{setWorld(1);requestPlayArt();});await page.waitForFunction(()=>sheetReady(venusToxicArt));
const r=await page.evaluate(()=>{stage=0;setWorld(1);loadStage();greenLeft=0;bombIn=0;const radii=[0,1,2,3].map(k=>newBall(240,140,k,1,1).r);
const tiles=[];for(let c=0;c<8;c++){let row=[];for(let k=0;k<4;k++){let t=venusToxicTile(c,k),g=t.getContext('2d');row.push({w:t.width,center:[...g.getImageData(t.width/2,t.height/2,1,1).data],corner:g.getImageData(0,0,1,1).data[3]});}tiles.push(row);}
const cue=newBall(240,140,2,1,4);const colorDefault=visibleBallColor(cue);greenLeft=3;const colorAura=visibleBallColor(cue);greenLeft=0;bombIn=1;const colorBomb=visibleBallColor(cue);bombIn=0;const tiny=visibleBallColor(newBall(240,140,0,1,5));
function trajectory(w,k){setWorld(w);stage=0;let b=newBall(250,120,k,1,1),o=[];for(let n=0;n<100;n++){moveBall(b,1/120);o.push([b.x,b.y,b.dx,b.dy,b.r]);}return o;}
let motion=[0,1,2,3].every(k=>JSON.stringify(trajectory(1,k))===JSON.stringify(trajectory(2,k)));
setWorld(1);const loaded=[];for(let i=0;i<10;i++){stage=i;loadStage();loaded.push(balls.length>0&&balls.every(b=>b.r===sizes[b.k]));}
return {radii,expected:[...sizes],tiles,colorDefault,colorAura,colorBomb,tiny,motion,loaded};});
assert.deepEqual(r.radii,r.expected);assert(r.motion);assert(r.loaded.every(Boolean));assert.equal(r.colorDefault,4);assert.equal(r.colorAura,2);assert.equal(r.colorBomb,0);assert.equal(r.tiny,0);for(const [i,row] of r.tiles.entries())for(const [k,t] of row.entries()){assert.equal(t.w,32<<k);assert.equal(t.corner,0);assert(t.center[3]>0,`opaque ball center ${i}/${k}`);}assert(new Set(r.tiles.map(row=>row[3].center.slice(0,3).join(','))).size>=7);assert.deepEqual(errors,[]);console.log('PASS Venus toxic art: 8 colors, 4 unchanged radii, red tiny/bomb and green aura cues, Earth-matching ball physics and 10 Venus starts.');
}finally{await browser.close();}
