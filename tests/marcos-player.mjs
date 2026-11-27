// Static selected-GLB presentation and retained gameplay. Pass an HTTP source
// URL, extracted APK assets/index.html, or the generated standalone HTML.
// MARCOS_MODES may select a comma-separated subset of the checks.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const input=process.argv[2] || 'http://127.0.0.1:8000/web/';
const entry=/^(https?:|file:)/.test(input) ? input : pathToFileURL(resolve(input)).href;
const configs=[
 {name:'normal',live:true},{name:'webgl1',live:true,webgl1:true},
 {name:'low',low:true},{name:'no-webgl',noWebGL:true},{name:'software',software:true},
 {name:'recovery',low:true,hash:'#recovery'}, {name:'reduced-motion',live:true,reduced:true},
 {name:'fflate',live:true,noStream:true},{name:'bad-stream',live:true,badStream:true},
 {name:'cancel-load',live:true,cancelOnce:true},{name:'bad-model',broken:true}
];
const names=process.env.MARCOS_MODES ? process.env.MARCOS_MODES.split(',') : configs.map(c=>c.name);
assert.ok(names.length && names.every(n=>configs.some(c=>c.name===n)),'Unknown MARCOS_MODES value');
const defaultArgs=['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle',
 '--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'];
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,
 args:JSON.parse(process.env.CHROME_ARGS||JSON.stringify(defaultArgs))});
try {
 for(const config of configs.filter(c=>names.includes(c.name))) {
  const context=await browser.newContext({viewport:{width:844,height:390},reducedMotion:config.reduced?'reduce':'no-preference'});
  if(entry.startsWith('file:')) await context.setOffline(true);
  await context.addInitScript(({low,noWebGL,noStream,badStream,software,webgl1})=>{
   localStorage.setItem('pop-panic-low',low?'on':'off');window.requestAnimationFrame=()=>0;
   window.POP_ATTACK_FORCE_WEBGL=!software;
   if(noStream)Object.defineProperty(window,'DecompressionStream',{value:undefined,configurable:true});
   if(badStream)Object.defineProperty(window,'DecompressionStream',{value:class{constructor(){throw Error('gzip unsupported');}},configurable:true});
   if(noWebGL||software||webgl1){
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
     if((noWebGL&&/webgl/i.test(kind))||(webgl1&&kind==='webgl2'))return null;
     const gl=get.call(this,kind,...args);
     if(software&&gl&&/webgl/i.test(kind)&&!gl.marcosSoftwareMock){
      const extension=gl.getExtension.bind(gl),parameter=gl.getParameter.bind(gl);
      gl.getExtension=name=>name==='WEBGL_debug_renderer_info'?{UNMASKED_RENDERER_WEBGL:0x9246}:extension(name);
      gl.getParameter=name=>name===0x9246?'SwiftShader (test)':parameter(name);gl.marcosSoftwareMock=true;
     }return gl;
    };
   }
   window.modelTest={sequence:[],capture:false,mirrored:0};
   const original=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
    if(this.canvas.id==='game'){
     const live=window.MarcosModel&&source===MarcosModel.image();
     const baked=source&&/^marcos-(idle|left|right)$/.test(source.id||'');
     if(live||baked){const m=this.getTransform();if(m.a*m.d-m.b*m.c<0)modelTest.mirrored++;}
     if(modelTest.capture){const id=live||baked?'hero':source&&source.id;
      if(['hero','aura-icon','green-icon','gold-icon'].includes(id))modelTest.sequence.push({id,alpha:this.globalAlpha});}
    }
    return original.call(this,source,...args);
   };
  },config);
  const page=await context.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  await page.goto(entry+(config.hash||''),{waitUntil:'load',timeout:180000});
  await page.waitForFunction(()=>document.getElementById('marcos-idle').naturalWidth>0,null,{polling:100,timeout:60000});
  const title=await page.evaluate(()=>({state:MarcosModel.info().state,model:typeof drawPlayer,
   companionDisabled:!DOG_ENABLED,hero:getComputedStyle(document.querySelector('.menu-mascot'),'::before').backgroundImage,
   vera:getComputedStyle(document.querySelector('.menu-mascot'),'::after').backgroundImage!=='none',
   dogs:['i','b'].every(s=>getComputedStyle(document.querySelector('.menu-dogs '+s)).backgroundImage!=='none')}));
  assert.equal(title.state,'idle',`${config.name}: title must not load model`);
  assert.equal(title.model,'function');assert.equal(title.companionDisabled,true);assert.equal(title.vera,true);assert.equal(title.dogs,true);
  assert.notEqual(title.hero,'none',`${config.name}: restored hero is present on title`);
  if(!entry.startsWith('file:')) assert.match(title.hero,config.reduced||config.hash?/title-marcos-still\.webp/:/title-marcos-wave\.webp/);
  await page.evaluate(({broken,cancelOnce})=>{
   if(broken)window.POP_ATTACK_MARCOS_MODEL={decodedBytes:100,gzipBase64:'!invalid!'};
   beginStage();advanceCountdown(3);balls=[];gulls=[];pickups=[];snacks=[];bricks=[];pops=[];labels=[];shots=[];reels=[];
   pup=null;shield=false;greenLeft=breakLeft=invul=heartTime=clearAura=0;lifeGrace=false;draw();
   if(cancelOnce){lowGraphics=true;draw();}
  },{broken:!!config.broken,cancelOnce:!!config.cancelOnce});
  if(config.cancelOnce){
   await page.waitForFunction(()=>MarcosModel.info().state==='idle',null,{polling:100,timeout:30000});
   assert.equal(await page.evaluate(()=>heroPaintRect.source),'idle');
   await page.evaluate(()=>{lowGraphics=false;draw();});
  }
  if(config.live||config.broken||config.noWebGL||config.software)
   await page.waitForFunction(()=>['ready','failed','fallback'].includes(MarcosModel.info().state),null,{polling:150,timeout:180000});
  const info=await page.evaluate(()=>{draw();return {rect:heroPaintRect,model:MarcosModel.info(),lowGraphics};});
  if(config.live){
   assert.equal(info.model.state,'ready',`${config.name}: ${info.model.reason}`);assert.equal(info.rect.source,'live');
   assert.deepEqual(info.model.details,{vertices:332139,textures:[2048,2048],animationClips:0});
   if(config.webgl1){const version=await page.evaluate(()=>{const gl=MarcosModel.image().getContext('webgl');return gl.getParameter(gl.VERSION);});
    assert.match(version,/WebGL 1\.0/);}
  }else{
   assert.equal(info.rect.source,'idle');assert.equal(info.model.state,config.low?'idle':config.software?'fallback':'failed');
  }
  assert.equal(info.rect.size,76);
  const soles=await page.evaluate(()=>{
   const image=heroPaintRect.source==='live'?MarcosModel.image():document.getElementById('marcos-idle');
   const c=document.createElement('canvas');c.width=c.height=320;const g=c.getContext('2d',{willReadFrequently:true});
   g.drawImage(image,0,0);const d=g.getImageData(0,0,320,320).data,bottom=[-1,-1];
   for(let y=230;y<320;y++)for(let x=0;x<320;x++)if(d[4*(y*320+x)+3]>96)bottom[x<160?0:1]=y;
   const contacts=[ground,ground-80].map(feet=>{player.feet=feet;draw();return bottom.map(y=>heroPaintRect.top+(y+1)*heroPaintRect.size/320-feet);});
   player.feet=ground;draw();return {bottom,contacts};
  });
  assert.ok(soles.bottom.every(y=>y>=285&&y<=291),`${config.name}: complete shoes ${JSON.stringify(soles)}`);
  for(const contact of soles.contacts)for(const offset of contact)assert.ok(Math.abs(offset)<1,`${config.name}: feet meet floor/deck ${offset}`);
  async function paintMoving(direction,advance){
   await page.evaluate(({direction,advance})=>{player.moving=true;player.face=direction;tick+=advance;draw();},{direction,advance});
   const id=direction<0?'marcos-left':'marcos-right';
   if(!config.live){await page.waitForFunction(id=>document.getElementById(id).naturalWidth>0,id,{polling:100,timeout:60000});await page.evaluate(()=>draw());}
   return page.evaluate(()=>{const r={...heroPaintRect};const image=r.source==='live'?MarcosModel.image():document.getElementById('marcos-'+r.source);
    const c=document.createElement('canvas');c.width=c.height=320;c.getContext('2d').drawImage(image,0,0);return {rect:r,pixels:c.toDataURL('image/png'),model:MarcosModel.info()};});
  }
  const right0=await paintMoving(1,.02),right1=await paintMoving(1,.18);
  assert.equal(right1.rect.direction,1);assert.equal(right1.rect.source,config.live?'live':'right');
  assert.equal(right1.pixels,right0.pixels,`${config.name}: selected model is static, not an invented walk`);
  if(config.live)assert.ok(right1.model.yaw>1.39);
  const left=await paintMoving(-1,.14);assert.equal(left.rect.direction,-1);assert.equal(left.rect.source,config.live?'live':'left');
  assert.notEqual(left.pixels,right1.pixels,`${config.name}: distinct genuine left/right views`);
  if(config.live)assert.ok(left.model.yaw< -1.39);
  const stopped=await page.evaluate(()=>{player.moving=false;tick+=.1;draw();return {...heroPaintRect};});
  assert.equal(stopped.moving,false);assert.equal(stopped.source,config.live?'live':'idle');
  assert.equal(await page.evaluate(()=>modelTest.mirrored),0,`${config.name}: no artificial mirroring`);
  if(config.name==='normal'){
   // The fallback really is the same 2K GLB in each camera view (allow WebP loss).
   const difference=await page.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=c.height=320;const g=c.getContext('2d',{willReadFrequently:true}),out={};
    for(const [name,moving,dir] of [['idle',false,1],['right',true,1],['left',true,-1]]){
     const img=document.getElementById('marcos-'+name);if(!img.getAttribute('src'))img.src=img.dataset.src;
     if(!img.complete||!img.naturalWidth)await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;});
     g.clearRect(0,0,320,320);g.drawImage(MarcosModel.renderFrame(moving,dir),0,0);const a=g.getImageData(0,0,320,320).data;
     g.clearRect(0,0,320,320);g.drawImage(img,0,0);const b=g.getImageData(0,0,320,320).data;
     let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);out[name]=sum/a.length;
    }MarcosModel.renderFrame(false,1);return out;
   });
   for(const [name,mean] of Object.entries(difference))assert.ok(mean<1.5,`${name} fallback differs from live view: ${mean}`);
  }
  const aura=await page.evaluate(()=>{const out=[];for(const [s,g] of [[true,0],[false,10],[true,10]]){
   shield=s;greenLeft=g;modelTest.sequence=[];modelTest.capture=true;draw();modelTest.capture=false;out.push([...modelTest.sequence]);}
   shield=false;greenLeft=0;draw();return out;});
  for(const [i,icon] of ['aura-icon','green-icon','gold-icon'].entries()){
   const seq=aura[i],at=seq.findIndex(e=>e.id==='hero');assert.ok(at>=0&&seq.slice(0,at).some(e=>e.id===icon&&e.alpha>0)&&
    seq.slice(at+1).some(e=>e.id===icon&&e.alpha>0),`${config.name}: ${icon} surrounds player`);
  }
  await page.evaluate(()=>{loadStage();setMode('playing');bricks=[];balls=[newBall(30,80,0,0,0)];player.x=W/2;ballStartHold=10;window.startX=player.x;});
  await page.keyboard.down('ArrowRight');await page.evaluate(()=>{for(let i=0;i<24;i++)step(1/120);});await page.keyboard.up('ArrowRight');
  assert.ok(Math.abs(await page.evaluate(()=>player.x-window.startX)-24.64)<1e-6,`${config.name}: movement speed`);
  await page.keyboard.press('Space');const shot=await page.evaluate(()=>({n:shots.length,x:shots[0]?.x,playerX:player.x,tip:shots[0]?.tip}));
  assert.equal(shot.n,1);assert.equal(shot.x,shot.playerX);await page.evaluate(()=>step(.05));
  assert.ok(Math.abs(await page.evaluate(()=>shots[0].tip)-(shot.tip-321.4*.05))<1e-6);
  const collision=await page.evaluate(()=>{
   loadStage();setMode('playing');bricks=[];shield=false;invul=greenLeft=0;lives=3;
   const near=newBall(player.x,player.feet-20,1,0,1),far=newBall(20,20,1,0,1);
   const contact=[touchesHero(near),touchesHero(far)];balls=[near];step(.001);
   const unshielded={lives,ballCount:balls.length,grace:lifeGrace};
   loadStage();setMode('playing');bricks=[];shield=true;speedBoots=true;lives=3;balls=[newBall(player.x,player.feet-20,1,0,1)];step(.001);
   return {contact,unshielded,protected:{lives,shield,breakLeft,speedBoots},stageFault,hitbox:[heroHeight,heroHitHalfWidth,heroHitHeadInset,heroHitFootInset]};
  });
  assert.deepEqual(collision.hitbox,[57.2,11.88,5.5,2.2]);assert.deepEqual(collision.contact,[true,false]);
  assert.deepEqual(collision.unshielded,{lives:2,ballCount:2,grace:true});assert.equal(collision.protected.lives,3);
  assert.equal(collision.protected.shield,false);assert.ok(collision.protected.breakLeft>0&&collision.protected.speedBoots);assert.equal(collision.stageFault,false);
  if(config.name==='normal'||config.name==='webgl1'){
   const switched=await page.evaluate(()=>{lowGraphics=true;player.moving=false;draw();const low=heroPaintRect.source;
    lowGraphics=false;draw();return [low,heroPaintRect.source,MarcosModel.info().state];});
   assert.deepEqual(switched,['idle','live','ready']);
   const lose=await page.evaluate(()=>{const c=MarcosModel.image(),gl=c.getContext('webgl2')||c.getContext('webgl');
    const ext=gl&&gl.getExtension('WEBGL_lose_context');if(ext){ext.loseContext();return true;}return false;});
   if(lose){await page.waitForFunction(()=>MarcosModel.info().state==='failed',null,{polling:100,timeout:30000});
    assert.equal(await page.evaluate(()=>{draw();return heroPaintRect.source;}),'idle');}
  }
  if(config.low||config.software||config.noWebGL){
   assert.equal(await page.evaluate(()=>typeof window.POP_ATTACK_MARCOS_MODEL),'undefined','Low/software/no-WebGL should not initialize model data');
   assert.equal(requests.some(url=>url.includes('marcos-static.glb.gz')),false);
   assert.equal(requests.some(url=>url.includes('marcos-model-data.js')),false);
  }
  if(entry.startsWith('file:'))assert.ok(requests.every(url=>/^(file:|data:|blob:)/.test(url)),`${config.name}: unexpected network request`);
  assert.deepEqual(errors,[],`${config.name}: uncaught page errors`);
  console.log(`PASS ${config.name}: static model, title, fallback, floor, aura, movement, fire and collisions.`);
  await context.close();
 }
} finally {await browser.close();}
