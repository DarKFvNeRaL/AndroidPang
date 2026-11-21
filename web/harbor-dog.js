'use strict';
// Kika, the harbor dog. Visits are rolled against active time with prey,
// never against rendered frames; at 30 seconds rescue overrides the roll. She has no collision with hero, birds or loot.
let pup=null,pupWait=0;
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
function resetDog(){pup=null;pupWait=4+Math.random()*12;}
function advanceDog(dt){
 let nearest=null,dist=Infinity,reachable=null,reachDist=Infinity,tinyCount=0;for(const b of balls){if(b.k!==0)continue;tinyCount++;const d=Math.abs(b.x-(pup?pup.x:W/2));if(d<dist){dist=d;nearest=b;}if(ground-b.y<=kikaReach()&&d<reachDist){reachDist=d;reachable=b;}}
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
 const dx=Math.sign(d)*Math.min(Math.abs(d),dt*162);pup.x+=dx;pup.t+=Math.abs(dx)*.58;
 const lift=reachable?Math.max(0,ground-reachable.y-biteHeight):0;
 // Start farther out for higher prey: roughly three units of horizontal
 // travel per unit of rise, plus the nine units the muzzle reaches forward.
 const inRange=reachable&&(lift>0?Math.abs(reachable.x-pup.x)<=9+Math.max(56,3.2*(ground-reachable.y-27)):Math.abs(reachable.x-(pup.x+pup.dir*7))<=12);
 if(inRange){
   pup.launchX=pup.x;pup.facing=pup.dir;
   if(lift>0)pup.x+=pup.dir*Math.max(0,Math.abs(reachable.x-pup.x)-9);

   pup.biteX=reachable.x;pup.biteY=reachable.y;pup.bite=span;
   pop(balls.indexOf(reachable),false,true);
 }
}
const pupAtlas=document.getElementById('pup-art');
const sitAtlas=document.getElementById('pup-sit');
function sitFrame(t){return t<.4?Math.min(7,Math.floor(t*20)):8+Math.floor((t-.4)*27)%16;}
// A visual-only approach: no new visit, bite, score or simulation movement.
function clearDogPose(t){
 const side=pup.x===player.x?(player.x<W/2?1:-1):Math.sign(pup.x-player.x);
 let target=player.x+side*32;if(target<22||target>W-22)target=player.x-side*32;
 const dx=clamp(target,22,W-22)-pup.x,duration=clamp(Math.abs(dx)/225,.55,2.35);
 const p=Math.min(1,t/duration),travel=p*(2-p),grow=p*p*(3-2*p);
 return {x:pup.x+dx*travel,dir:Math.sign(dx)||pup.dir,side:Math.sign(target-player.x),scale:1+.55*grow,
   phase:pup.t+Math.abs(dx)*travel*.58+t*22,
   sitTime:t-duration};
}
const chompHead=document.getElementById('pup-chomp'),bracedBody=document.getElementById('pup-braced');
const pivotBody=document.getElementById('pup-pivot'),flightBody=document.getElementById('pup-flight');
const dogUnit=1.10**2*46/360;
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
function drawChomp(elapsed,lift,x){
 // Scale and aim around the nape, not the center of the skull. At rest
 // (49,58) in the sprite is on the braced shoulders and the open jaws end
 // at (106,84). Grow just far enough for the lips to meet the tiny ball.
 const u=dogUnit,nx=50*u,ny=-161*u,muzzle=Math.hypot(57,26)*u;
 const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n);};
 const reach=smooth(elapsed/.20)*(1-smooth((elapsed-.36)/1.44));
 const tx=(pup.biteX-x)*pup.dir,ty=pup.biteY-ground+lift;
 const dx=tx-nx,dy=ty-ny;
 // Size for the apex, not for the return trip: no second swell on landing.
 const dist=Math.hypot((pup.biteX-pup.x)*pup.dir-nx,pup.biteY-ground+chompLift(.23)-ny);
 const scale=1+(Math.max(1,(dist-sizes[0]*.56)/muzzle)-1)*reach;
 const angle=(Math.atan2(dy,dx)-Math.atan2(26,57))*reach;
 // Lead with an opening jaw, close rapidly through the catch, then two
 // smaller, diminishing chews. Tongue and lower teeth follow the hinge.
 const gape=elapsed<.23?smooth((elapsed-.015)/.18):elapsed<.36?1-smooth((elapsed-.23)/.13):
   elapsed<.84?.64*Math.sin(Math.PI*(elapsed-.36)/.48)**2:
   elapsed<1.32?.38*Math.sin(Math.PI*(elapsed-.84)/.48)**2:0;
 const f=Math.round(15*gape);
 ctx.save();ctx.translate(x,ground-lift);ctx.scale(pup.dir,1);
 if(pup.biteY<ground-biteHeight&&elapsed<.46&&flightBody.naturalWidth){
   const k=Math.round(15*elapsed/.46);
   ctx.drawImage(flightBody,k%4*312,(k>>2)*276,312,276,-176*u,-251*u,312*u,276*u);
 }else ctx.drawImage(bracedBody,-176*u,-251*u,312*u,276*u);
 // Keep a visual copy at the catch point until the jaws actually close.
 // The prey was scored and removed once, so it cannot also hit the hero.
 if(elapsed<.34&&ballArt.naturalWidth){const r=sizes[0]*(1-smooth((elapsed-.23)/.11));ctx.globalAlpha=ballOpacity;
   ctx.drawImage(ballTile(visibleBallColor({k:0}),0),tx-r,ty-r,2*r,2*r);ctx.globalAlpha=1;}
 ctx.translate(nx,ny);ctx.rotate(angle);ctx.scale(scale,scale);
 ctx.drawImage(chompHead,(f%4)*144,(f>>2)*144,144,144,-49*u,-58*u,144*u,144*u);ctx.restore();
}
function drawDog(){if(!pup||!pupAtlas.naturalWidth)return;
 // If the last tiny ball clears the stage, finish its bite first. The run-in
 // still fits the existing five-second celebration and never delays gameplay.
 const clear=mode==='clear',remaining=pup.bite-(clear?cheerTime:0);
 if(remaining>1e-9&&bracedBody.naturalWidth&&chompHead.naturalWidth){
   const elapsed=pouncePoseTime(chompDuration*(1-remaining/(pup.biteSpan||chompDuration))),lift=chompLift(elapsed),x=pounceX(elapsed);drawGroundShade(x,lift,11,2,.55);drawChomp(elapsed,lift,x);return;
 }
 const approach=clear&&cheerTime>=clearLeadIn?clearDogPose(Math.max(0,cheerTime-Math.max(clearLeadIn,pup.bite))):null;
 const sitting=approach&&approach.sitTime>=0&&sitAtlas.naturalWidth;
 const barking=!approach&&pup.bark>0;
 const f=sitting?sitFrame(approach.sitTime):approach?Math.floor(approach.phase)%32:barking?32+Math.floor((.6-pup.bark)*48)%16:Math.floor(pup.t)%32;
 const x=approach?approach.x:pup.x,zoom=approach?approach.scale:1;
 const turning=!approach&&!barking&&Math.abs(pup.facing??1)<.999&&pivotBody.naturalWidth;
 const dir=turning?(Math.sign(pup.facing)||1):sitting?(Math.sign(player.x-x)||pup.dir):approach?approach.dir:pup.dir;
 drawGroundShade(x,0,11*zoom,2*zoom,.55);ctx.save();ctx.translate(x,ground);ctx.scale(dir*zoom,zoom);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 if(turning){const k=Math.round(8*(1-Math.abs(pup.facing)));
   ctx.drawImage(pivotBody,(k%3)*312,Math.floor(k/3)*276,312,276,-176*dogUnit,-251*dogUnit,312*dogUnit,276*dogUnit);
 }else ctx.drawImage(sitting?sitAtlas:pupAtlas,f%8*312,(f/8|0)*276,312,276,-176*dogUnit,-251*dogUnit,312*dogUnit,276*dogUnit);ctx.restore();
 if(barking){ctx.save();ctx.font='bold italic 8px sans-serif';ctx.textAlign='center';ctx.strokeStyle='#4a322b';ctx.fillStyle='#fff5c0';ctx.lineWidth=1.8;const x=clamp(pup.x+pup.dir*13,14,W-14);ctx.strokeText('Woof!',x,ground-30);ctx.fillText('Woof!',x,ground-30);ctx.restore();}
}

// Comic balloon stays inside the field even on a narrow deck or at the edge.
function drawDogPraise(){
 if(mode!=='clear'||!pup||cheerTime<clearLeadIn)return;
 const v=Math.min(1,(cheerTime-clearLeadIn)/cheerDuration),ease=v*v*(3-2*v);
 const headY=player.feet+(ground-player.feet)*ease-54*(1+.55*ease);
 const side=player.x<W/2?1:-1,cx=clamp(player.x+side*48,46,W-46),cy=clamp(headY-12,16,ground-14);
 ctx.save();ctx.translate(cx,cy);ctx.fillStyle='#fff9dd';ctx.strokeStyle='#332c40';ctx.lineWidth=1.65;
 ctx.beginPath();ctx.ellipse(0,0,43,11.5,-.04,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(-side*14,7);ctx.lineTo(clamp(player.x-cx,-31,31),clamp(headY+4-cy,10,22));ctx.lineTo(-side*5,9);ctx.fill();ctx.stroke();
 ctx.fillStyle='#39283d';ctx.font='bold italic 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Good job, Kika!',0,0);ctx.restore();
}
