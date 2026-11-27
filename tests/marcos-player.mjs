// Selected-GLB presentation plus retained gameplay. Pass an HTTP source URL,
// extracted APK assets/index.html, or the generated standalone HTML.
// WALK_MODES can select a comma-separated subset for slower machines.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const input = process.argv[2] || 'http://127.0.0.1:8000/index.html';
const entry = /^(https?:|file:)/.test(input) ? input : pathToFileURL(resolve(input)).href;
const configs = [
  {name:'normal', live:true},
  {name:'webgl1', live:true, webgl1:true},
  {name:'low', low:true},
  {name:'no-webgl', noWebGL:true},
  {name:'software', software:true},
  {name:'recovery', low:true, hash:'#recovery'},
  {name:'reduced-motion', live:true, reduced:true},
  {name:'fflate', live:true, noStream:true},
  {name:'bad-stream', live:true, badStream:true},
  {name:'cancel-load', live:true, cancelOnce:true},
  {name:'slow-gpu', live:true, slow:true},
  {name:'bad-model', broken:true},
];
const names = process.env.WALK_MODES ? process.env.WALK_MODES.split(',') : configs.map(c => c.name);
assert.ok(names.length && names.every(name => configs.some(c => c.name === name)), 'Unknown WALK_MODES value');
const defaultArgs = ['--no-sandbox', '--no-zygote', '--in-process-gpu', '--use-gl=angle',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'];
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN,
  args:JSON.parse(process.env.CHROME_ARGS || JSON.stringify(defaultArgs))});
try {
  for (const config of configs.filter(c => names.includes(c.name))) {
    const context = await browser.newContext({viewport:{width:844,height:390},
      reducedMotion:config.reduced ? 'reduce' : 'no-preference'});
    if (entry.startsWith('file:')) await context.setOffline(true);
    await context.addInitScript(({low,noWebGL,noStream,badStream,software,webgl1}) => {
      localStorage.setItem('pop-panic-low', low ? 'on' : 'off');
      window.requestAnimationFrame = () => 0;
      // Live-render tests explicitly opt into software WebGL in headless CI.
      // The separate software case tests the normal production decision.
      window.POP_ATTACK_FORCE_WEBGL = !software;
      if (noStream) Object.defineProperty(window, 'DecompressionStream', {value:undefined, configurable:true});
      if (badStream) Object.defineProperty(window, 'DecompressionStream', {value:class {constructor(){throw Error('gzip unsupported');}}, configurable:true});
      if (noWebGL || software || webgl1) {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
          if ((noWebGL && /webgl/i.test(kind)) || (webgl1 && kind === 'webgl2')) return null;
          const gl = get.call(this,kind,...args);
          if (software && gl && /webgl/i.test(kind) && !gl.walkSoftwareMock) {
            const extension = gl.getExtension.bind(gl), parameter = gl.getParameter.bind(gl);
            gl.getExtension = name => name === 'WEBGL_debug_renderer_info' ? {UNMASKED_RENDERER_WEBGL:0x9246} : extension(name);
            gl.getParameter = name => name === 0x9246 ? 'SwiftShader (test)' : parameter(name);
            gl.walkSoftwareMock = true;
          }
          return gl;
        };
      }
      window.walkTest = {calls:[], sequence:[], capture:false, mirrored:0};
      const original = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function(source,...args) {
        if (this.canvas.id === 'game') {
          const isLive = window.WalkingModel && source === WalkingModel.image();
          const isAtlas = source && /^walking-(idle|left|right)$/.test(source.id || '');
          if (isLive || isAtlas) {
            const m = this.getTransform();
            if (m.a*m.d-m.b*m.c < 0) walkTest.mirrored++;
            walkTest.calls.push({source:isLive?'live':source.id, args:[...args], alpha:this.globalAlpha});
          }
          if (walkTest.capture) {
            const id = isLive || isAtlas ? 'hero' : source && source.id;
            if (['hero','aura-icon','green-icon','gold-icon'].includes(id))
              walkTest.sequence.push({id, alpha:this.globalAlpha});
          }
        }
        return original.call(this,source,...args);
      };
    },config);
    const page = await context.newPage(), errors = [], requests = [];
    page.on('pageerror',error => errors.push(error.message));
    page.on('request',request => requests.push(request.url()));
    await page.goto(entry + (config.hash || ''), {waitUntil:'load',timeout:180000});
    await page.waitForFunction(() => document.getElementById('walking-idle').naturalWidth > 0,
      null,{polling:100,timeout:60000});
    const initial = await page.evaluate(() => ({state:WalkingModel.info().state,
      model:typeof drawPlayer, companionDisabled:!DOG_ENABLED,
      vera:getComputedStyle(document.querySelector('.menu-mascot'),'::after').backgroundImage !== 'none',
      dogs:['i','b'].every(s=>getComputedStyle(document.querySelector('.menu-dogs '+s)).backgroundImage !== 'none')}));
    assert.deepEqual(initial,{state:'idle',model:'function',companionDisabled:true,vera:true,dogs:true},
      `${config.name}: untouched title should not initialize the 3D model`);
    await page.evaluate(({broken,cancelOnce}) => {
      if (broken) window.POP_ATTACK_WALK_MODEL={decodedBytes:100,gzipBase64:'!invalid!'};
      const apply=WalkingSkin.apply;
      WalkingSkin.apply=mesh=>{window.capturedWalkingMesh=mesh;apply(mesh);};
      beginStage();advanceCountdown(3);balls=[];gulls=[];pickups=[];snacks=[];bricks=[];pops=[];labels=[];shots=[];reels=[];
      pup=null;shield=false;greenLeft=breakLeft=invul=heartTime=clearAura=0;lifeGrace=false;draw();
      if(cancelOnce){lowGraphics=true;draw();}
    },{broken:!!config.broken,cancelOnce:!!config.cancelOnce});
    if (config.cancelOnce) {
      await page.waitForFunction(()=>WalkingModel.info().state==='idle',null,{polling:100,timeout:30000});
      assert.equal(await page.evaluate(()=>heroPaintRect.source),'idle','switching to Low during loading uses the idle fallback');
      await page.evaluate(()=>{lowGraphics=false;draw();});
    }
    if (config.live || config.broken || config.noWebGL || config.software) {
      await page.waitForFunction(() => ['ready','failed','fallback'].includes(WalkingModel.info().state),
        null,{polling:150,timeout:180000});
    }
    const info=await page.evaluate(() => {draw();return {rect:heroPaintRect,model:WalkingModel.info(),lowGraphics};});
    if (config.live) {
      assert.equal(info.model.state,'ready',`${config.name}: ${info.model.reason}`);
      assert.equal(info.rect.source,'live');
      assert.equal(info.model.details.vertices,308048);
      assert.equal(info.model.details.joints,41);
      assert.equal(info.model.details.texture,2048);
      assert.ok(Math.abs(info.model.details.duration-1.0416666666666667)<1e-5);
      if (config.webgl1) {
        const version=await page.evaluate(()=>{const gl=WalkingModel.image().getContext('webgl');return gl.getParameter(gl.VERSION);});
        assert.match(version,/WebGL 1\.0/, 'the live model should work in WebGL 1');
      }
      const weights=await page.evaluate(() => {
        const a=window.capturedWalkingMesh.geometry.attributes;
        let max=0,first=0,total=0;
        for(let i=0;i<a.skinWeight.count;i+=67){
          const w0=a.skinWeight.getX(i)+a.skinWeight.getY(i)+a.skinWeight.getZ(i)+a.skinWeight.getW(i);
          const w1=a.weights_1.getX(i)+a.weights_1.getY(i)+a.weights_1.getZ(i)+a.weights_1.getW(i);
          if(w1>max){max=w1;first=w0;total=w0+w1;}
        }
        return {max,first,total};
      });
      assert.ok(weights.max>.1 && weights.first<.9 && Math.abs(weights.total-1)<1e-5,
        `${config.name}: preserve and use the authored second weights ${JSON.stringify(weights)}`);
    } else {
      assert.equal(info.rect.source,'idle');
      assert.equal(info.model.state,config.low?'idle':config.software?'fallback':'failed');
      if (config.low) assert.equal(info.lowGraphics,true);
    }
    assert.equal(info.rect.size,76);

    // Verify both feet land at the same gameplay baseline in the actual paint
    // rectangle. The same positioning is used on the floor and upper decks.
    const soles=await page.evaluate(() => {
      const image=heroPaintRect.source==='live'?WalkingModel.image():document.getElementById('walking-idle');
      const c=document.createElement('canvas');c.width=c.height=320;const g=c.getContext('2d',{willReadFrequently:true});
      g.drawImage(image,0,0);const d=g.getImageData(0,0,320,320).data,bottom=[-1,-1];
      for(let y=230;y<320;y++)for(let x=0;x<320;x++)if(d[4*(y*320+x)+3]>96)bottom[x<160?0:1]=y;
      const contacts=[ground,ground-80].map(feet=>{player.feet=feet;draw();return bottom.map(y=>heroPaintRect.top+(y+1)*heroPaintRect.size/320-feet);});
      player.feet=ground;draw();return {bottom,contacts};
    });
    assert.ok(soles.bottom.every(y=>y>=305&&y<320),`${config.name}: complete idle shoes ${JSON.stringify(soles)}`);
    for (const contact of soles.contacts) for (const offset of contact)
      assert.ok(Math.abs(offset)<.5,`${config.name}: idle sole should meet floor/deck (${offset})`);

    async function paintMoving(direction, advance) {
      await page.evaluate(({direction,advance})=>{player.moving=true;player.face=direction;tick+=advance;draw();}, {direction,advance});
      const id=direction<0?'walking-left':'walking-right';
      if (!config.live) {
        await page.waitForFunction(id=>document.getElementById(id).naturalWidth>0,id,{polling:100,timeout:60000});
        await page.evaluate(()=>draw());
      }
      return page.evaluate(()=>{
        const r={...heroPaintRect};
        const image=r.source==='live'?WalkingModel.image():document.getElementById('walking-'+r.source);
        const c=document.createElement('canvas');c.width=c.height=320;const g=c.getContext('2d');
        const sx=r.source==='left'||r.source==='right'?r.frame%6*320:0;
        const sy=r.source==='left'||r.source==='right'?Math.floor(r.frame/6)*320:0;
        g.drawImage(image,sx,sy,320,320,0,0,320,320);
        return {rect:r,pixels:c.toDataURL('image/png'),model:WalkingModel.info()};
      });
    }
    const right0=await paintMoving(1,.02),right1=await paintMoving(1,.18);
    assert.equal(right1.rect.direction,1);
    assert.ok(right1.rect.frame!==right0.rect.frame && right1.pixels!==right0.pixels,
      `${config.name}: right walk must animate`);
    assert.equal(right1.rect.source,config.live?'live':'right');
    if (config.live) assert.ok(right1.model.yaw>1.39);
    const left=await paintMoving(-1,.14);
    assert.equal(left.rect.direction,-1);
    assert.equal(left.rect.source,config.live?'live':'left');
    assert.notEqual(left.pixels,right1.pixels,`${config.name}: left is a real opposite 3D view`);
    if (config.live) assert.ok(left.model.yaw< -1.39);
    const stopped=await page.evaluate(()=>{player.moving=false;tick+=.1;draw();return {...heroPaintRect};});
    assert.equal(stopped.moving,false);assert.equal(stopped.frame,0);
    assert.equal(stopped.source,config.live?'live':'idle');
    assert.equal(await page.evaluate(()=>walkTest.mirrored),0,`${config.name}: no horizontal mirroring`);

    // Layer the character between the existing back and front aura artwork.
    const aura=await page.evaluate(()=>{
      const out=[];
      for(const [s,g] of [[true,0],[false,10],[true,10]]){
        shield=s;greenLeft=g;walkTest.sequence=[];walkTest.capture=true;draw();walkTest.capture=false;
        out.push([...walkTest.sequence]);
      }
      shield=false;greenLeft=0;draw();return out;
    });
    for(const [i,icon] of ['aura-icon','green-icon','gold-icon'].entries()){
      const seq=aura[i], at=seq.findIndex(e=>e.id==='hero');
      assert.ok(at>=0 && seq.slice(0,at).some(e=>e.id===icon&&e.alpha>0) &&
        seq.slice(at+1).some(e=>e.id===icon&&e.alpha>0),`${config.name}: ${icon} surrounds player`);
    }

    // The game must still respond to real keyboard events with the original
    // speed, projectile anchor and collision/shield rules.
    await page.evaluate(()=>{loadStage();setMode('playing');bricks=[];balls=[newBall(30,80,0,0,0)];
      player.x=W/2;ballStartHold=10;window.startX=player.x;});
    await page.keyboard.down('ArrowRight');
    await page.evaluate(()=>{for(let i=0;i<24;i++)step(1/120);});
    await page.keyboard.up('ArrowRight');
    assert.ok(Math.abs(await page.evaluate(()=>player.x-window.startX)-24.64)<1e-6,`${config.name}: movement speed`);
    await page.keyboard.press('Space');
    const shot=await page.evaluate(()=>({n:shots.length,x:shots[0]?.x,playerX:player.x,tip:shots[0]?.tip}));
    assert.equal(shot.n,1);assert.equal(shot.x,shot.playerX);
    await page.evaluate(()=>step(.05));
    assert.ok(Math.abs(await page.evaluate(()=>shots[0].tip)-(shot.tip-321.4*.05))<1e-6);
    const collision=await page.evaluate(()=>{
      loadStage();setMode('playing');bricks=[];shield=false;invul=greenLeft=0;lives=3;
      const near=newBall(player.x,player.feet-20,1,0,1),far=newBall(20,20,1,0,1);
      const contact=[touchesHero(near),touchesHero(far)];balls=[near];step(.001);
      const unshielded={lives,ballCount:balls.length,grace:lifeGrace};
      loadStage();setMode('playing');bricks=[];shield=true;speedBoots=true;lives=3;
      balls=[newBall(player.x,player.feet-20,1,0,1)];step(.001);
      return {contact,unshielded,protected:{lives,shield,breakLeft,speedBoots},stageFault,
        hitbox:[heroHeight,heroHitHalfWidth,heroHitHeadInset,heroHitFootInset]};
    });
    assert.deepEqual(collision.hitbox,[57.2,11.88,5.5,2.2]);
    assert.deepEqual(collision.contact,[true,false]);
    assert.deepEqual(collision.unshielded,{lives:2,ballCount:2,grace:true});
    assert.equal(collision.protected.lives,3);assert.equal(collision.protected.shield,false);
    assert.ok(collision.protected.breakLeft>0 && collision.protected.speedBoots);
    assert.equal(collision.stageFault,false);

    if (config.name==='normal' || config.name==='webgl1') {
      // Prove the second skin set affects GPU pixels, not merely that it loaded.
      const secondSetAffectsPixels=await page.evaluate(()=>{
        const attr=capturedWalkingMesh.geometry.attributes.weights_1, copy=attr.array.slice();
        WalkingModel.renderFrame(true,1,12);const before=WalkingModel.image().toDataURL();
        attr.array.fill(0);attr.needsUpdate=true;
        WalkingModel.renderFrame(true,1,13);WalkingModel.renderFrame(true,1,12);
        const without=WalkingModel.image().toDataURL();
        attr.array.set(copy);attr.needsUpdate=true;WalkingModel.renderFrame(true,1,13);WalkingModel.renderFrame(false,1,0);
        return before!==without;
      });
      assert.equal(secondSetAffectsPixels,true,'GPU skinning must actually consume WEIGHTS_1');
      const switched=await page.evaluate(()=>{
        lowGraphics=true;player.moving=false;draw();const low=heroPaintRect.source;
        lowGraphics=false;draw();return [low,heroPaintRect.source,WalkingModel.info().state];
      });
      assert.deepEqual(switched,['idle','live','ready'],'graphics toggle should not change gameplay or reload');
      const lose=await page.evaluate(()=>{
        const c=WalkingModel.image(),gl=c.getContext('webgl2')||c.getContext('webgl');
        const ext=gl&&gl.getExtension('WEBGL_lose_context');if(ext){ext.loseContext();return true;}return false;
      });
      if (lose) {
        await page.waitForFunction(()=>WalkingModel.info().state==='failed',null,{polling:100,timeout:30000});
        assert.equal(await page.evaluate(()=>{draw();return heroPaintRect.source;}),'idle','context loss falls back');
        console.log('PASS WebGL context-loss fallback.');
      }
    }
    if (config.slow) {
      const degraded=await page.evaluate(()=>{
        const old=performance.now.bind(performance);let clock=old();
        Object.defineProperty(performance,'now',{value:()=>clock,configurable:true});
        try {
          loadStage();setMode('playing');balls=[];bricks=[];player.moving=true;player.face=1;
          for(let i=0;i<11;i++){clock+=60;tick+=.04;draw();}
          return {info:WalkingModel.info(),sprite:heroPaintRect.source};
        } finally {delete performance.now;}
      });
      assert.equal(degraded.info.state,'fallback','sustained slow live rendering switches to sprites');
      assert.match(degraded.info.reason,/slow rendering/);
      assert.notEqual(degraded.sprite,'live');
      await page.waitForFunction(()=>document.getElementById('walking-right').naturalWidth>0,null,{polling:100,timeout:30000});
      assert.equal(await page.evaluate(()=>{draw();return heroPaintRect.source;}),'right');
    }
    if (config.low || config.software || config.noWebGL) {
      assert.equal(await page.evaluate(()=>typeof window.POP_ATTACK_WALK_MODEL),'undefined', 'Low/software/no-WebGL should not initialize model data');
      assert.equal(requests.some(url=>url.includes('walking-model.glb.gz')),false,'Low/software/no-WebGL should not fetch the model');
      assert.equal(requests.some(url=>url.includes('walking-model-data.js')),false,'Low/software/no-WebGL should not load the model descriptor');
    }
    if (entry.startsWith('file:'))
      assert.ok(requests.every(url=>/^(file:|data:|blob:)/.test(url)),`${config.name}: unexpected network request`);
    assert.deepEqual(errors,[],`${config.name}: uncaught page errors`);
    console.log(`PASS ${config.name}: selected model, walk/idle, floor contact, aura, movement, fire and collisions.`);
    await context.close();
  }
} finally {await browser.close();}
