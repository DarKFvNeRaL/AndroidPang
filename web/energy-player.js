/* Weaponless energy character. Direction-specific poses share their launch
   landmarks with the beam; successful shots briefly pause controlled movement. */
'use strict';
let heroPaintRect = null;
const heroCellWidth=384, heroCellHeight=640, heroFloor=590, heroPaintHeight=70;
const heroUnit=heroPaintHeight/heroCellHeight, heroPaintWidth=heroCellWidth*heroUnit;
// Cadence follows real distance, not the drawing's claimed root motion. The
// 24 supplied poses take twice the previous distance per cycle; speed stays
// intact. Small rigid registration shifts help, but cannot fully lock the feet.
const heroWalkStride=energyMeta.states['walk-matched'].cadenceDistancePerCycle*heroUnit, heroClimbStride=40;
// Controlled movement pauses for half the original .42 seconds. Climb stride
// is doubled only for the artwork: the actual climb speed remains unchanged.
const heroShotDuration=.21, heroIdleWalkTurnDuration=.14;
const heroMod=(n,d)=>((n%d)+d)%d;
const heroApproach=(v,t,d)=>v<t?Math.min(t,v+d):Math.max(t,v-d);
const heroEase=t=>t*t*(3-2*t);
let heroLastActor=null,heroWalkDistance=0,heroClimbDistance=0,heroClock=0,heroFallTime=0;
let heroIntensity=0,heroMoving=false,heroShotAge=Infinity,heroHitAge=Infinity,heroLandingAge=Infinity;
let heroLadderDirection='climb',heroShotDirection=0,heroPose='idle',heroTransition=null;
const energyLoadPromises=new Map(),energyLoadFailures=[];

function energyImages(name){return ['color','material','flow'].map(kind=>document.getElementById(`energy-${name}-${kind}`));}
function energyReady(image){return !!(image && image.complete && image.naturalWidth);}
function loadEnergyImage(image){
 if(!image)return Promise.resolve(false);
 if(energyLoadPromises.has(image))return energyLoadPromises.get(image);
 if(!image.getAttribute('src'))image.src=image.dataset.src;
 const job=(typeof image.decode==='function'?image.decode():new Promise((resolve,reject)=>{
   if(energyReady(image))resolve();else{image.onload=resolve;image.onerror=reject;}
 })).then(()=>true).catch(()=>{energyLoadFailures.push(image.id);return false;});
 energyLoadPromises.set(image,job);return job;
}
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
 const queue=['matched-idle','walk-matched','matched-shoot-up','matched-shoot-diagonal','matched-raise-both','matched-turn-front','matched-climb','matched-descend','matched-turn-back','matched-ladder-mid'],warmJobs=[];
 async function worker(){while(queue.length){
   const name=queue.shift(),loaded=await requestEnergy(name,!bootLow);
   if(!bootLow&&loaded.every(Boolean)&&['matched-idle','walk-matched','matched-shoot-up','matched-shoot-diagonal','matched-raise-both','matched-turn-front'].includes(name))
     warmJobs.push(EnergyLighting.prefetch(name,energyImages(name)).catch(()=>false));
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
// Shared by the pose and game controls. Resetting for a replacement player
// prevents a shot in the prior stage from locking the new character.
function heroShotRemaining(){
 resetHeroMotionIfNeeded();return Math.max(0,heroShotDuration-heroShotAge);
}
function shotPose(direction){return direction<0?'shoot-left':direction>0?'shoot-right':'shoot-up';}
// Apply the same local sprite transforms as drawPlayer, in reverse order, so
// a diagonal muzzle starts at the painted palm even while falling or reacting
// to a hit. This is also used for the diagnostic hand/glow landmarks.
function heroWorldPoint(x,y,{mirror=false,width=1,name,climbing=false,clearing=false}={}){
 x*=mirror?-width:width;
 if(!clearing&&!climbing&&name!=='walk-matched'&&heroLandingAge<.32){
   const squash=.11*Math.sin(Math.PI*heroLandingAge/.32);x*=1+squash*.35;y*=1-squash;
 }
 if(clearing&&cheerTime<1.5)y-=1.8*Math.abs(Math.sin(cheerTime*7));
 const rotate=a=>{const c=Math.cos(a),s=Math.sin(a),nx=c*x-s*y;y=s*x+c*y;x=nx;};
 if(!clearing&&heroHitAge<.42){const strength=Math.exp(-heroHitAge*6),side=player.heroHitSide||1;
   rotate(side*.16*strength);x+=side*2.2*strength;}
 if(!clearing&&player.falling)rotate((player.face<0?-1:1)*(.11+.025*Math.sin(heroFallTime*10)));
 return {x:player.x+x,y:player.feet+y};
}
function heroShotOrigin(direction,climbing){
 if(climbing)return {x:player.x,y:energyBeamBottom(player.feet-1)};
 const name=direction?'matched-shoot-diagonal':'matched-shoot-up';
 const palm=energyMeta.states[name].frameData[0].palm;
 if(!direction)return {x:player.x,y:player.feet+(palm[1]-heroFloor)*heroUnit};
 // Do not move the character to the beam. Mirror the actual raised-palm
 // landmark around the fixed body pivot and latch the ray there on Fire.
 return heroWorldPoint((palm[0]-192)*heroUnit,(palm[1]-heroFloor)*heroUnit,
   {mirror:direction<0,name});
}
function desiredHeroPose(){
 if(player.climb)return heroLadderDirection;
 const playing=mode==='playing'||mode==='paused'&&pausedFrom==='playing';
 if(playing && heroShotAge<heroShotDuration)return shotPose(heroShotDirection);
 const horizontal=Number(held.right.size>0)-Number(held.left.size>0)+analog.x;
 if(horizontal&&heroIntensity>.05)return player.face<0?'walk-left':'walk-right';
 return 'idle';
}
function poseName(pose){
 if(pose.startsWith('walk-'))return 'walk-matched';
 if(pose.startsWith('front-'))return 'matched-turn-front';
 if(pose.startsWith('back-'))return 'matched-turn-back';
 if(pose==='shoot-left'||pose==='shoot-right')return 'matched-shoot-diagonal';
 if(pose==='shoot-up')return 'matched-shoot-up';
 if(pose==='raise-both')return 'matched-raise-both';
 if(['idle','climb','descend','ladder-mid'].includes(pose))return 'matched-'+pose;
 return pose;
}
function poseMirrored(pose){return pose.endsWith('-left')&&/^(walk|front|back|shoot|attack-mid|raise-diagonal)-/.test(pose);}
function heroRoute(from,to){
 const rear=p=>p==='climb'||p==='descend',walk=p=>p.startsWith('walk-'),shot=p=>p.startsWith('shoot-');
 const dir=p=>p.endsWith('-left')?'left':p.endsWith('-right')?'right':player.face<0?'left':'right';
 const front=p=>'front-'+dir(p),back=p=>'back-'+dir(p);
 if(shot(from)){
   const mid=from==='shoot-up'?'raise-both':front(from);
   return walk(to)?[from,mid,front(to),to]:[from,mid,to];
 }
 if(rear(from)&&rear(to))return [from,'ladder-mid',to];
 if(walk(from)&&walk(to))return [from,front(from),'idle',front(to),to];
 if(walk(from)&&to==='idle')return [from,front(from),to];
 if(from==='idle'&&walk(to))return [from,front(to),to];
 if(walk(from)&&rear(to))return [from,back(from),to];
 if(rear(from)&&walk(to))return [from,back(to),to];
 if(from==='idle'&&rear(to))return [from,front(from),back(from),to];
 if(rear(from)&&to==='idle')return [from,back(to),front(to),to];
 return [from,to];
}
function requestHeroPose(next){
 // Releasing horizontal movement faces the idle drawing on the very next
 // paint. desiredHeroPose gives an active shot or ladder priority over this.
 if(next==='idle'){heroPose='idle';heroTransition=null;return;}
 if(heroTransition && next===heroTransition.to)return;
 if(heroTransition && next===heroTransition.from){
   const old=heroTransition;
   heroTransition={from:old.to,to:old.from,duration:old.duration,elapsed:old.duration-old.elapsed,
                   route:old.route.slice().reverse()};
   return;
 }
 const current=heroTransition?(heroTransition.elapsed<heroTransition.duration/2?heroTransition.from:heroTransition.to):heroPose;
 if(next===current){heroPose=current;heroTransition=null;return;}
 heroPose=current;
 // Directional key poses reduce the size of the view changes without
 // ghosting or crushing the silhouette. They remain provisional still keys,
 // not hand-drawn in-betweens or fully foot-locked turns.
 const duration=current==='idle'&&next.startsWith('walk-')?heroIdleWalkTurnDuration:
   current.startsWith('shoot-')?.18:.21;
 heroTransition={from:current,to:next,elapsed:0,duration,route:heroRoute(current,next)};
}
function advanceHeroEffects(dt){
 resetHeroMotionIfNeeded();heroClock+=dt;heroShotAge+=dt;heroHitAge+=dt;heroLandingAge+=dt;
 if(heroTransition){heroTransition.elapsed+=dt;if(heroTransition.elapsed>=heroTransition.duration){heroPose=heroTransition.to;heroTransition=null;}}
}
function heroReactShot(direction=0){
 resetHeroMotionIfNeeded();heroShotAge=0;heroShotDirection=direction;
 // The beam has already launched. A diagonal starts in its raised-hand pose
 // on the same paint, with the body pivot fixed. The two-handed vertical raise
 // and back-facing ladder shot keep their existing transitions.
 if(!player.climb){
   const target=shotPose(direction);
   if(direction){heroPose=target;heroTransition=null;}
   else{heroPose='raise-both';
     heroTransition={from:'raise-both',to:target,elapsed:0,duration:.135,route:['raise-both',target]};}
 }
}
function heroReactHit(){resetHeroMotionIfNeeded();heroHitAge=0;}
function advanceHeroMotion(dt,oldX,oldFeet,wasClimbing,wasFalling){
 advanceHeroEffects(dt);
 const climbing=!!player.climb,falling=!!player.falling;
 const onFoot=!climbing&&!wasClimbing&&!falling&&!wasFalling;
 const distance=Math.abs(player.x-oldX);heroMoving=onFoot&&distance>1e-7;
 if(heroMoving)heroWalkDistance=heroMod(heroWalkDistance+distance,heroWalkStride);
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
function heroVisual(){
 if(!heroTransition)return {pose:heroPose,width:1,transition:1};
 const t=Math.min(1,heroTransition.elapsed/heroTransition.duration),e=heroEase(t);
 const route=heroTransition.route,at=Math.min(route.length-1,Math.floor(t*route.length)),pose=route[at];
 const rear=['climb','descend'];
 const sameView=rear.includes(heroTransition.from)&&rear.includes(heroTransition.to);
 // The supplied walk drawings must keep their proportions even while turning.
 return {pose,width:sameView||pose.startsWith('walk-')?1:.94+.06*Math.abs(1-2*e),transition:t};
}
function heroSample(name){
 let f=0;
 if(name==='matched-idle')f=heroMod(heroClock*24,24);
 else if(name==='walk-matched')f=heroMod(heroWalkDistance/heroWalkStride*24,24);
 else if(name==='matched-climb')f=heroMod(heroClimbDistance/heroClimbStride*24,24);
 else if(name==='matched-descend')f=heroMod(-heroClimbDistance/heroClimbStride*24,24);
 else if(name==='matched-shoot-up'||name==='matched-shoot-diagonal'){
   // Preserve the original timing proportions in the shorter shot pose; the
   // last two frames still receive a visible hold at a 30 Hz frame rate.
   const phase=heroShotAge/heroShotDuration,finalStart=.34/.42,lastStart=.38/.42;
   f=phase>=lastStart?23:phase>=finalStart?22:Math.max(0,phase*22/finalStart);
 }
 return {frame:Math.floor(f),fraction:f-Math.floor(f)};
}
function drawRawEnergy(g,name,frame){
 const image=energyImages(name)[0],state=energyMeta.states[name];if(!energyReady(image))return false;
 const [x,y,w,h]=state.crop;
 g.drawImage(image,(frame%4)*w,Math.floor(frame/4)*h,w,h,x,y,w,h);return true;
}
function energyLightParameters(pose){
 const direction=poseMirrored(pose)?-1:1,key=stages[stage],sun=key.light;
 const sx=Math.max(-1,Math.min(1,(sun[0]*W-player.x)/(W*.55)))*direction;
 const sy=Math.max(.18,Math.min(1.2,player.feet/H-sun[1]));
 const rgb=[1,3,5].map(i=>parseInt(key.sky.slice(i,i+2),16)/255);
 const sky=rgb.map(c=>.78+.22*c);
 let strength=heroShotAge<.22?Math.exp(-heroShotAge*5)*.85:0,lightX=player.x;
 for(const shot of shots){
   const proximity=Math.exp(-Math.abs(shot.x-player.x)/20)*.68;
   if(proximity>strength){strength=proximity;lightX=shot.x;}
 }
 const x=Math.max(0,Math.min(1,.5+(lightX-player.x)/(heroUnit*384)*direction));
 return {sun:[sx,sy,.9],sky,point:[x,.19],strength};
}
const heroShadowCanvas=document.createElement('canvas');heroShadowCanvas.width=384;heroShadowCanvas.height=640;
const heroShadowContext=heroShadowCanvas.getContext('2d');let heroShadowKey='';
function drawPlayerShadow(){
 const h=Math.max(0,ground-player.feet),f=shadowFraction(h);
 drawGroundShade(player.x,h,10+9*f,2.7+2*f,.42*(1-f)**2);
 if(mode==='playing'||mode==='paused'&&pausedFrom==='playing')requestHeroPose(desiredHeroPose());
 const visual=heroVisual(),name=poseName(visual.pose),sample=heroSample(name);
 const image=energyImages(name)[0];if(!energyReady(image))return;
 const key=name+':'+sample.frame;
 if(key!==heroShadowKey){
   heroShadowContext.clearRect(0,0,384,640);drawRawEnergy(heroShadowContext,name,sample.frame);
   heroShadowContext.globalCompositeOperation='source-in';heroShadowContext.fillStyle='#111523';
   heroShadowContext.fillRect(0,0,384,640);heroShadowContext.globalCompositeOperation='source-over';heroShadowKey=key;
 }
 const sign=poseMirrored(visual.pose)?-1:1,slope=groundSlope(player.x);
 const palm=energyMeta.states[name].frameData[sample.frame]?.palm;
 const shiftX=name==='matched-shoot-up'&&palm?(192-palm[0])*heroUnit:0;
 ctx.save();ctx.translate(player.x+slope*h,ground+1+4*f);ctx.transform(1,0,-slope*1.5,.13,0,0);
 ctx.scale(sign*visual.width,1);ctx.globalAlpha=.13*(1-f)**2;
 // Three small offsets soften the silhouette without a full-screen blur pass.
 for(const offset of [-1.1,0,1.1])ctx.drawImage(heroShadowCanvas,-192*heroUnit+shiftX+offset,-590*heroUnit,heroPaintWidth,heroPaintHeight);
 ctx.restore();
}
function drawPlayer(){
 resetHeroMotionIfNeeded();
 const clearing=mode==='clear'||mode==='won'||mode==='paused'&&pausedFrom==='clear';
 if(!clearing)requestHeroPose(desiredHeroPose());
 const visual=clearing?{pose:'idle',width:1,transition:1}:heroVisual();
 let pose=visual.pose,name=poseName(pose),images=energyImages(name);
 if(!energyReady(images[0])){requestEnergy(name,!lowGraphics);pose='idle';name='matched-idle';images=energyImages(name);}
 if(!energyReady(images[0])){heroPaintRect=null;return;}
 if(!lowGraphics && !images.slice(1).every(energyReady))requestEnergy(name,true);
 const sample=heroSample(name),light=energyLightParameters(pose),mirror=poseMirrored(pose);
 const hit=heroHitAge<.42,falling=!!player.falling,climbing=!!player.climb;
 // Keep the supplied walk and the new cutout/pose drawings on their actual
 // frames; optical flow can bend limbs and create artifacts during turns.
 const interpolation=name==='walk-matched'||name.startsWith('matched-')?0:sample.fraction;
 const surface=!lowGraphics?EnergyLighting.render(name,sample.frame,interpolation,images,
   light.sun,light.sky,light.point,light.strength):null;
 // Capture the complete sprite transform only while the boots are active, so
 // the flames follow actual pose, mirroring, falls, hits and landing squash.
 const beforeBootTransform=speedBoots&&!clearing&&typeof ctx.getTransform==='function'?ctx.getTransform():null;
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(player.x,player.feet);
 if(falling&&!clearing)ctx.rotate((player.face<0?-1:1)*(.11+.025*Math.sin(heroFallTime*10)));
 if(hit&&!clearing){const strength=Math.exp(-heroHitAge*6),side=player.heroHitSide||1;
   ctx.translate(side*2.2*strength,0);ctx.rotate(side*.16*strength);if(Math.floor(heroHitAge*16)%2)ctx.globalAlpha=.65;}
 if(clearing&&cheerTime<1.5)ctx.translate(0,-1.8*Math.abs(Math.sin(cheerTime*7)));
 if(!clearing&&!climbing&&name!=='walk-matched'&&heroLandingAge<.32){const squash=.11*Math.sin(Math.PI*heroLandingAge/.32);ctx.scale(1+squash*.35,1-squash);}
 ctx.scale((mirror?-1:1)*visual.width,1);
 // Only the two-handed vertical pose centers its midpoint. A diagonal keeps
 // the same body/feet pivot as the other poses; its beam starts at the hand.
 const palm=energyMeta.states[name].frameData[sample.frame]?.palm;
 const shiftX=name==='matched-shoot-up'&&palm?(192-palm[0])*heroUnit:0;
 let boots=null;
 if(beforeBootTransform){
   const state=energyMeta.states[name],data=state.frameData[sample.frame],now=ctx.getTransform();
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
   const [x,y,w,h]=energyMeta.states[name].crop;
   ctx.drawImage(images[0],sample.frame%4*w,Math.floor(sample.frame/4)*h,w,h,
     (x-192)*heroUnit+shiftX,(y-590)*heroUnit,w*heroUnit,h*heroUnit);
 }
 ctx.restore();
 const ladderPalm=climbing&&energyMeta.states[name].frameData[sample.frame]?.contacts?.rightHand?.point;
 const hand=palm||ladderPalm,pointOptions={mirror,width:visual.width,name,climbing,clearing};
 const worldPoint=p=>heroWorldPoint((p[0]-192)*heroUnit+shiftX,(p[1]-heroFloor)*heroUnit,pointOptions);
 const glowPalm=hand?worldPoint(hand):null;
 const hands=energyMeta.states[name].frameData[sample.frame]?.hands?.map(worldPoint);
 heroPaintRect={x:player.x,feet:player.feet,left:player.x-heroPaintWidth/2,top:player.feet-heroFloor*heroUnit,
   width:heroPaintWidth,height:heroPaintHeight,direction:player.face,moving:heroMoving,source:name,
   frame:sample.frame,fraction:sample.fraction,mirrored:mirror,turnWidth:visual.width,transition:visual.transition,
   walkDistance:heroWalkDistance,climbDistance:heroClimbDistance,climbing,falling,clearing,hit,
   shotAge:heroShotAge,shotDirection:heroShotDirection,hitAge:heroHitAge,landingAge:heroLandingAge,lighting:surface?'normal-map':'canvas-fallback',
   lightStrength:light.strength,palm:glowPalm,hands,boots};
}
