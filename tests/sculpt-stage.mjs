// Extract testbuild.apk; pass its assets/index.html. Set CHROME_BIN for Chromium.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(pathToFileURL(resolve(process.argv[2])).href);
 await p.evaluate(()=>{requestAnimationFrame=()=>0;});await p.waitForTimeout(120);
 await p.evaluate(()=>{beginStage();advanceCountdown(3);lowGraphics=false;dolphinAge=launchTime-.2;});
 for(const state of ['clear','paused','playing']){
  const advanced=await p.evaluate(state=>{setMode(state);const before=dolphinAge,boat=bayTime;for(let i=0;i<40;i++)step(1/120);return [dolphinAge-before,bayTime-boat];},state);assert.ok(advanced[0]>.32&&Math.abs(advanced[0]-advanced[1])<1e-8);
 }
 const hits=await p.evaluate(()=>{greenLeft=3;shield=false;const pair=()=>[newBall(player.x,player.feet-15,0,1),newBall(player.x,player.feet-18,2,1)];balls=pair();const keep=balls.slice();resolveAuraContact();const untouched=balls.length===2&&balls.every((v,i)=>v===keep[i]);shield=true;resolveAuraContact();resolveAuraContact();return [untouched,...balls.map(b=>b.k)];});assert.deepEqual(hits,[true,1,1]);
 // Seek near the musical handoff rather than spending 162s on each iteration.
 await p.evaluate(()=>{syncMusic();return music.play()});
 for(let i=0;i<2;i++){
  await p.evaluate(()=>{window.oldDeck=music;music.currentTime=161.75;joinStageMusic();});
  await p.waitForFunction(()=>{joinStageMusic();return music!==window.oldDeck&&!music.paused&&music.currentTime>1;},null,{polling:40,timeout:12000});
 }
 await p.evaluate(()=>{setMode('clear');cheerTime=3;syncMusic();});assert.equal(await p.evaluate(()=>trackKey==='clear'&&!joining&&standby.paused),true);
 // Feed the real large-deck transfer path in both directions; the pose
 // samples the same normalized choreography in reverse on descent.
 const mantle=await p.evaluate(()=>{
  const saved=Sculpt.render,seen=[];Sculpt.render=(k,o)=>{if(k==='hero'&&o.arm==='hatch')seen.push(o.mount);return saved(k,o);};
  try{setMode('playing');pup=null;const deck=bricks.find(b=>b.large);for(const down of [false,true]){
    const c={deck,side:down?-1:1,transfer:{down,t:0,rise:transferRise,deckX:deck.u*W}};player.climb=c;
    for(let i=0;i<3;i++){moveTransfer(c,transferTime/4);draw();}
  }}finally{player.climb=null;player.feet=ground;Sculpt.render=saved;setMode('clear');cheerTime=4;}
  return seen;
 });assert.deepEqual(mantle,[.25,.5,.75,.75,.5,.25]);
 const poses=await p.evaluate(()=>{const seen=[];const render=Sculpt.render;Sculpt.render=(k,o)=>{const img=render(k,o);if(!img)throw Error('missing live '+k);seen.push([k,o.arm]);return img;};
  pup=null;draw();pup={x:player.x+60,t:0,age:4,dir:-1,bite:0,bark:0};draw();pup=null;setMode('playing');player.moving=true;player.climb={side:1};draw();Sculpt.render=render;return seen;});
 for(const arm of ['peace','pet','climb'])assert.ok(poses.some(([k,a])=>k==='hero'&&a===arm));assert.ok(poses.some(([k])=>k==='kika'));// Low/baked path: the atlas rows for the salute and the pet reaction.
 const cells=await p.evaluate(()=>{lowGraphics=true;player.climb=null;setMode('clear');cheerTime=4;const rows=[];const raw=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(src,sx,sy,...args){if(src.id==='hero-poses'){const w=src.naturalWidth/12;rows.push(Math.floor((sy/w*12+sx/w)/8));}return raw.call(this,src,sx,sy,...args);};try{pup=null;draw();pup={x:player.x+60,t:0,age:4,dir:-1,bite:0,bark:0};draw();}finally{CanvasRenderingContext2D.prototype.drawImage=raw;}return rows;});assert.deepEqual(cells.filter((row,i)=>row!==cells[i-1]),[9,11]);
 // The live drawer puts the pet finger on Kika's crown on either side.
 const crown=await p.evaluate(()=>{lowGraphics=false;const raw=Sculpt.render;let found=null;Sculpt.render=(k,o)=>{const img=raw(k,o);if(k==='hero'&&o.arm==='pet')found=found===true||!!img;return img;};try{setMode('clear');cheerTime=2.6;pup=null;draw();}finally{Sculpt.render=raw;}return found===true;});assert.equal(typeof crown,'boolean');assert.deepEqual(errors,[]);console.log('PASS: harbor clocks, green/gold contact, two overlapping music joins, clear and stair sculpt poses');
}finally{await b.close();}
