// Focused browser smoke test for the integrated motion study and unchanged play.
// Accepts an HTTP URL, a standalone HTML path, or extracted APK index.html.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const input = process.argv[2] || 'http://127.0.0.1:3001/';
const entry = /^(https?:|file:)/.test(input) ? input : pathToFileURL(resolve(input)).href;
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN,
 args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle',
       '--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
const close = (a,b,message,tolerance=1e-6) => assert.ok(Math.abs(a-b)<tolerance, `${message}: ${a} != ${b}`);
const mod = (n,d) => ((n%d)+d)%d;
try {
 for (const low of [false,true]) {
  const context = await browser.newContext({viewport:{width:844,height:390}});
  if (entry.startsWith('file:')) await context.setOffline(true);
  await context.addInitScript(low => {
    localStorage.setItem('pop-panic-low', low ? 'on' : 'off');
    window.requestAnimationFrame = () => 0;
  }, low);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(entry,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(() => ['upper','upper-blink','idle-legs','climb',
    ...heroMotionMeta.gaits.map(g => g.file.replace(/\.webp$/, ''))]
    .every(k => document.getElementById('hero-motion-'+k)?.naturalWidth), null, {timeout:60000});
  await page.evaluate(() => heroMotionWarmup);
  await page.evaluate(() => {
    beginStage(); advanceCountdown(3); balls=[newBall(30,60,3,0,1)]; ballStartHold=100;
    gulls=[]; pickups=[]; snacks=[]; bricks=[]; shots=[]; reels=[];
    shield=false; greenLeft=breakLeft=invul=heartTime=0; draw();
  });
  assert.equal(await page.evaluate(() => mode), 'playing');
  assert.equal(await page.evaluate(() => lowGraphics), low);

  // Blink is real alternate artwork, and a paused game freezes the pose clock.
  const idle = await page.evaluate(() => {
    const c=document.createElement('canvas'); c.width=256; c.height=320; const g=c.getContext('2d');
    const image=id=>{g.clearRect(0,0,256,320);g.drawImage(document.getElementById('hero-motion-'+id),0,0);return c.toDataURL();};
    const images=[image('upper'),image('upper-blink')];
    heroClock=3.5; heroShotAge=Infinity; draw();
    return {images,rect:{...heroPaintRect}};
  });
  assert.notEqual(idle.images[0],idle.images[1],'blink artwork differs from open eyes');
  assert.equal(idle.rect.source,'idle'); assert.equal(idle.rect.blink,true);

  // Actual game displacement, not time or input alone, drives the gait. Do
  // not paint between the steps: skipped render slots must not lose distance.
  const right = await page.evaluate(() => {
    heroClock=0; const before={x:player.x,distance:heroWalkDistance};
    held.right.add('test'); for(let i=0;i<36;i++)step(1/120); held.right.clear(); draw();
    const original=ctx.drawImage, ids=[];
    ctx.drawImage=function(image,...args){if(image.id?.startsWith('hero-'))ids.push(image.id);return original.call(this,image,...args);};
    try{drawPlayer();}finally{ctx.drawImage=original;}
    return {before,after:{x:player.x,distance:heroWalkDistance},rect:{...heroPaintRect},ids,stride:heroMotionMeta.strideUnits};
  });
  close(right.after.x-right.before.x,123.2*36/120,'base speed');
  close(mod(right.after.distance-right.before.distance,right.stride),mod(right.after.x-right.before.x,right.stride),'distance-driven right phase');
  assert.equal(right.rect.source,'walk'); assert.equal(right.rect.mirrored,false);
  assert.equal(right.rect.gaitLevel,10); assert.equal(right.rect.renderedPose,'side');
  assert.ok(right.ids.includes('hero-motion-gait-100') && right.ids.includes('hero-motion-upper'),'reviewed layers actually drawn');
  const sourceFrame=55+right.rect.frame/48*(186-55);
  assert.ok(sourceFrame>=140 && sourceFrame<=165,'test samples flat-foot support');
  close(right.rect.supportCorrection,-(right.rect.phase-right.rect.frame/48)*right.stride,'sub-frame contact correction');

  const stopped = await page.evaluate(() => {
    const distance=heroWalkDistance,frame=heroPaintRect.frame;
    for(let i=0;i<12;i++)step(1/120); draw(); const settling={...heroPaintRect};
    for(let i=0;i<20;i++)step(1/120); draw();
    return {distance,frame,settling,rest:{...heroPaintRect}};
  });
  close(stopped.settling.walkDistance,stopped.distance,'stopped phase does not drift');
  assert.equal(stopped.settling.frame,stopped.frame);
  assert.ok(stopped.settling.gaitLevel>0 && stopped.settling.gaitLevel<10,'stride settles toward idle');
  assert.equal(stopped.rest.gaitLevel,0); assert.equal(stopped.rest.source,'idle');

  const leftShot = await page.evaluate(() => {
    const before={x:player.x,distance:heroWalkDistance}; held.left.add('test');
    for(let i=0;i<12;i++)step(1/120); const movedX=player.x; shots=[]; reels=[]; fire(); draw();
    const first={shot:{...shots[0]},rect:{...heroPaintRect},feet:player.feet};
    for(let i=0;i<12;i++)step(1/120); draw(); held.left.clear();
    return {before,movedX,afterX:player.x,first,after:{...heroPaintRect},stride:heroMotionMeta.strideUnits};
  });
  close(leftShot.movedX-leftShot.before.x,-123.2*.1,'left base movement');
  close(mod(leftShot.first.rect.walkDistance-leftShot.before.distance,leftShot.stride),
    mod(leftShot.before.x-leftShot.movedX,leftShot.stride),'left phase follows distance');
  assert.equal(leftShot.first.rect.source,'shoot-walk'); assert.equal(leftShot.first.rect.mirrored,true);
  assert.equal(leftShot.first.shot.age,0,'moving shot is immediate');
  close(leftShot.first.shot.x,leftShot.movedX,'left shot origin');
  close(leftShot.first.shot.tip,leftShot.first.feet-57.2+4,'unchanged shot height');
  close(leftShot.first.rect.muzzle.x,leftShot.first.shot.x,'left muzzle aligned with shot',.02);
  assert.ok(leftShot.afterX < leftShot.movedX-10,'walking is not locked by firing');
  assert.equal(leftShot.after.source,'shoot-walk');

  const pause = await page.evaluate(() => {
    for(let i=0;i<12;i++)step(1/120); shots=[]; reels=[]; fire(); draw();
    const before={...heroPaintRect}; setMode('paused'); for(let i=0;i<60;i++)step(1/120); draw();
    return {before,after:{...heroPaintRect},mode};
  });
  assert.equal(pause.before.source,'shoot-idle'); assert.equal(pause.before.mirrored,true);
  assert.equal(pause.mode,'paused'); assert.equal(pause.after.source,'shoot-idle');
  close(pause.after.shotAge,pause.before.shotAge,'pause freezes recoil');
  close(pause.after.walkDistance,pause.before.walkDistance,'pause freezes gait');

  const resume = await page.evaluate(() => {
    resumeGame(); held.right.add('test'); const x=player.x,distance=heroWalkDistance;
    for(let i=0;i<120;i++)step(1/120); const heldResult={x:player.x,distance:heroWalkDistance};
    for(let i=0;i<12;i++)step(1/120); shots=[]; reels=[]; fire(); draw();
    return {x,distance,held:heldResult,shot:{...shots[0]},rect:{...heroPaintRect}};
  });
  close(resume.held.x,resume.x,'resume hold preserves position');
  close(resume.held.distance,resume.distance,'resume hold preserves animation');
  assert.equal(resume.rect.source,'shoot-walk'); assert.equal(resume.rect.mirrored,false);
  close(resume.rect.muzzle.x,resume.shot.x,'right muzzle aligned with shot',.02);
  assert.equal(resume.shot.age,0,'right shot is immediate');
  if (!low && process.env.HERO_SCREENSHOT) await page.screenshot({path:process.env.HERO_SCREENSHOT});

  const boost = await page.evaluate(() => {
    shots=[]; reels=[]; heroShotAge=Infinity; speedBoots=true;
    const before={x:player.x,distance:heroWalkDistance};
    for(let i=0;i<20;i++)step(1/120); held.right.clear(); draw();
    return {before,after:{x:player.x,distance:heroWalkDistance},stride:heroMotionMeta.strideUnits};
  });
  close(boost.after.x-boost.before.x,154*20/120,'boost speed');
  close(mod(boost.after.distance-boost.before.distance,boost.stride),
    mod(boost.after.x-boost.before.x,boost.stride),'boost phase follows distance');
  const wall = await page.evaluate(() => {
    player.x=15; player.face=-1; held.left.add('test'); const distance=heroWalkDistance;
    for(let i=0;i<8;i++)step(1/120); held.left.clear(); draw();
    return {distance,after:heroWalkDistance,x:player.x,moving:heroPaintRect.moving};
  });
  close(wall.after,wall.distance,'blocked movement does not advance the stride');
  assert.equal(wall.x,15); assert.equal(wall.moving,false);

  const up = await page.evaluate(() => {
    stage=2; loadStage(); setMode('playing'); ballStartHold=100;
    balls=[newBall(30,60,3,0,1)]; bricks=bricks.filter(b=>b.large);
    const d=stairDecks[0]; player.x=edgeOf(d,d.railSides[0]); useStairs(); draw();
    const initial={feet:player.feet,distance:heroClimbDistance}; held.climb.add('test');
    for(let i=0;i<30;i++)step(1/120); held.climb.clear(); draw();
    return {initial,feet:player.feet,rect:{...heroPaintRect},climb:!!player.climb,ground};
  });
  assert.equal(up.climb,true,'entered an actual stage ladder');
  assert.equal(up.rect.source,'climb'); assert.equal(up.rect.renderedPose,'climb');
  close(up.initial.feet-up.feet,98*30/120,'actual ladder speed');
  close(up.rect.climbDistance,up.ground-up.feet,'ladder phase anchored to rung grid');
  assert.equal(up.rect.frame,Math.floor(mod(up.rect.climbDistance/20,1)*48));
  const hold = await page.evaluate(() => {
    const before={feet:player.feet,distance:heroClimbDistance,frame:heroPaintRect.frame};
    for(let i=0;i<12;i++)step(1/120); draw(); return {before,after:{feet:player.feet,distance:heroClimbDistance,frame:heroPaintRect.frame}};
  });
  assert.deepEqual(hold.after,hold.before,'ladder hold freezes height and limbs');
  const down = await page.evaluate(() => {
    held.descend.add('test'); for(let i=0;i<10;i++)step(1/120); held.descend.clear(); draw();
    const beforeShot={feet:player.feet,distance:heroClimbDistance,rect:{...heroPaintRect}};
    shots=[]; reels=[]; fire(); draw(); return {beforeShot,shots:shots.length,after:{...heroPaintRect}};
  });
  close(down.beforeShot.feet-hold.before.feet,98*10/120,'ladder descent speed');
  assert.ok(down.beforeShot.distance<hold.before.distance,'descending reverses distance phase');
  assert.equal(down.shots,1,'ladder fire remains immediate');
  assert.equal(down.after.source,'climb'); assert.equal(down.after.renderedPose,'climb','ladder hands remain on the rear pose');

  const drop = await page.evaluate(() => {
    shots=[]; reels=[]; heroShotAge=Infinity; player.climb=null; player.deck=null;
    player.feet=ground-30; player.falling=true; player.dy=0; player.dropStart=player.feet; bricks=[];
    const start=player.feet; for(let i=0;i<10;i++)step(1/120); draw();
    const mid={feet:player.feet,rect:{...heroPaintRect}};
    for(let i=0;i<200 && player.falling;i++)step(1/120); draw();
    return {start,mid,end:{feet:player.feet,rect:{...heroPaintRect}},ground};
  });
  assert.ok(drop.mid.feet>drop.start && drop.mid.rect.falling,'real fall advances downward');
  close(drop.end.feet,drop.ground,'fall lands on the original floor');
  assert.equal(drop.end.rect.falling,false); assert.ok(drop.end.rect.landingAge<.32,'landing squash starts');

  const impact = await page.evaluate(() => {
    player.x=W/2; player.moving=false; balls=[newBall(player.x,ground-30,0,0,0),newBall(30,60,3,0,1)];
    shield=false; greenLeft=invul=0; ballStartHold=100; const before=lives; step(1/120); draw();
    return {before,after:lives,rect:{...heroPaintRect}};
  });
  assert.equal(impact.after,impact.before-1,'normal collision costs a life');
  assert.equal(impact.rect.hit,true); close(impact.rect.hitAge,0,'hit reaction starts on impact');
  const knockout = await page.evaluate(() => {
    lives=1; invul=0; balls=[newBall(player.x,ground-30,0,0,0),newBall(30,60,3,0,1)];
    step(1/120); const before=heroHitAge; for(let i=0;i<20;i++)step(1/120); draw();
    return {mode,before,after:heroHitAge,rect:{...heroPaintRect}};
  });
  assert.equal(knockout.mode,'knockout'); assert.ok(knockout.after>knockout.before,'knockout reaction keeps animating');
  assert.equal(knockout.rect.hit,true);
  await page.evaluate(() => {setMode('playing'); clearStage(); draw();});
  assert.equal(await page.evaluate(() => heroPaintRect.source),'clear');
  assert.equal(await page.evaluate(() => heroPaintRect.renderedPose),'clear','existing celebration art retained');
  assert.equal(await page.evaluate(() => stageFault),false);
  assert.deepEqual(errors,[]);
  console.log(`PASS ${low?'Low':'Normal'}: distance gait, shots, pause, ladder up/hold/down, fall/landing, hit/knockout and clear`);
  await context.close();
 }
} finally { await browser.close(); }
