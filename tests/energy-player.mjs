// Energy-character integration and gameplay. Pass an HTTP URL,
// standalone HTML, or an extracted APK assets/index.html. Chromium/Playwright
// exercise browser behavior; this is not a physical Android performance test.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const input=process.argv[2] || 'http://127.0.0.1:3011/';
const entry=/^(https?:|file:)/.test(input)?input:pathToFileURL(resolve(input)).href;
const args=JSON.parse(process.env.CHROME_ARGS || JSON.stringify([
 '--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle',
 '--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'
]));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args});
const close=(a,b,msg,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${msg}: ${a} != ${b}`);
const mod=(x,n)=>((x%n)+n)%n;
const scenarios=(process.env.ENERGY_CONTEXTS || 'normal,low,no-webgl,worker-blocked,worker-failure').split(',');
try{
 for(const scenario of scenarios){
  const low=scenario==='low',noWebGL=scenario==='no-webgl',blocked=scenario==='worker-blocked',failure=scenario==='worker-failure';
  const context=await browser.newContext({viewport:{width:844,height:390}});
  if(entry.startsWith('file:'))await context.setOffline(true);
  await context.addInitScript(({low,noWebGL,blocked,failure})=>{
    localStorage.setItem('pop-panic-low',low?'on':'off');
    window.requestAnimationFrame=()=>0;
    if(blocked)window.Worker=undefined;
    if(failure){
      // Simulate a software renderer whose browser exposes Worker but rejects
      // its Blob at startup; the normal WebGL shader must take over.
      const original=WebGLRenderingContext.prototype.getParameter;
      WebGLRenderingContext.prototype.getParameter=function(p){return p===0x9246||p===0x1f01?'SwiftShader test':original.call(this,p);};
      window.Worker=class {constructor(){setTimeout(()=>this.onerror?.({message:'blocked worker',preventDefault(){}}),0);}
        postMessage(){} terminate(){} };
    }
    if(noWebGL){const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return /^(webgl|experimental-webgl|webgl2)$/.test(type)?null:original.call(this,type,...args);
      };
    }
  },{low,noWebGL,blocked,failure});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(entry,{waitUntil:'load',timeout:180000});
  const title=await page.evaluate(()=>({warmup:energyWarmup,lighting:EnergyLighting.info().attempted,
    textures:[...document.querySelectorAll('[id^="energy-"]')].filter(im=>im.hasAttribute('src')).length}));
  assert.deepEqual(title,{warmup:null,lighting:false,textures:0},'the untouched title does not decode gameplay textures');
  await page.evaluate(()=>{activity();return energyWarmup;});
  assert.equal(await page.evaluate(()=>mode),'world','starting the game begins the asset warmup');
  assert.deepEqual(await page.evaluate(()=>energyLoadFailures),[],`${scenario}: image decoding`);
  await page.evaluate(()=>{
    beginStage();advanceCountdown(3);balls=[newBall(30,60,3,0,1)];ballStartHold=100;
    gulls=[];pickups=[];snacks=[];bricks=[];shots=[];reels=[];
    shield=false;greenLeft=breakLeft=heartTime=0;invul=120;draw();
  });
  assert.equal(await page.evaluate(()=>mode),'playing');
  assert.equal(await page.evaluate(()=>lowGraphics),low);
  assert.equal(await page.evaluate(()=>heroPaintRect.source),'matched-idle');
  // A software-worker result is asynchronous; gameplay can show the same raw
  // pose briefly until its first lit bitmap arrives. Test the completed path.
  const first=await page.evaluate(()=>EnergyLighting.info());
  if(first.backend==='software-worker'){
    const target=first.software.requested;
    await page.waitForFunction(id=>EnergyLighting.info().software?.completed>=id,target,{polling:20,timeout:20000});
    await page.evaluate(()=>draw());
  }
  const lighting=await page.evaluate(()=>({rect:{...heroPaintRect},info:EnergyLighting.info()}));
  assert.equal(lighting.rect.lighting,low||noWebGL?'canvas-fallback':'normal-map',lighting.info.error);
  if(blocked||failure)assert.equal(lighting.info.backend,'webgl',JSON.stringify(lighting.info));
  if(failure)assert.match(lighting.info.softwareError,/blocked worker/);
  if(!low&&!noWebGL){
    assert.equal(lighting.info.available,true,lighting.info.error);
    // Vary only the sun, blue emitter, and subframe fraction. Read the actual
    // WebGL result rather than merely checking that the shader compiled.
    const pixels=await page.evaluate(async()=>{
      const c=document.createElement('canvas');c.width=384;c.height=640;const g=c.getContext('2d');
      async function grab(name,frame,fraction,sun,blue){
        // The renderer serves whichever density variant matches its backend;
        // ask through the same key the game uses, once its images decoded.
        await requestEnergy(name,true);
        const args=[energyStateKey(name),frame,fraction,energyImages(name),sun,[1,.95,.9],[.55,.19],blue];
        let img=EnergyLighting.render(...args),info=EnergyLighting.info();
        if(info.backend==='software-worker'){
          const target=info.software.requested,deadline=performance.now()+20000;
          while(EnergyLighting.info().software?.completed<target){
            if(performance.now()>deadline)throw Error('lighting worker timed out');
            await new Promise(resolve=>setTimeout(resolve,10));
          }
          img=EnergyLighting.render(...args);
        }
        if(!img)throw Error('no lit sprite');
        g.clearRect(0,0,384,640);g.drawImage(img,0,0,384,640);return g.getImageData(0,0,384,640).data;
      }
      const a=await grab('matched-idle',0,0,[-.9,.4,.9],0),b=await grab('matched-idle',0,0,[.9,.4,.9],0),
            blue=await grab('matched-idle',0,0,[.9,.4,.9],1),p=await grab('matched-climb',5,0,[.9,.4,.9],0),
            q=await grab('matched-climb',5,.5,[.9,.4,.9],0),end=await grab('matched-climb',5,1,[.9,.4,.9],0),
            next=await grab('matched-climb',6,0,[.9,.4,.9],0);
      let count=0,sun=0,light=0,flow=0,priorError=0,endError=0;
      for(let i=0;i<a.length;i+=4){
        if(a[i+3]>128){count++;sun+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);light+=blue[i+2]-b[i+2];}
        for(let j=0;j<4;j++){
          flow+=Math.abs(p[i+j]-q[i+j]);priorError+=Math.abs(p[i+j]-next[i+j]);endError+=Math.abs(end[i+j]-next[i+j]);
        }
      }
      return {count,sun:sun/count,blue:light/count,flow,endpointRatio:endError/priorError};
    });
    assert.ok(pixels.count>10000,'the lit sprite has a visible silhouette');
    assert.ok(pixels.sun>.1,`sun direction changes pixels: ${JSON.stringify(pixels)}`);
    assert.ok(pixels.blue>1,`energy adds blue to the character: ${JSON.stringify(pixels)}`);
    assert.ok(pixels.flow<1000,`matched cutouts do not warp between frames: ${JSON.stringify(pixels)}`);
    assert.ok(pixels.endpointRatio>.95,`a neutral flow map holds the authored frame: ${JSON.stringify(pixels)}`);
    // The beam light must actually alter a neighboring surface, not just set a flag.
    const spill=await page.evaluate(()=>{
      const previous={shots,balls,bricks};
      // Other APK images may taint the game canvas under strict file://;
      // resizing resets its origin before this isolated procedural-light test.
      canvas.width=canvas.width;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='#404040';ctx.fillRect(0,0,canvas.width,canvas.height);
      shots=[{x:100,tip:25,base:300,age:.3,gold:false}];balls=[{x:108,y:120,r:15}];bricks=[];
      drawEnergySurfaceLight();
      const near=Array.from(ctx.getImageData(108,120,1,1).data),far=Array.from(ctx.getImageData(300,120,1,1).data);
      ({shots,balls,bricks}=previous);return {near,far};
    });
    assert.ok(spill.near[2]>spill.far[2]+5,`blue spill reaches nearby ball: ${JSON.stringify(spill)}`);
  }
  // Start and stop go through the independently drawn 3/4 turn key; no two
  // translucent bodies or severe horizontal compression are used.
  const start=await page.evaluate(()=>{
    const x=player.x;held.right.add('test');for(let i=0;i<8;i++)step(1/120);draw();
    return {x,after:player.x,rect:{...heroPaintRect}};
  });
  close(start.after-start.x,123.2*8/120,'actual base movement');
  assert.equal(start.rect.source,'matched-turn-front','faster .14s idle-to-walk turn still passes the 3/4 key');
  assert.ok(start.rect.turnWidth>=.94);
  const right=await page.evaluate(()=>{
    for(let i=0;i<32;i++)step(1/120);draw();
    return {x:player.x,rect:{...heroPaintRect},stride:heroWalkStride};
  });
  close(right.x-start.x,123.2*40/120,'right movement');
  close(right.rect.walkDistance,mod(right.x-start.x,right.stride),'gait follows distance');
  assert.equal(right.rect.source,'walk-matched');assert.equal(right.rect.mirrored,false);
  const shot=await page.evaluate(()=>{
    shots=[];reels=[];fire();draw();const first={shot:{...shots[0]},rect:{...heroPaintRect},feet:player.feet,x:player.x};
    for(let i=0;i<12;i++)step(1/120);draw();held.right.clear();
    return {first,after:{...heroPaintRect},x:player.x};
  });
  assert.equal(shot.first.shot.age,0,'firing has no animation delay');
  // Movement-driven shooting: walking right fires the up-right diagonal
  // from the raised leading (viewer-right) palm, unmirrored one-arm pose.
  assert.equal(shot.first.shot.dir,1,'walking fire launches the diagonal in the walking direction');
  assert.ok(shot.first.shot.x>shot.first.x,'one-arm launch leads the body on the walking side');
  close(shot.first.shot.tip,shot.first.shot.originY,'diagonal beam begins at the visible palm');
  assert.equal(shot.first.rect.source,'matched-shoot-diagonal');assert.ok(shot.first.rect.palm);
  assert.equal(shot.first.rect.mirrored,false);
  assert.equal(shot.after.source,'matched-shoot-diagonal','one-arm pose holds without a cross-fade');
  close(shot.x,shot.first.x+123.2*.05,'movement resumes after the 50 ms shot-recovery lock');
  const pause=await page.evaluate(()=>{
    const before={age:heroShotAge,distance:heroWalkDistance};setMode('paused');
    for(let i=0;i<60;i++)step(1/120);draw();return {before,after:{age:heroShotAge,distance:heroWalkDistance}};
  });
  assert.deepEqual(pause.after,pause.before,'pause freezes animation');
  const left=await page.evaluate(()=>{
    resumeGame();for(let i=0;i<120;i++)step(1/120);shots=[];reels=[];heroShotAge=Infinity;
    held.left.add('test');for(let i=0;i<36;i++)step(1/120);draw();const walking={...heroPaintRect};
    held.left.clear();draw();return {walking,stopped:{...heroPaintRect}};
  });
  assert.equal(left.walking.source,'walk-matched');assert.equal(left.walking.mirrored,true);
  assert.equal(left.stopped.source,'matched-idle','release faces idle without waiting for another step');
  const parallax=await page.evaluate(()=>{
    // tweak4: parallax writes the harbor transform directly (no CSS variable).
    const view=document.querySelector('.harbor-view');
    player.x=15;draw();const left=view.style.transform;
    player.x=W-15;draw();return [left,view.style.transform];
  });
  if(low)assert.deepEqual(parallax,['','']);else assert.notEqual(...parallax,'parallax responds to movement');
  const up=await page.evaluate(()=>{
    stage=2;loadStage();setMode('playing');ballStartHold=100;invul=120;balls=[newBall(30,60,3,0,1)];
    const d=stairDecks[0];player.x=edgeOf(d,d.railSides[0]);useStairs();const initial=player.feet;
    held.climb.add('test');for(let i=0;i<50;i++)step(1/120);held.climb.clear();draw();
    return {initial,feet:player.feet,rect:{...heroPaintRect},climb:!!player.climb,ground};
  });
  assert.equal(up.climb,true);close(up.initial-up.feet,98*50/120,'unchanged climbing speed');
  assert.equal(up.rect.source,'matched-climb');close(up.rect.climbDistance,up.ground-up.feet,'climb phase follows real height');
  const hold=await page.evaluate(()=>{
    const before={feet:player.feet,distance:heroClimbDistance,frame:heroPaintRect.frame};
    for(let i=0;i<12;i++)step(1/120);draw();return {before,after:{feet:player.feet,distance:heroClimbDistance,frame:heroPaintRect.frame}};
  });
  assert.deepEqual(hold.after,hold.before,'ladder hold freezes motion');
  const down=await page.evaluate(()=>{
    held.descend.add('test');for(let i=0;i<13;i++)step(1/120);draw();const mid={...heroPaintRect};
    for(let i=0;i<17;i++)step(1/120);held.descend.clear();draw();
    const before={feet:player.feet,rect:{...heroPaintRect}};shots=[];reels=[];fire();draw();
    return {mid,before,shotCount:shots.length,after:{...heroPaintRect}};
  });
  assert.equal(down.mid.source,'matched-ladder-mid','separate intermediate for ladder direction change');
  assert.equal(down.before.rect.source,'matched-descend');assert.ok(down.before.feet>hold.before.feet);
  assert.equal(down.shotCount,1,'ladder fire remains immediate');assert.equal(down.after.source,'matched-descend');
  const fall=await page.evaluate(()=>{
    shots=[];reels=[];heroShotAge=Infinity;player.climb=null;player.deck=null;player.feet=ground-30;
    player.falling=true;player.dy=0;player.dropStart=player.feet;bricks=[];
    const start=player.feet;for(let i=0;i<10;i++)step(1/120);draw();const mid={feet:player.feet,rect:{...heroPaintRect}};
    for(let i=0;i<200&&player.falling;i++)step(1/120);draw();return {start,mid,end:{feet:player.feet,rect:{...heroPaintRect}},ground};
  });
  assert.ok(fall.mid.feet>fall.start&&fall.mid.rect.falling);close(fall.end.feet,fall.ground,'fall lands on original floor');
  assert.ok(fall.end.rect.landingAge<.32,'visual landing reaction');
  const hit=await page.evaluate(()=>{
    player.x=W/2;balls=[newBall(player.x,ground-30,0,0,0),newBall(30,60,3,0,1)];
    shield=false;greenLeft=invul=0;ballStartHold=100;const before=lives;step(1/120);draw();
    return {before,after:lives,rect:{...heroPaintRect}};
  });
  assert.equal(hit.after,hit.before-1);assert.equal(hit.rect.hit,true);
  await page.evaluate(()=>{setMode('playing');clearStage();draw();});
  assert.equal(await page.evaluate(()=>heroPaintRect.clearing),true);
  assert.equal(await page.evaluate(()=>stageFault),false);
  assert.deepEqual(errors,[]);
  console.log(`PASS ${scenario}: animation keys, ${low||noWebGL?'2D fallback':'normal-map and blue spill'}, movement, immediate shot, pause, ladder, fall and hit`);
  await context.close();
 }
}finally{await browser.close();}
