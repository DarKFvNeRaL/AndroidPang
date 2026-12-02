// Browser regression for three approved rules: every top deck keeps the
// standing hero's head inside the playfield, a vertical shot's pose is cut by
// the next movement input (25 ms), and the touch control bar is 15% taller.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const input=process.argv[2]||'build/browser/PopAttack.html';
const entry=/^(https?:|file:)/.test(input)?input:pathToFileURL(resolve(input)).href;
const args=JSON.parse(process.env.CHROME_ARGS||JSON.stringify([
 '--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle',
 '--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'
]));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args});
try{
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  if(entry.startsWith('file:'))await context.setOffline(true);
  await context.addInitScript(()=>{
    localStorage.setItem('pop-panic-low','off');
    window.requestAnimationFrame=()=>0;
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(entry,{waitUntil:'load',timeout:180000});
  await page.evaluate(async()=>{activity();await energyWarmup;beginStage();advanceCountdown(3);});

  // 1. Top decks: the hero's head must stay at least 12 units below the top.
  const clearance=await page.evaluate(()=>{
    const out=[];
    for(let s=0;s<stages.length;s++){
      stage=s;loadStage();setMode('playing');
      let min=Infinity;
      for(const b of bricks)if(b.large)min=Math.min(min,b.y-brickHalf-heroHeight);
      out.push(+min.toFixed(2));
    }
    return out;
  });
  assert.equal(clearance.length,10);
  clearance.forEach((v,i)=>assert.ok(v>=12-1e-6,`stage ${i+1}: head clearance ${v} is inside the top edge`));

  // 2. Shot cut: after the 50 ms lock, the next walk input ends the up-shot
  // pose with a 25 ms transition; before the lock it must not cut.
  const cut=await page.evaluate(()=>{
    releaseAll();stage=0;loadStage();setMode('playing');
    player.x=W/2;player.feet=ground;player.climb=null;player.deck=null;
    bricks=[];balls=[newBall(35,60,3,0,1)];ballStartHold=100;invul=100;
    gulls=[];snacks=[];shots=[];reels=[];pickups=[];
    shield=false;greenLeft=0;shotLock=0;resumeHold=0;setTwinArrows(false);
    fire();
    const shotAt=heroShotDirection;
    step(.02);
    held.right.add('right');step(1/120);held.right.clear();
    const early={age:heroShotAge,duration:heroTransition?.duration??null,to:heroTransition?.to??null};
    for(let i=0;i<8;i++)step(1/120);
    held.right.add('right');step(1/120);
    const late={age:heroShotAge,duration:heroTransition?.duration??null,to:heroTransition?.to??null};
    held.right.clear();
    return {shotAt,early,late,fullHold:heroShotDuration()};
  });
  assert.equal(cut.shotAt,0,'a standing shot is vertical');
  assert.ok(cut.early.duration!==.025,'a walk press inside the 50 ms lock does not cut the shot');
  assert.ok(cut.late.age>=cut.fullHold-1e-9,'the walk input after the lock ends the shot pose');
  assert.equal(cut.late.duration,.025,'the cut uses a 25 ms transition');
  // Walk speed ramps in over a few frames, so the cut settles to idle first and
  // the normal idle-to-walk turn follows.
  assert.ok(cut.late.to==='idle'||String(cut.late.to).startsWith('walk-'),`the cut blends into idle or walking (${cut.late.to})`);

  // 3. Control bar: 15% taller than the previous 36.4 px phone strip.
  const bar=await page.evaluate(()=>{
    const el=document.querySelector('#cabinet .controls');
    return el?el.getBoundingClientRect().height:null;
  });
  assert.ok(bar!==null,'touch control bar is present');
  assert.ok(Math.abs(bar-36.4*1.15)<.75,`control bar height ${bar}px is about 41.9px`);

  assert.deepEqual(errors,[],'no page errors');
  console.log('PASS: top-deck clearance on every stage, 25 ms shot cut and 15% taller control bar');
}finally{
  await browser.close();
}
