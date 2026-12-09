'use strict';
// Kika, the harbor dog. Visits are rolled against active time with prey,
// never against rendered frames; at 30 seconds rescue overrides the roll. She has no collision with hero, birds or loot.
// Tiny prey are eaten (8 bites per stage); when no tiny prey is left she
// splits a bigger ball once per instance (3 per stage, her-style +150 with
// no planned drop) before falling back to escorting beside the hero.
let pup=null,pupWait=0,kikaBites=0,kikaSplits=0;
const kikaScale=1.2;
// One switch for the stage-clear sit. Off: she runs up and stays standing.
const kikaSit=false;
const chompDuration=2, biteHeight=30; // Taller shoulders meet airborne prey at a higher apex.
// Pounce ceiling (user request 2026-12-06): half of a tiny ball's top-of-arc
// height (apex 66 + ball radius ~5 = 71 -> 35px). Tiny balls are air-caught
// inside biteHeight+KIKA_MAX_LEAP=65; anything higher waits for the dropdown.
const KIKA_MAX_LEAP=35, kikaReach=()=>biteHeight+KIKA_MAX_LEAP;
// Follow distance: she trails the hero KIKA_FOLLOW_GAP behind his back
// (hero half-width 12 + her visual half-width 28 -> visible daylight).
const KIKA_FOLLOW_GAP=52;
// tweak2: at stage clear she walks (not leaps) to her spot when it is this close.
const KIKA_CLEAR_WALK=80,KIKA_CLEAR_WALK_SPEED=60;
// Pounce envelope, measured from the user's reference drawing (the green
// swash): tip reaches ~55.5px forward of her center, apex ~40.5px above
// ground; the leap cap is set by the tiny-ball rule, not the drawing.
const KIKA_POUNCE_RANGE=56;
// A split can create a tiny ball high above its own natural arc. Let it
// descend into reach; don't grow a stage-height head to catch it at birth.

// One warning to a flock of five on-screen gameplay gulls per visit.
function barkAtGulls(){
 if(pup.barked||gulls.length<5)return;
 const flock=gulls.filter(g=>!g.scared&&g.x>=0&&g.x<=W&&g.y>=0&&g.y<=H);
 if(flock.length<5)return;
 pup.barked=true;pup.bark=.6;sfx('bark');
 flock.sort((a,b)=>Math.abs(a.x-pup.x)-Math.abs(b.x-pup.x));
 for(const g of flock.slice(0,2)){g.scared=true;g.panic=0;g.fleeSide=g.x<W/2?-1:1;}
}
// Kika is disabled for now, at the player's request. Every entry point below is
// a no-op, so she never spawns, never bites and never draws, and the stage-clear
// praise pose never appears. Her logic remains here, but a visible gameplay
// return also requires restoring her renderer; it remains a no-op here.
// The heart-drop roll inside pop() is unavailable while she's disabled; the 1%
// drops from ball pops and from bricks/gulls are in boosts.js and are untouched.
// When re-enabled, the roll stays tiny-bite-only: pop() guards it with b.k===0,
// so bigger-ball splits never spend or win the stage's heart chance.
let DOG_ENABLED=true;
function resetDog(){pup=null;kikaBites=0;kikaSplits=0;
 // Normal schedule from the first visit (the stage-start temporary rule is
 // gone): rescue at 30 s or 12 tiny balls, otherwise 4-12 s then a 42% roll.
 pupWait=4+Math.random()*8;}
function advanceDog(dt){
 if(!DOG_ENABLED){pup=null;return;}
 let nearest=null,dist=Infinity,reachable=null,reachDist=Infinity;for(let $i46=0,$a46=balls,b;$i46<$a46.length&&((b=$a46[$i46]),true);$i46++){if(b.k!==0)continue;const d=Math.abs(b.x-(pup?pup.x:W/2));if(d<dist){dist=d;nearest=b;}if(ground-b.y<=kikaReach()&&d<reachDist){reachDist=d;reachable=b;}}
 const rescue=time<=30||balls.reduce((n,b)=>n+(b.k===0),0)>=12;
 if(!pup&&!rescue&&(stage<5||!nearest))return;
 if(!pup){if(!rescue){pupWait-=dt;if(pupWait>0)return;pupWait=4+Math.random()*8;if(Math.random()>=.42)return;}
   const dir=Math.random()<.5?1:-1;pup={x:dir>0?0:W,dir,t:0,age:0,bite:0,biteK:0,biteX:0,biteY:0,bark:0,barked:false};sfx('bark');}
 pup.bark=Math.max(0,pup.bark-dt);barkAtGulls();pup.age+=dt;
 // One active-time clock for the grounded snap or the airborne pounce controls
 // both the visible recoil and eligibility for another bite.
 const span=balls.length>=15?1:chompDuration;
 // A split or pop can cross the threshold mid-chomp. Change playback speed
 // without skipping a pose, and use that same clock for bite eligibility.
 if(pup.bite>0&&pup.biteSpan&&pup.biteSpan!==span)pup.bite*=span/pup.biteSpan;
 pup.biteSpan=span;pup.bite=Math.max(0,pup.bite-dt);if(pup.bite>1e-9)return;
 const prey=reachable||nearest;
 // With no prey she TRAILS the hero: her station is KIKA_FOLLOW_GAP behind
 // his back (user request 2026-12-06 - no overlapping sprites). The anchor
 // flips with his facing, so at every reversal she hurries around to his
 // new back. At a wall there is no space behind him, so she takes the open
 // side at the same distance instead of clamping onto his position.
 let ax=player.x-player.face*KIKA_FOLLOW_GAP;
 if(ax<15||ax>W-15)ax=player.x+player.face*KIKA_FOLLOW_GAP;
 const d=(prey?prey.x:clamp(ax,15,W-15))-pup.x;
 const heading=!prey&&Math.abs(d)<12?player.face:Math.abs(d)>2?Math.sign(d):pup.dir;
 pup.facing??=pup.dir;pup.dir=heading;
 pup.facing+=clamp(heading-pup.facing,-dt*20,dt*20); // V5.3: flip in ~0.1s - no moonwalk on reversals
 const pace=prey?140:Math.min(210,65+Math.abs(d)*2.2); // sprint to catch up when out of position
 const dx=Math.sign(d)*Math.min(Math.abs(d),dt*pace);pup.x+=dx;pup.t+=Math.abs(dx)*.58;
 const speed=Math.abs(dx)/Math.max(.0001,dt),follow=1-Math.exp(-dt*18); // V5.4: crisper visual decay -> snappier idle snap
 pup.speed=(pup.speed||0)+(speed-(pup.speed||0))*follow;
 pup.run=(pup.run||0)+(clamp((pup.speed-78)/59,0,1)-(pup.run||0))*follow;
 pup.stride=(pup.stride||0)+Math.abs(dx)*Math.PI*2/(26+8*pup.run); // V5.4: walk cycle 26px (calmer legs), full run 34px unchanged
 const lift=prey?Math.max(0,ground-prey.y-biteHeight):0;
 // V5.2: the launch gate carries BOTH limits. Vertical: prey may be
 // air-caught inside biteHeight+KIKA_MAX_LEAP (75% of the hero's height).
 // Horizontal: the pounce travels at most KIKA_POUNCE_RANGE (the user's
// drawn swash); farther prey means she RUNS closer first. Bigger balls
 // never appear here at all - she cannot split them anymore (user policy).
 const vy=prey?ground-prey.y:0;
 const inRange=prey&&vy<=kikaReach()
   &&Math.abs(prey.x-pup.x)<=KIKA_POUNCE_RANGE
   &&(lift>0||Math.abs(prey.x-(pup.x+pup.dir*7))<=12);
 if(inRange){
   pup.launchX=pup.x;pup.facing=pup.dir;
   if(lift>0)pup.x+=pup.dir*Math.max(0,Math.abs(prey.x-pup.x)-9);

   pup.biteX=prey.x;pup.biteY=prey.y;pup.biteK=prey.k;pup.bite=span;
   kikaBites++;pop(balls.indexOf(prey),false,true);
 }
}
// A visual-only approach: no new visit, bite, score or simulation movement.
function clearDogPose(t){
 // V5.4: she lands BESIDE the owner on the side she already is (user
 // request: left of him -> lands on his left, vice versa - no crossing
 // over), with real daylight (gap = the follow distance; 22px stacked
 // their sprites).
 const side=pup.x===player.x?(player.x<W/2?1:-1):Math.sign(pup.x-player.x);
 const gap=KIKA_FOLLOW_GAP,margin=gap*1.55;
 const landSide=side;
 // Pick a side with room for the final pose so growth can't flip her path.
 const room=landSide>0?W-player.x:player.x;
 const target=player.x+(room<2*margin?-landSide:landSide)*gap;
 const dx=clamp(target,gap,W-gap)-pup.x,walk=Math.abs(dx)<=KIKA_CLEAR_WALK;
 // Close by: a steady walk to the same spot (walk cycle 26px, as in play).
 const duration=walk?Math.max(1e-3,Math.abs(dx)/KIKA_CLEAR_WALK_SPEED):clamp(Math.abs(dx)/225,.55,2.35);
 const p=Math.min(1,t/duration),travel=walk?p:p*(2-p);
 return {x:pup.x+dx*travel,dir:Math.sign(dx)||pup.dir,side:Math.sign(target-player.x),grow:travel,walk,
   phase:pup.t+Math.abs(dx)*travel*.58+t*22,stride:(pup.stride||0)+Math.abs(dx)*travel*Math.PI*2/26,
   sitTime:t-duration};
}
function chompLift(elapsed){
 // Airborne catches meet the same jaw snap at its apex. Low prey keeps
 // the original planted bite. One parabola, no extra collision or score.
 const height=Math.min(KIKA_MAX_LEAP,Math.max(0,ground-pup.biteY-biteHeight)),t=clamp(elapsed/.46,0,1);
 return height*4*t*(1-t);
}
// Keep the snap at the apex, even on a longer flight. Only stretch the
// travel portion of the pose clock, never the two-second bite lock.
function pouncePoseTime(elapsed){
 const run=Math.abs(pup.x-(pup.launchX??pup.x)),peak=.23+clamp((run-30)/450,0,.26);
 return elapsed<peak?.23*elapsed/peak:.23+(elapsed-peak)*(chompDuration-.23)/(chompDuration-peak);
}
function pounceX(poseTime){
 const start=pup.launchX??pup.x,t=clamp(poseTime/.23,0,1);
 // Carry forward as the ascent flattens, instead of easing X and Y identically.
 return start+(pup.x-start)*(1-(1-t)**1.25);
}
// Visual pose only. The game has already accounted for a catch exactly once.
function dogPose(){
 const clear=clearScene(),remaining=pup.bite-(clear?cheerTime:0),chewing=remaining>1e-9;
 const e=chewing?pouncePoseTime(chompDuration*(1-remaining/(pup.biteSpan||chompDuration))):0;
 const approach=clear&&!chewing&&cheerTime>=clearLeadIn?clearDogPose(Math.max(0,cheerTime-Math.max(clearLeadIn,pup.bite))):null;
 // The stage-clear sit remains disabled.
 const sit=kikaSit&&approach?clamp(approach.sitTime/.34,0,1):0,barking=!approach&&!chewing&&pup.bark>0;
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 const bite=chewing?smooth(e/.13)*(1-smooth((e-.42)/1.4)):0;
 const gape=chewing?(e<.23?smooth(e/.18):e<.36?1-smooth((e-.23)/.13):e<1.32?(e<.84?.60:.35)*Math.sin(Math.PI*(e-.36)/.48)**2:0):barking?.4+.4*Math.sin(pup.bark*26):.05;
 const high=chewing&&pup.biteY<ground-biteHeight,jump=high?smooth(e/.18)*(1-smooth((e-.26)/.2)):0;
 const longCatch=high&&Math.abs(pup.x-(pup.launchX??pup.x))>=30;
 const facing=pup.facing??pup.dir,dir=chewing?pup.dir:approach?(approach.grow>=1?Math.sign(player.x-approach.x)||pup.dir:approach.dir):Math.sign(facing)||1; // V5.4: on arrival she faces her owner
 // After the approach completes she keeps living: a wag loop instead of a
 // slow run-in-place that read as a frozen statue (user report, stage end).
 const arrived=approach?approach.grow>=1:false;
 const wagState=approach&&arrived&&!(chewing)?1.5:0;
 const grown=kikaScale;
const arcLift=approach&&!arrived&&!approach.walk?Math.min(34,Math.abs(approach.x-pup.x)*.18)*4*approach.grow*(1-approach.grow):0;
 const lift=chewing?chompLift(e):arcLift,x=chewing?pounceX(e):approach?approach.x:pup.x;
 const aim=chewing?clamp(Math.atan2(ground-lift-pup.biteY-20,(pup.biteX-x)*dir-6),-1.15,.93)*bite:0;
 const out={x,lift,dir,longCatch,scale:grown,time:pup.age+(clear?cheerTime:0),// Her stride falls back to a real number, never null: a null handed to the
// shader becomes NaN and draws nothing.
phase:(approach?(approach.walk?approach.stride:approach.phase*Math.PI/16):(pup.stride||0))||0,approachPounce:approach&&!arrived&&!approach.walk?approach.grow:0,
   run:approach&&!arrived?(approach.walk?0:1):pup.run||0,move:chewing?0:approach&&!arrived?1:clamp(wagState?0:(pup.speed||0)/32,0,1),sit:wagState||sit,jump,bite,gape,aim,
   turn:chewing?0:approach?sit*.32:1-Math.abs(facing),slope:groundSlope(x)*dir,light:(stages[stage].light[0]-x/W)*1.45,sky:channels(stages[stage].sky).map(n=>.35+.65*n/255),chewing,high,e,barking};
 return out;
}
// Kika's atlas: 192x168 cells, 16 columns. The 2x HD atlas was dropped: at
// her largest on-screen size (~181x135 px) the two differ by 0.68% on
// average, and the HD one cost 66 MB of decoded memory plus a ~1.5 s stall
// the first time she was drawn. tools/build_kika.py keeps the HD source.
const kikaMotionY=document.getElementById('kika-motions-y'),kikaYCellW=192,kikaYCellH=168;
// V5 companion atlas: idle/walk/run/pounce/leap/bite/turn/bark on the new
// model (cells 264-386 in kika-motions-y.webp). Chew is retired: the
// ball pops at touch, the biteN snap plays once and she stands ready.
const kikaYClips=['idleN','walkN','runN','pounceN','leapN','biteN','turnN','barkN'];
const kikaYLen=[17,31,17,20,20,6,6,6];
const kikaYBase=kikaYClips.map((c,i)=>264+kikaYLen.slice(0,i).reduce((a,b)=>a+b,0));
function kikaCellY(o){let clip,t;
 if(o.chewing){if(o.e<.23){clip=o.high?'pounceN':'biteN';t=o.e/.23;}else{clip='idleN';t=(o.time*.45)%1;}}
 else if(o.approachPounce){clip='leapN';t=o.approachPounce;}
 else if(o.sit>0){clip='idleN';t=(o.time*.45)%1;}
 else if(o.turn>.05){clip='turnN';t=Math.min(o.turn,1);}
 else if(o.barking){clip='barkN';t=(o.time*3)%1;}
 else {clip=o.move<.25?'idleN':o.run>.5?'runN':'walkN';t=clip==='idleN'?(o.time*.45)%1:(o.phase/(2*Math.PI))%1;}
 const ci=kikaYClips.indexOf(clip),len=kikaYLen[ci];
 return kikaYBase[ci]+Math.min(len-1,Math.max(0,Math.floor(t*len)));}
function drawKikaAtlas(o){
 if(kikaMotionY&&kikaMotionY.naturalWidth){const i=kikaCellY(o),j=i-264;
  // The V5 art is authored facing LEFT; the sprite transform expects
  // right-facing art, so the companion draw mirrors it.
  ctx.scale(-1,1);
  ctx.drawImage(kikaMotionY,j%16*kikaYCellW,Math.floor(j/16)*kikaYCellH,kikaYCellW,kikaYCellH,-28,-37,56,42);return;}
}
// tweak3 (user): Kika casts a real silhouette (her current atlas cell filled
// with the shadow colour, rebuilt only when the cell changes) with the same
// sun direction and slope as Marcos, plus a small blob under each paw that
// touches the floor (positions measured from the art: kika-paw-data.js), all
// together at 80%. Full graphics only, like Marcos's shadow.
const kikaShadowCanvas=document.createElement('canvas');kikaShadowCanvas.width=96;kikaShadowCanvas.height=84;
const kikaShadowContext=kikaShadowCanvas.getContext('2d');let kikaShadowKey='';
const KIKA_FLOOR=148/168;
// tweak5 (user): no paw blobs, and the silhouette must meet her paws. Far-side
// paws stand up to 6 art rows above the floor row (depth), so each cell's
// silhouette is anchored at its highest planted paw instead of one fixed row
// below the floor: (floor - that paw's bottom) as a fraction of the cell.
const kikaContactRise=kikaPaws.map(paws=>{let top=KIKA_FLOOR;
 for(const [,,by] of paws)if((KIKA_FLOOR-by)*168<=6)top=Math.min(top,by);return KIKA_FLOOR-top;});
function drawDogShadow(){
 if(!DOG_ENABLED||!pup||lowGraphics||!(kikaMotionY&&kikaMotionY.naturalWidth))return;
 const o=dogPose(),j=kikaCellY(o)-264,key=j+':'+kikaYCellW;
 if(key!==kikaShadowKey){const g=kikaShadowContext;g.clearRect(0,0,96,84);
   g.drawImage(kikaMotionY,j%16*kikaYCellW,Math.floor(j/16)*kikaYCellH,kikaYCellW,kikaYCellH,0,0,96,84);
   g.globalCompositeOperation='source-in';g.fillStyle=SHADOW_COLOR;g.fillRect(0,0,96,84);g.globalCompositeOperation='source-over';kikaShadowKey=key;}
 const h=Math.max(0,o.lift),f=shadowFraction(h),slope=groundSlope(o.x);
 const rise=(kikaContactRise[j]||0)*42*o.scale; // highest planted paw, in field units
 const castX=o.x+slope*h,castY=ground-rise+4*f,face=-o.dir*o.scale; // art faces left: mirror once more
 const shear=slope*1.5*37*o.scale,reach=30*o.scale+2;
 drawCastShadow(castX-reach+Math.min(0,shear),ground-3,2*reach+Math.abs(shear),11+4*f,(1-f)**2,g=>{
   g.save();g.translate(castX,castY);g.transform(1,0,-slope*1.5,-.13,0,0);g.scale(face,o.scale);
   g.drawImage(kikaShadowCanvas,-28,-37,56,42);g.restore();
 });
}
function drawDog(){if(!DOG_ENABLED||!pup)return;const o=dogPose();
 ctx.save();ctx.translate(o.x,ground-o.lift);ctx.scale(o.dir*o.scale,o.scale);
 drawKikaAtlas(o);
 ctx.restore();
 if(o.barking){ctx.save();ctx.font='bold italic 8px sans-serif';ctx.textAlign='center';ctx.strokeStyle='#4a322b';ctx.fillStyle='#fff5c0';ctx.lineWidth=1.8;const x=clamp(o.x+o.dir*13,14,W-14);ctx.strokeText('Woof!',x,ground-36);ctx.fillText('Woof!',x,ground-36);ctx.restore();}
}
