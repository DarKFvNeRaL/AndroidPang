/* Weaponless energy character. Diagonal poses share their launch landmarks
   with the beam; vertical beams launch from the player's feet line. */
'use strict';
let heroPaintRect = null;
const heroCellWidth=384, heroCellHeight=640, heroFloor=590, heroPaintHeight=70;
const heroUnit=heroPaintHeight/heroCellHeight, heroPaintWidth=heroCellWidth*heroUnit;
// Cadence follows real distance, not the drawing's claimed root motion. The
// 24 supplied poses take twice the previous distance per cycle; speed stays
// intact. Small rigid registration shifts help, but cannot fully lock the feet.
// New Marcos (2026-12-06): the walk treads in place; one cycle covers the
// distance its planted sole travels, so the feet do not slide. HERO_SCALE
// (game.js, loaded later) is applied lazily.
// tweak2 round 13 (user): the walk ANIMATION is 25% slower; walking speed is
// unchanged. One leg cycle now covers 1/.75 of the art's cadence distance
// (45.1 -> 60.2 units): 1.86 -> 1.39 cycles/s walking, 2.32 -> 1.74 with boots.
const heroWalkCadence=.75;
function heroWalkStrideNow(){return energyMeta.states['walk-matched'].cadenceDistancePerCycle*heroUnit*(typeof HERO_SCALE==='number'?HERO_SCALE:1)/heroWalkCadence;}
// One climbing loop per heroClimbStride units of ladder travel. The supplied
// climb treads in place without fixed hand grips, so there is no hand lock to
// measure. Originally 95 units at 98 u/s (~2x authored); the test build climbs
// 15% slower (83.3 u/s) with the animation 15% faster: 95*.85/1.15 units.
// tweak5 (user): the animation plays 25% faster again at the same 83.3 u/s
// ladder speed, so one loop covers 1/1.25 of that distance.
// tweak2 (user): the climb animation plays 15% faster again; the ladder speed
// (83.3 u/s) is unchanged, so one loop covers 1/1.15 of the tweak5 distance.
const heroClimbStride=95*.85/1.15/1.25/1.15;
const heroFps=energyMeta.fps||24;
// The visual shot pose keeps its authored timing (.42 s two-hand / .21 s
// one-arm). Input recovery is separate: the user chose a 50 ms movement lock
// so kiting resumes quickly without shortening either animation.
// New Marcos: both shot clips play at their authored 24 fps. The diagonal
// shot freezes the character for its whole length (user rule); the vertical
// shot keeps the 50 ms movement lock and can still be cut by movement.
// The vertical shot clip plays 25% faster than authored (30 fps, ~0.37 s).
const heroUpShotSpeed=1.25;
const heroShotDurationBoth=energyMeta.states['matched-shoot-up'].frameCount/(heroFps*heroUpShotSpeed);
// The whole diagonal clip lasts 0.30 s (14 frames, ~46.7 fps); the movement
// freeze lasts the same time.
const heroShotDurationSingle=.30;
// The in-air fall frames (0410-0415) take 0.40 s, then 0415 holds.
const heroFallPlaySeconds=.40;
const heroLandDuration=energyMeta.states['matched-land'].frameCount/heroFps;
const heroControlLockDuration=.05;
// A vertical shot holds its authored pose only until the next movement, climb
// or descent input, after the 50 ms recovery. That input cuts the pose
// (a snap, as with every pose change) instead of finishing the .42 s hold.
function heroShotDuration(){return heroShotDirection?heroShotDurationSingle:heroShotDurationBoth;}
const heroMod=(n,d)=>((n%d)+d)%d;
const heroApproach=(v,t,d)=>v<t?Math.min(t,v+d):Math.max(t,v-d);
let heroLastActor=null,heroWalkDistance=0,heroClimbDistance=0,heroClock=0,heroFallTime=0;
let heroIntensity=0,heroMoving=false,heroShotAge=Infinity,heroHitAge=Infinity,heroLandingAge=Infinity;
let heroLadderDirection='climb',heroShotDirection=0,heroPose='idle',heroTransition=null;
const energyLoadPromises=new Map(),energyLoadFailures=[];

// Every state ships in two variants sharing one logical 384x640 coordinate
// space and density: the 48-frame art and a 24-frame `-low` safety set. Low
// graphics and the software lighting worker use the low set (fewer frames to
// decode and shade); GPU-lit normal graphics uses the full set.
function energyUseLowVariant(){
 return lowGraphics||(typeof EnergyLighting!=='undefined'&&EnergyLighting.softwareActive());
}
function energyStateKey(name){
 const low=name+'-low';
 return energyUseLowVariant()&&energyMeta.states[low]?low:name;
}
function energyState(name){return energyMeta.states[energyStateKey(name)];}
// The hidden <img> elements never change; cache the triples so the per-frame
// draw path performs no DOM queries and allocates no arrays.
const energyImageCache=new Map();
function energyImagesByKey(key){
 let images=energyImageCache.get(key);
 if(!images){
   images=[document.getElementById(`energy-${key}-color`),
           document.getElementById(`energy-${key}-material`),
           document.getElementById(`energy-${key}-flow`)];
   energyImageCache.set(key,images);
 }
 return images;
}
function energyImages(name){return energyImagesByKey(energyStateKey(name));}
// If the lighting backend changes after warmup (a software worker failing
// over to WebGL), the preferred variant may still be decoding. Paint from
// whichever density variant is ready rather than vanishing for a frame.
function energyPaintSource(name){
 const key=energyStateKey(name),images=energyImagesByKey(key);
 if(energyReady(images[0]))return {key,images};
 const alt=key.endsWith('-low')?key.slice(0,-4):key+'-low';
 if(energyMeta.states[alt]){
   const altImages=energyImagesByKey(alt);
   if(energyReady(altImages[0]))return {key:alt,images:altImages};
 }
 return null;
}
function energyReady(image){return !!(image && image.complete && image.naturalWidth);}
// APK builds keep the hero textures out of index.html (a 21 MB page delayed
// the first paint): tools/web_assets.py writes one script per graphics
// variant mapping each data-src path to an origin-clean data URL, and lists
// them in window.ENERGY_TEXTURE_FILES. Other builds load the paths directly.
const energyTextureScripts=new Map();
function energyTextureFile(path){
 const files=window.ENERGY_TEXTURE_FILES;
 return files?files[/hero-energy-.*-low/.test(path)?'low':'full']||null:null;
}
function loadEnergyTextureFile(file){
 if(!energyTextureScripts.has(file))energyTextureScripts.set(file,new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=file;script.onload=resolve;script.onerror=reject;document.head.append(script);
 }));
 return energyTextureScripts.get(file);
}
function setEnergySource(image){
 const path=image.dataset.src,file=energyTextureFile(path);
 if(!file){image.src=path;return null;}
 return loadEnergyTextureFile(file).then(()=>{const uri=window.ENERGY_TEXTURES&&window.ENERGY_TEXTURES[path];if(!uri)throw new Error('missing texture '+path);if(!image.getAttribute('src'))image.src=uri;});
}
function decodeEnergyImage(image){
 return typeof image.decode==='function'?image.decode():new Promise((resolve,reject)=>{
   if(energyReady(image))resolve();else{image.onload=resolve;image.onerror=reject;}
 });
}
function loadEnergyImage(image){
 if(!image)return Promise.resolve(false);
 if(energyLoadPromises.has(image))return energyLoadPromises.get(image);
 const pending=image.getAttribute('src')?null:setEnergySource(image);
 const job=(pending?pending.then(()=>decodeEnergyImage(image)):decodeEnergyImage(image))
   .then(()=>true).catch(()=>{energyLoadFailures.push(image.id);return false;});
 energyLoadPromises.set(image,job);return job;
}
// Read the needed texture script while the player looks at the title, so
// starting a game does not wait for it. Decoding still starts with the game.
if(window.ENERGY_TEXTURE_FILES)window.addEventListener('load',()=>setTimeout(()=>{
 const file=window.ENERGY_TEXTURE_FILES[lowGraphics?'low':'full'];
 const go=()=>{if(file)loadEnergyTextureFile(file).catch(()=>{});};
 if(window.requestIdleCallback)requestIdleCallback(go,{timeout:2000});else go();
},800),{once:true});
function requestEnergy(name,materials=true){
 const images=energyImages(name);return Promise.all((materials?images:images.slice(0,1)).map(loadEnergyImage));
}
// Leave the untouched title light; start decoding at most two state groups
// concurrently when a game begins, during the briefing/countdown. Low graphics
// initially needs only color; switching back requests maps lazily. Missing or
// unsupported WebGL still has the original 2D pixels as a fallback.
let energyWarmup=null;
function warmEnergyAssets(){
 if(energyWarmup)return energyWarmup;
 let bootLow=false;try{bootLow=location.hash==='#recovery'||localStorage.getItem('pop-panic-low')==='on';}catch{}
 // Decide the lighting backend before any variant-dependent decode starts,
 // so a software rasterizer warms the low set instead of the full one.
 if(!bootLow)try{EnergyLighting.probe();}catch{}
 const queue=['matched-idle','walk-matched','matched-shoot-up','matched-shoot-diagonal','matched-climb','matched-fall','matched-land'],warmJobs=[];
 async function worker(){while(queue.length){
   const name=queue.shift(),loaded=await requestEnergy(name,!bootLow);
   if(!bootLow&&loaded.every(Boolean)&&['matched-idle','walk-matched','matched-shoot-up','matched-shoot-diagonal'].includes(name))
     warmJobs.push(EnergyLighting.prefetch(energyStateKey(name),energyImages(name)).catch(()=>false));
   // tweak4: make this state's Basis textures resident during the briefing.
   if(!bootLow&&typeof EnergyBasis!=='undefined'&&EnergyLighting.gpuActive())
     warmJobs.push(EnergyBasis.prepare(energyStateKey(name)).catch(()=>false));
 }}
 // Prefetch is asynchronous and never blocks gameplay. Tests can await the
 // same promise to measure steady state separately from first-use decoding.
 energyWarmup=Promise.all([worker(),worker()]).then(()=>Promise.all(warmJobs));return energyWarmup;
}

function resetHeroMotionIfNeeded(){
 if(heroLastActor===player)return;
 heroLastActor=player;heroWalkDistance=heroClimbDistance=heroClock=heroFallTime=heroIntensity=0;
 heroShotAge=heroHitAge=heroLandingAge=Infinity;heroMoving=false;
 heroLadderDirection='climb';heroShotDirection=0;heroPose='idle';heroTransition=null;
}
// Pose playback and movement recovery are deliberately independent. Resetting
// for a replacement player prevents a prior-stage shot from locking the new
// character or carrying its visual age into the next stage.
function heroControlLockRemaining(){
 resetHeroMotionIfNeeded();
 return Math.max(0,(heroShotDirection?heroShotDurationSingle:heroControlLockDuration)-heroShotAge);
}
function shotPose(direction){
 // Movement-driven shooting: +-1 is the one-arm diagonal raise pointing
 // along the 45-degree beam (horizontal flat poses are not shipped).
 return direction<0?'shoot-left':direction>0?'shoot-right':'shoot-up';
}
// Apply the same local sprite transforms as drawPlayer, in reverse order, so
// a diagonal muzzle starts at the painted palm even while falling or reacting
// to a hit. This is also used for the diagnostic hand/glow landmarks.
function heroWorldPoint(x,y,{mirror=false,width=1,name,climbing=false,clearing=false}={}){
 x*=HERO_SCALE;y*=HERO_SCALE; // V5.4.1
 x*=mirror?-width:width;
 if(clearing&&cheerTime<1.5)y-=1.8*Math.abs(Math.sin(cheerTime*7));
 const rotate=a=>{const c=Math.cos(a),s=Math.sin(a),nx=c*x-s*y;y=s*x+c*y;x=nx;};
 if(!clearing&&heroHitAge<.42){const strength=Math.exp(-heroHitAge*6),side=player.heroHitSide||1;
   rotate(side*.16*strength);x+=side*2.2*strength;}
 return {x:player.x+x,y:player.feet+y};
}
function heroCutUpShot(){
 resetHeroMotionIfNeeded();
 if(heroShotDirection||player.climb||heroShotAge<heroControlLockDuration||heroShotAge>=heroShotDuration())return;
 heroShotAge=heroShotDuration();
}
function heroShotOrigin(direction){
 // Every vertical ray begins at the local floor line: ground, deck, or rung.
 // Diagonals keep their fixed leading-palm origin and do not move the body.
 if(!direction)return {x:player.x,y:player.feet};
 const name='matched-shoot-diagonal',data=energyState(name).frameData,palm=data[data.length-1].palm;
 return heroWorldPoint((palm[0]-192)*heroUnit,(palm[1]-heroFloor)*heroUnit,
   {mirror:direction<0,name});
}
function desiredHeroPose(){
 // The hatch climb-out has no character animation: the climbing loop keeps
 // playing while the engine moves him onto the deck (the lid still opens).
 if(player.climb)return heroLadderDirection;
 const playing=mode==='playing'||mode==='paused'&&pausedFrom==='playing';
 if(playing && heroShotAge<heroShotDuration())return shotPose(heroShotDirection);
 // Off a deck or a ladder the character flails: arms wheeling backwards,
 // legs treading. The dedicated cycle replaces the old frozen stance.
 if(playing && player.falling)return 'fall';
 const horizontal=Number(held.right.size>0)-Number(held.left.size>0)+analog.dirX;
 // Landing plays once after touchdown; moving (or shooting) cuts it short.
 if(heroLandingAge<heroLandDuration){
   if(horizontal||heroMoving)heroLandingAge=Infinity;
   else if(playing)return 'land';
 }
 if(horizontal&&heroIntensity>.05)return player.face<0?'walk-left':'walk-right';
 return 'idle';
}
function poseName(pose){
 if(pose.startsWith('walk-'))return 'walk-matched';
 if(pose==='shoot-left'||pose==='shoot-right')return 'matched-shoot-diagonal';
 if(pose==='shoot-up')return 'matched-shoot-up';
 // Climbing down plays the same loop backwards: its frame follows ladder
 // height, which decreases on the way down.
 if(pose==='climb'||pose==='descend')return 'matched-climb';
 if(['idle','fall','land'].includes(pose))return 'matched-'+pose;
 return pose;
}
function poseMirrored(pose){return pose.endsWith('-left')&&/^(walk|front|back|shoot|attack-mid|raise-diagonal|hatch)-/.test(pose);}
function requestHeroPose(next){
 // New Marcos: no turning or in-between poses. The drawing snaps straight to
 // the requested pose on the next paint.
 heroPose=next;heroTransition=null;
}
function advanceHeroEffects(dt){
 resetHeroMotionIfNeeded();heroClock+=dt;heroShotAge+=dt;heroHitAge+=dt;heroLandingAge+=dt;
 if(heroTransition){heroTransition.elapsed+=dt;if(heroTransition.elapsed>=heroTransition.duration){heroPose=heroTransition.to;heroTransition=null;}}
}
function heroReactShot(direction=0){
 resetHeroMotionIfNeeded();heroShotAge=0;heroShotDirection=direction;
 // The beam has already launched; the shot clip starts on the same paint.
 // Shooting also cuts a landing short.
 heroLandingAge=Infinity;
 if(!player.climb){heroPose=shotPose(direction);heroTransition=null;}
}
function heroReactHit(){resetHeroMotionIfNeeded();heroHitAge=0;}
function advanceHeroMotion(dt,oldX,oldFeet,wasClimbing,wasFalling){
 advanceHeroEffects(dt);
 const climbing=!!player.climb,falling=!!player.falling;
 const onFoot=!climbing&&!wasClimbing&&!falling&&!wasFalling;
 const distance=Math.abs(player.x-oldX);heroMoving=onFoot&&distance>1e-7;
 if(heroMoving)heroWalkDistance=heroMod(heroWalkDistance+distance,heroWalkStrideNow());
 heroIntensity=heroMoving?heroApproach(heroIntensity,1,dt/.18):0;
 if(climbing||wasClimbing){
   heroClimbDistance=ground-player.feet;
   if(player.feet>oldFeet+1e-6)heroLadderDirection='descend';
   else if(player.feet<oldFeet-1e-6)heroLadderDirection='climb';
 }
 if(falling)heroFallTime+=dt;
 else{if(wasFalling&&!climbing&&player.feet>=oldFeet)heroLandingAge=0;heroFallTime=0;}
 requestHeroPose(desiredHeroPose());
}
function heroVisual(){return {pose:heroPose,width:1,transition:1};}
function heroSample(name,state){
 // Frame counts differ per variant (the `-low` set keeps every other frame of
 // the longer clips), so loops are phases of the active frame count and the
 // one-shot clips use the variant's own frame rate.
 const st=state||energyState(name),n=st.frameCount,fps=st.fps||heroFps;let f=0;
 const once=(age,rate=fps)=>Math.min(n-1,Math.max(0,age)*rate);
 if(name==='matched-idle')f=heroMod(heroClock*fps,n);
 else if(name==='walk-matched')f=heroMod(heroWalkDistance/heroWalkStrideNow()*n,n);
 else if(name==='matched-climb')f=heroMod(heroClimbDistance/heroClimbStride*n,n);
 else if(name==='matched-shoot-up')f=once(heroShotAge,fps*heroUpShotSpeed);
 else if(name==='matched-shoot-diagonal')f=once(heroShotAge,n/heroShotDurationSingle);
 // Falling plays 0410-0415 once and holds 0415 until touchdown.
 else if(name==='matched-fall')f=once(heroFallTime,n/heroFallPlaySeconds);
 else if(name==='matched-land')f=once(heroLandingAge);
 return {frame:Math.floor(f),fraction:f-Math.floor(f)};
}
function drawRawEnergy(g,name,frame){
 const image=energyImages(name)[0],state=energyState(name);if(!energyReady(image))return false;
 const [x,y,w,h]=state.crop,s=state.scale||1,columns=state.columns||4;
 g.drawImage(image,(frame%columns)*w*s,Math.floor(frame/columns)*h*s,w*s,h*s,x,y,w,h);return true;
}
// The Ferrari-red main beam and pine-green second beam spill their own light
// onto the character. Each tint is [glow rgb, glint rgb] in shader units.
const heroBeamTints={
 red:[[.95,.22,.10],[1.0,.52,.30]],
 pine:[[.10,.62,.34],[.42,.88,.60]],
};
// Reused output object: this runs every frame, so it must not allocate.
// The stage sky tint is parsed once per stage key, not per frame.
const heroLightScratch={sun:[0,0,.9],sky:[1,1,1],point:[.5,.19],strength:0,tint:null};
// tweak1: the diagonal shot's red light on Marcos, relative to the up-shot's.
const heroDiagonalLight=1;
let heroSkyKey='';
function energyLightParameters(pose){
 const direction=poseMirrored(pose)?-1:1,key=stages[stage],sun=key.light;
 const out=heroLightScratch;
 out.sun[0]=Math.max(-1,Math.min(1,(sun[0]*W-player.x)/(W*.55)))*direction;
 out.sun[1]=Math.max(.18,Math.min(1.2,player.feet/H-sun[1]));
 if(key.sky!==heroSkyKey){
   heroSkyKey=key.sky;
   for(let i=0;i<3;i++)out.sky[i]=.78+.22*(parseInt(key.sky.slice(1+2*i,3+2*i),16)/255);
 }
 // tweak1: a diagonal beam lights Marcos exactly like an up-shot (same
 // strength via heroDiagonalLight, same spot centred above his head). Its beam
 // starts at the raised palm, beside him, so everything is measured from where
 // he stood when firing (shot.heroX). The up-shot path is unchanged.
 const isDiagonal=shot=>shot&&(shot.dir===1||shot.dir===-1);
 let strength=heroShotAge<.22?Math.exp(-heroShotAge*5)*.85*(heroShotDirection?heroDiagonalLight:1):0,lightX=player.x,gold=false,source=null;
 if(strength>0){const latest=shots[shots.length-1];gold=!!latest?.gold;source=latest||null;}
 for(let $i47=0,$a47=shots,shot;$i47<$a47.length&&((shot=$a47[$i47]),true);$i47++){
   const proximity=isDiagonal(shot)?Math.exp(-Math.abs((shot.heroX??shot.x)-player.x)/20)*.68*heroDiagonalLight
                                    :Math.exp(-Math.abs(shot.x-player.x)/20)*.68;
   if(proximity>strength){strength=proximity;lightX=isDiagonal(shot)?shot.heroX??shot.x:shot.x;gold=!!shot.gold;source=shot;}
 }
 out.point[0]=Math.max(0,Math.min(1,.5+(lightX-player.x)/(heroUnit*384)*direction));
 out.strength=strength;
 out.tint=gold?heroBeamTints.pine:heroBeamTints.red;
 return out;
}
// The cast silhouette lands at most ~81x17 device px (squashed to 13%), so
// it is built at quarter density (96x160) instead of the 384x640 cell: about
// 10x cheaper per pose frame (~24 rebuilds/s while walking) for a measured
// 0.02% mean difference in the drawn shadow. The draw rect is unchanged.
// Round 17 (FPS): every silhouette is kept once built (one 96x160 canvas per
// pose frame: 193 frames, ~12 MB). Rebuilding one ~24 times a second while
// walking re-read Marcos's colour sheet, which the browser kept evicting from
// its small decoded-image cache and decoding again on the main thread in the
// middle of play (10 ms on a desktop, several frames on a phone). Each canvas
// is built by the exact same draw calls as before, and rasterised right away
// (a 1-pixel read) while the sheet is decoded, so play never needs the sheet.
// warmHeroShadows() pre-builds the rest outside of play.
let heroShadowCanvas=null,heroShadowContext=null,heroShadowKey='';
const heroShadowCache=new Map();
function buildHeroShadow(name,frame,key){
 let canvas=heroShadowCache.get(key);
 if(!canvas){
   canvas=document.createElement('canvas');canvas.width=96;canvas.height=160;
   const g=canvas.getContext('2d');g.imageSmoothingQuality='high';
   g.clearRect(0,0,96,160);g.setTransform(.25,0,0,.25,0,0);
   const drawn=drawRawEnergy(g,name,frame);g.setTransform(1,0,0,1,0,0);
   g.globalCompositeOperation='source-in';g.fillStyle=SHADOW_COLOR;
   g.fillRect(0,0,96,160);g.globalCompositeOperation='source-over';
   g.getImageData(0,0,1,1);
   if(drawn)heroShadowCache.set(key,canvas);
 }
 heroShadowCanvas=canvas;heroShadowContext=canvas.getContext('2d');heroShadowKey=key;
}
// Builds up to `budget` missing silhouettes of the poses whose sheets are
// loaded; true once every pose frame is cached. Pure cache work: no game
// state, no randomness, and the shadow being drawn is not changed.
let heroShadowsWarm=false;
function warmHeroShadows(budget){
 if(heroShadowsWarm||lowGraphics)return true;
 let all=true;
 for(const name in energyMeta.states){
   if(name.endsWith('-low'))continue;
   const key=energyStateKey(name),state=energyMeta.states[key];
   if(!state||!energyReady(energyImages(name)[0])){all=false;continue;}
   const frames=state.frameData?.length??state.frames??0;
   for(let frame=0;frame<frames;frame++){
     const k=key+':'+frame;if(heroShadowCache.has(k))continue;
     if(budget--<=0)return false;
     const current=heroShadowCanvas,currentKey=heroShadowKey;
     buildHeroShadow(name,frame,k);
     heroShadowCanvas=current;heroShadowContext=current&&current.getContext('2d');heroShadowKey=currentKey;
   }
 }
 heroShadowsWarm=all;return all;
}
// The first stage frame used to pay the idle atlas decode for the silhouette
// and, with WebGL, the lighting upload and first shader draw. The briefing map
// runs these same builders once the idle set is ready (pure caches: no game
// state, no randomness). Returns true when done or not applicable.
function warmHeroDraw(){
 if(lowGraphics)return true;
 const name='matched-idle',images=energyImages(name);if(!images.every(energyReady))return false;
 const key=energyStateKey(name)+':0';if(key!==heroShadowKey)buildHeroShadow(name,0,key);
 const light=energyLightParameters('idle');
 try{EnergyLighting.render(energyStateKey(name),0,0,images,light.sun,light.sky,light.point,light.strength,light.tint);}catch{}
 return true;
}
function drawPlayerShadow(){
 // tweak2: the shadow casts exactly what drawPlayer paints -- at stage clear
 // and the final win that is the idle pose with its little hop.
 const clearing=mode==='clear'||mode==='won'||mode==='paused'&&pausedFrom==='clear';
 const hop=clearing&&cheerTime<1.5?1.8*Math.abs(Math.sin(cheerTime*7)):0;
 // tweak2 round 11 (user): the shadow follows every stage-clear hop -- at the
 // top of a hop it is 12% smaller and 35% lighter, back to full on landing.
 // The hop no longer also counts as height (that only faded the boot blobs).
 const lift=hop/1.8,hopScale=1-.12*lift,hopAlpha=1-.35*lift;
 const h=Math.max(0,ground-player.feet),f=shadowFraction(h);
 if(mode==='playing'||mode==='paused'&&pausedFrom==='playing')requestHeroPose(desiredHeroPose());
 const visual=clearing?{pose:'idle',width:1,transition:1}:heroVisual(),name=poseName(visual.pose),sample=heroSample(name);
 const state=energyState(name),sign=poseMirrored(visual.pose)?-1:1;
 const image=energyImages(name)[0];if(!energyReady(image))return;
 const key=energyStateKey(name)+':'+sample.frame;
 if(key!==heroShadowKey){
   buildHeroShadow(name,sample.frame,key);
 }
 // tweak3 (user): one sharp silhouette (the old three soft copies, pool and
 // contact ellipses are gone) plus a small blob under each boot, together at
 // 80%. The sun is behind Marcos, so the silhouette is cast south (down the
 // screen), matching the deck and rail shadows; it still lightens with height.
 const slope=groundSlope(player.x),castX=player.x+slope*h,castY=ground+1+4*f;
 const shear=slope*1.5*heroFloor*heroUnit,reach=Math.max(heroPaintWidth/2,heroFloor/3*heroUnit*HERO_SCALE)+6;
 const boots=state.frameData[sample.frame]?.boots;
 drawCastShadow(castX-reach+Math.min(0,shear),ground-3,2*reach+Math.abs(shear),14+4*f,(1-f)**2*hopAlpha,g=>{
   g.save();g.translate(castX,castY);g.transform(1,0,-slope*1.5,-.13,0,0);
   g.scale(sign*visual.width*hopScale,hopScale);
   g.drawImage(heroShadowCanvas,-192*heroUnit,-590*heroUnit,heroPaintWidth,heroPaintHeight);
   g.restore();
   // Boot blobs sit under the boots as drawn (Marcos is painted at
   // HERO_SCALE). Planted soles are at cell y 585-589; a blob fades out as
   // its boot lifts (gone ~13 cell px up, mid-stride) and as Marcos leaves
   // the floor (gone 5 units up: jumps, ladders, falls).
   if(boots)for(const [bx,by] of boots){
     const k=Math.max(0,Math.min(1,1-(heroFloor-3-by-1)/11))*Math.max(0,1-h/5);
     paintFootBlob(g,castX+sign*(bx-192)*heroUnit*HERO_SCALE*visual.width*hopScale,ground+.4+4*f,
       28*heroUnit*HERO_SCALE*hopScale,1.3*hopScale,k);
   }
 });
}
// tweak1: the floor reflection was removed at the user's request.
function drawPlayer(){
 resetHeroMotionIfNeeded();
 const clearing=mode==='clear'||mode==='won'||mode==='paused'&&pausedFrom==='clear';
 if(!clearing)requestHeroPose(desiredHeroPose());
 const visual=clearing?{pose:'idle',width:1,transition:1}:heroVisual();
 let pose=visual.pose,name=poseName(pose),source=energyPaintSource(name);
 if(!source){requestEnergy(name,!lowGraphics);pose='idle';name='matched-idle';source=energyPaintSource(name);}
 if(!source){heroPaintRect=null;return;}
 const {key:stateKey,images}=source,state=energyMeta.states[stateKey];
 // Painting the other density variant is temporary; keep the preferred one
 // decoding so the paint source converges after a lighting-backend change.
 if(stateKey!==energyStateKey(name))requestEnergy(name,!lowGraphics);
 if(!lowGraphics && !(energyReady(images[1])&&energyReady(images[2])))requestEnergy(name,true);
 const sample=heroSample(name,state),light=energyLightParameters(pose),mirror=poseMirrored(pose);
 const hit=heroHitAge<.42,falling=!!player.falling,climbing=!!player.climb;
 // Keep the supplied walk and the new cutout/pose drawings on their actual
 // frames; optical flow can bend limbs and create artifacts during turns.
 const interpolation=name==='walk-matched'||name.startsWith('matched-')?0:sample.fraction;
 const surface=!lowGraphics?EnergyLighting.render(stateKey,sample.frame,interpolation,images,
   light.sun,light.sky,light.point,light.strength,light.tint):null;
 // Capture the complete sprite transform only while the boots are active, so
 // the flames follow actual pose, mirroring, falls, hits and landing squash.
 const beforeBootTransform=speedBoots&&!clearing&&typeof ctx.getTransform==='function'?ctx.getTransform():null;
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(player.x,player.feet);ctx.scale(HERO_SCALE,HERO_SCALE); // V5.4.1: Marcos +10%
 if(hit&&!clearing){const strength=Math.exp(-heroHitAge*6),side=player.heroHitSide||1;
   ctx.translate(side*2.2*strength,0);ctx.rotate(side*.16*strength);if(Math.floor(heroHitAge*16)%2)ctx.globalAlpha=.65;}
 if(clearing&&cheerTime<1.5)ctx.translate(0,-1.8*Math.abs(Math.sin(cheerTime*7)));
 ctx.scale((mirror?-1:1)*visual.width,1);
 // Every pose keeps the same body/feet pivot (no recentring of the drawing).
 const palm=state.frameData[sample.frame]?.palm;
 const shiftX=0;
 let boots=null;
 if(beforeBootTransform){
   const data=state.frameData[sample.frame],now=ctx.getTransform();
   const after=state.frameData[(sample.frame+1)%state.frameCount],fraction=surface?interpolation:0;
   const b=beforeBootTransform,det=b.a*b.d-b.b*b.c;
   if(data?.boots&&det){
     const local=data.boots.map((pt,i)=>{const next=after?.boots?.[i]||pt;return {
       x:(pt[0]+(next[0]-pt[0])*fraction-192)*heroUnit+shiftX,
       y:(pt[1]+(next[1]-pt[1])*fraction-heroFloor)*heroUnit};});
     drawSpeedBootBack(local);
     boots=local.map(({x,y})=>{
       const px=now.a*x+now.c*y+now.e-b.e,py=now.b*x+now.d*y+now.f-b.f;
       return {x:(b.d*px-b.c*py)/det,y:(b.a*py-b.b*px)/det};
     });
   }
 }
 if(surface)ctx.drawImage(surface,-192*heroUnit+shiftX,-590*heroUnit,heroPaintWidth,heroPaintHeight);
 else{
   const [x,y,w,h]=state.crop,s=state.scale||1,columns=state.columns||4;
   ctx.drawImage(images[0],sample.frame%columns*w*s,Math.floor(sample.frame/columns)*h*s,w*s,h*s,
     (x-192)*heroUnit+shiftX,(y-590)*heroUnit,w*heroUnit,h*heroUnit);
 }
 ctx.restore();
 const ladderPalm=climbing&&state.frameData[sample.frame]?.contacts?.rightHand?.point;
 const hand=palm||ladderPalm,pointOptions={mirror,width:visual.width,name,climbing,clearing};
 const worldPoint=p=>heroWorldPoint((p[0]-192)*heroUnit+shiftX,(p[1]-heroFloor)*heroUnit,pointOptions);
 const glowPalm=hand?worldPoint(hand):null;
 const hands=state.frameData[sample.frame]?.hands?.map(worldPoint);
 heroPaintRect={x:player.x,feet:player.feet,left:player.x-heroPaintWidth/2,top:player.feet-heroFloor*heroUnit,
   width:heroPaintWidth,height:heroPaintHeight,direction:player.face,moving:heroMoving,source:name,
   frame:sample.frame,fraction:sample.fraction,mirrored:mirror,turnWidth:visual.width,transition:visual.transition,
   walkDistance:heroWalkDistance,climbDistance:heroClimbDistance,climbing,falling,clearing,hit,
   shotAge:heroShotAge,shotDirection:heroShotDirection,hitAge:heroHitAge,landingAge:heroLandingAge,lighting:surface?'normal-map':'canvas-fallback',
   lightStrength:light.strength,palm:glowPalm,hands,boots};
}
