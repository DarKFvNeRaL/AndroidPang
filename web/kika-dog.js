'use strict';
// Kika, the harbor dog. Visits are rolled against active time with prey,
// never against rendered frames; at 30 seconds rescue overrides the roll. She has no collision with hero, birds or loot.
let pup=null,pupWait=0,kikaBites=0;
const stageBiteLimit=20,kikaScale=1.2;
// One switch for the stage-clear sit. Off: she runs up and stays standing.
const kikaSit=false;
const chompDuration=2, biteHeight=30; // Taller shoulders meet airborne prey at a higher apex.
// A split can create a tiny ball high above its own natural arc. Let it
// descend into reach; don't grow a stage-height head to catch it at birth.
const kikaReach=()=>reboundHeight[0]+sizes[0];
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
// return also requires restoring her renderer; sculpt-play.js currently stubs it.
// The heart-drop roll inside pop() is unavailable while she's disabled; the 1%
// drops from ball pops and from bricks/gulls are in boosts.js and are untouched.
const DOG_ENABLED=false;
function resetDog(){pup=null;kikaBites=0;pupWait=4+Math.random()*12;}
function advanceDog(dt){
 if(!DOG_ENABLED){pup=null;return;}
 let nearest=null,dist=Infinity,reachable=null,reachDist=Infinity,tinyCount=0;for(const b of balls){if(b.k!==0||kikaBites>=stageBiteLimit)continue;tinyCount++;const d=Math.abs(b.x-(pup?pup.x:W/2));if(d<dist){dist=d;nearest=b;}if(ground-b.y<=kikaReach()&&d<reachDist){reachDist=d;reachable=b;}}
 const rescue=time<=30||tinyCount>=12;
 if(!pup&&!rescue&&(stage<5||!nearest))return;
 if(!pup){if(!rescue){pupWait-=dt;if(pupWait>0)return;pupWait=4+Math.random()*8;if(Math.random()>=.42)return;}
   const dir=Math.random()<.5?1:-1;pup={x:dir>0?0:W,dir,t:0,age:0,bite:0,biteX:0,biteY:0,bark:0,barked:false};sfx('gokika');}
 pup.bark=Math.max(0,pup.bark-dt);barkAtGulls();pup.age+=dt;
 // One active-time clock for the grounded snap or the airborne pounce controls
 // both the visible recoil and eligibility for another bite.
 const span=balls.length>=15?1:chompDuration;
 // A split or pop can cross the threshold mid-chomp. Change playback speed
 // without skipping a pose, and use that same clock for bite eligibility.
 if(pup.bite>0&&pup.biteSpan&&pup.biteSpan!==span)pup.bite*=span/pup.biteSpan;
 pup.biteSpan=span;pup.bite=Math.max(0,pup.bite-dt);if(pup.bite>1e-9)return;
 const prey=reachable||nearest;
 // With no prey, keep station beside the hero. At a reversal turn with
 // them instead of crossing through them to chase a fixed left offset.
 if(prey)pup.escortSide=0;
 else pup.escortSide ||= Math.sign(pup.x-player.x)||-player.face;
 const d=(prey?prey.x:clamp(player.x+24*pup.escortSide,15,W-15))-pup.x;
 const heading=!prey&&Math.abs(d)<12?player.face:Math.abs(d)>2?Math.sign(d):pup.dir;
 pup.facing??=pup.dir;pup.dir=heading;
 pup.facing+=clamp(heading-pup.facing,-dt*6.25,dt*6.25);
 const pace=prey?162:Math.min(162,65+Math.abs(d)*2.2);
 const dx=Math.sign(d)*Math.min(Math.abs(d),dt*pace);pup.x+=dx;pup.t+=Math.abs(dx)*.58;
 const speed=Math.abs(dx)/Math.max(.0001,dt),follow=1-Math.exp(-dt*12);
 pup.speed=(pup.speed||0)+(speed-(pup.speed||0))*follow;
 pup.run=(pup.run||0)+(clamp((pup.speed-78)/59,0,1)-(pup.run||0))*follow;
 pup.stride=(pup.stride||0)+Math.abs(dx)*Math.PI*2/(16+18*pup.run);
 const lift=reachable?Math.max(0,ground-reachable.y-biteHeight):0;
 // Start farther out for higher prey: roughly three units of horizontal
 // travel per unit of rise, plus the nine units the muzzle reaches forward.
 const inRange=reachable&&(lift>0?Math.abs(reachable.x-pup.x)<=9+Math.max(56,3.2*(ground-reachable.y-27)):Math.abs(reachable.x-(pup.x+pup.dir*7))<=12);
 if(inRange){
   pup.launchX=pup.x;pup.facing=pup.dir;
   if(lift>0)pup.x+=pup.dir*Math.max(0,Math.abs(reachable.x-pup.x)-9);

   pup.biteX=reachable.x;pup.biteY=reachable.y;pup.bite=span;
   kikaBites++;pop(balls.indexOf(reachable),false,true);
 }
}
// A visual-only approach: no new visit, bite, score or simulation movement.
function clearDogPose(t){
 const side=pup.x===player.x?(player.x<W/2?1:-1):Math.sign(pup.x-player.x);
 const gap=22*celebrationScale(),margin=22*1.55;
 // Pick a side with room for the final pose so growth can't flip her path.
 const room=side>0?W-player.x:player.x;
 const target=player.x+(room<2*margin?-side:side)*gap;
 const dx=clamp(target,gap,W-gap)-pup.x,duration=clamp(Math.abs(dx)/225,.55,2.35);
 const p=Math.min(1,t/duration),travel=p*(2-p);
 // She grows *while she runs*, not after she arrives: the growth is tied to
 // distance covered, so a short approach no longer reaches Marcos first and
 // then swells on the spot while standing still.
 return {x:pup.x+dx*travel,dir:Math.sign(dx)||pup.dir,side:Math.sign(target-player.x),grow:travel,
   phase:pup.t+Math.abs(dx)*travel*.58+t*22,
   sitTime:t-duration};
}
function chompLift(elapsed){
 // Airborne catches meet the same jaw snap at its apex. Low prey keeps
 // the original planted bite. One parabola, no extra collision or score.
 const height=Math.max(0,ground-pup.biteY-biteHeight),t=clamp(elapsed/.46,0,1);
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
 // She used to fold into a sit on arrival and wag there. The sit-and-wag is
 // switched off: she runs up and stays on her paws beside Marcos, in her
 // standing pose. `kikaSit` is the one switch, so folding her back down later
 // means flipping this and nothing else.
 const sit=kikaSit&&approach?clamp(approach.sitTime/.34,0,1):0,barking=!approach&&!chewing&&pup.bark>0;
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 const bite=chewing?smooth(e/.13)*(1-smooth((e-.42)/1.4)):0;
 const gape=chewing?(e<.23?smooth(e/.18):e<.36?1-smooth((e-.23)/.13):e<1.32?(e<.84?.60:.35)*Math.sin(Math.PI*(e-.36)/.48)**2:0):barking?.4+.4*Math.sin(pup.bark*26):.05;
 const high=chewing&&pup.biteY<ground-biteHeight,jump=high?smooth(e/.18)*(1-smooth((e-.26)/.2)):0;
 const longCatch=high&&Math.abs(pup.x-(pup.launchX??pup.x))>=30;
 const facing=pup.facing??pup.dir,dir=chewing?pup.dir:approach?(sit?Math.sign(player.x-approach.x)||pup.dir:approach.dir):Math.sign(facing)||1;
 // Running up to Marcos is also the growth: the same eased travel value drives
// her scale from her normal size to the size she keeps for the celebration.
 // Growth is the approach itself: she is already at full size when she reaches
 // him. Multiplying her base scale by the same curve that grows Marcos made her
 // shrink first, because the hero's celebration curve starts at zero.
 // Her run-up is no longer also a growth curve: she arrives at her normal size
 // (1.2x baseline) instead of 1.86x. `approach.grow` still drives her path.
 const grown=kikaScale;
 const lift=chewing?chompLift(e):0,x=chewing?pounceX(e):approach?approach.x:pup.x;
 const aim=chewing?clamp(Math.atan2(ground-lift-pup.biteY-20,(pup.biteX-x)*dir-6),-1.15,.93)*bite:0;
 // Where her crown actually is, measured off her own draw transform: the sprite
 // is kikaSize=35.2 units tall drawn from ctx.translate(x, ground-lift) and
 // ctx.scale(scale), so the top of her head is 33.4*scale above the quay. The
 // petting hand aims there, which is what keeps it off her muzzle at 1.86x.
 const yWrist=clamp(33.4*grown,-6,64);
 const out={x,lift,dir,longCatch,yWrist,scale:grown,time:pup.age+(clear?cheerTime:0),// Her stride falls back to a real number, never null: a null handed to the
// shader becomes NaN and draws nothing.
phase:(approach?approach.phase*Math.PI/16:(pup.stride||0))||0,
   run:approach?1-sit:pup.run||0,move:chewing?0:approach?1-sit:clamp((pup.speed||0)/32,0,1),sit,jump,bite,gape,aim,
   turn:chewing?0:approach?sit*.32:1-Math.abs(facing),slope:groundSlope(x)*dir,light:(stages[stage].light[0]-x/W)*1.45,sky:channels(stages[stage].sky).map(n=>.35+.65*n/255),chewing,high,e,barking};
 // A sitting dog's crown is a third lower than a standing one's. Standing
 // beside him (sit=0) her crown keeps its full height, so the petting hand
 // stays where it already aims.
 out.yWrist*=1-.30*sit;return out;
}
// One flat Kika atlas feeds two purposes: the fallback sprite drawn whole, and
// the row/frame a chasing bite needs so the ball meets her projected muzzle.
// sculpt-play.js overrides drawKikaAtlas with the sculpted painter, so this
// file never needs to know which renderer is live.
const kikaMotion=document.getElementById('kika-motions');
const kikaClips=['idle','walk','run','turn','sitDown','wag','bark','lowCatch','highCatch','chew','shortHop'];
function kikaCell(o){let clip,t;
 if(o.chewing){clip=o.e<.46?(o.high?(o.longCatch?'highCatch':'shortHop'):'lowCatch'):'chew';t=o.e<.46?o.e/.46:(o.e-.46)/1.54;}
 else if(o.sit>0){clip=o.sit<1?'sitDown':'wag';t=o.sit<1?o.sit:(o.time*1.45)%1;}
 else if(o.turn>.05){clip='turn';t=o.turn;}else if(o.barking){clip='bark';t=(o.time*3)%1;}
 else {clip=o.move<.15?'idle':o.run>.5?'run':'walk';t=clip==='idle'?(o.time*.7)%1:(o.phase/(2*Math.PI))%1;}
 return kikaClips.indexOf(clip)*24+Math.min(23,Math.max(0,Math.floor(t*24)));}
function drawKikaAtlas(o){if(!kikaMotion.naturalWidth)return;const i=kikaCell(o);
 ctx.drawImage(kikaMotion,i%16*192,Math.floor(i/16)*168,192,168,-28,-37,56,42);}
function drawDog(){if(!DOG_ENABLED||!pup)return;const o=dogPose();if(!lowGraphics)prepareKika();
 drawGroundShade(o.x,o.lift,12*o.scale,2.4*o.scale,.58);
 ctx.save();ctx.translate(o.x,ground-o.lift);ctx.scale(o.dir*o.scale,o.scale);
 if(o.chewing&&o.e<.34&&ballArt.naturalWidth){const r=sizes[0]/o.scale*(1-clamp((o.e-.23)/.11,0,1));ctx.globalAlpha=ballOpacity;
   // Live WebGL reports her posed jaw tip; the baked fallback has no jaw
   // transform, so aim at the muzzle instead.
   const lip=o.lip||[21,15],t=clamp((o.e-.155)/.105,0,1),ease=t*t*(3-2*t);
   const x=(pup.biteX-o.x)*o.dir/o.scale*(1-ease)+lip[0]*ease,y=(pup.biteY-ground+o.lift)/o.scale*(1-ease)+lip[1]*ease;ctx.drawImage(ballTile(visibleBallColor({k:0}),0),x-r,y-r,2*r,2*r);ctx.globalAlpha=1;}
 drawKikaAtlas(o);
 ctx.restore();
 if(o.barking){ctx.save();ctx.font='bold italic 8px sans-serif';ctx.textAlign='center';ctx.strokeStyle='#4a322b';ctx.fillStyle='#fff5c0';ctx.lineWidth=1.8;const x=clamp(o.x+o.dir*13,14,W-14);ctx.strokeText('Woof!',x,ground-36);ctx.fillText('Woof!',x,ground-36);ctx.restore();}
}
// Comic balloon stays inside the field even on a narrow deck or at the edge.
function drawDogPraise(){
 if(!DOG_ENABLED)return;
 if(mode!=='clear'||!pup||cheerTime<clearLeadIn)return;
 const v=Math.min(1,(cheerTime-clearLeadIn)/cheerDuration),ease=v*v*(3-2*v);
 const headY=player.feet+(ground-player.feet)*ease-heroHeight*celebrationScale();
 const side=player.x<W/2?1:-1,cx=clamp(player.x+side*48,46,W-46),cy=clamp(headY-12,16,ground-14);
 ctx.save();ctx.translate(cx,cy);ctx.fillStyle='#fff9dd';ctx.strokeStyle='#332c40';ctx.lineWidth=1.65;
 ctx.beginPath();ctx.ellipse(0,0,43,11.5,-.04,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(-side*14,7);ctx.lineTo(clamp(player.x-cx,-31,31),clamp(headY+4-cy,10,22));ctx.lineTo(-side*5,9);ctx.fill();ctx.stroke();
 ctx.fillStyle='#39283d';ctx.font='bold italic 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Good job, Kika!',0,0);ctx.restore();
}

// Compile and warm the shadow/skin program off the stage entrance, before a
// rescue can coincide with a large split. Low uses the same baked model.
