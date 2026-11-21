'use strict';
// The reference dog. Visits are rolled against active time with prey,
// never against rendered frames; at 30 seconds rescue overrides the roll. It has no collision with hero, birds or loot.
let pup=null,pupWait=0;
const chompDuration=2;
// One bark per visit, on the first encounter. Each scared gull rolls for a heart once, without awarding kill points.
function barkAtGulls(){
 if(pup.barked)return;const nearby=gulls.filter(g=>!g.scared).sort((a,b)=>Math.abs(a.x-pup.x)-Math.abs(b.x-pup.x));
 if(!nearby.length)return;pup.barked=true;pup.bark=.6;sfx('bark');
 for(const g of nearby.slice(0,2)){dropSourceLoot('gull',g.x,g.y);g.scared=true;g.panic=0;g.fleeSide=g.x<W/2?-1:1;}
}
function resetDog(){pup=null;pupWait=4+Math.random()*12;}
function advanceDog(dt){
 let nearest=null,dist=Infinity,tinyCount=0;for(const b of balls){if(b.k!==0)continue;tinyCount++;const d=Math.abs(b.x-(pup?pup.x:W/2));if(d<dist){dist=d;nearest=b;}}
 const rescue=time<=30||tinyCount>=12;
 if(!pup&&!rescue&&(stage<5||!nearest))return;
 if(!pup){if(!rescue){pupWait-=dt;if(pupWait>0)return;pupWait=4+Math.random()*8;if(Math.random()>=.42)return;}
   const dir=Math.random()<.5?1:-1;pup={x:dir>0?0:W,dir,t:0,age:0,bite:0,biteX:0,biteY:0,bark:0,barked:false};}
 pup.bark=Math.max(0,pup.bark-dt);barkAtGulls();pup.age+=dt;
 // Plant the paws for the entire gag. Its one active-time clock controls
 // both the visible recoil and eligibility for another bite.
 pup.bite=Math.max(0,pup.bite-dt);if(pup.bite>1e-9)return;
 const d=(nearest?nearest.x:clamp(player.x-24,15,W-15))-pup.x;
 if(Math.abs(d)>2)pup.dir=Math.sign(d);const dx=Math.sign(d)*Math.min(Math.abs(d),dt*162);pup.x+=dx;pup.t+=Math.abs(dx)*.58;
 if(nearest&&Math.abs(nearest.x-(pup.x+pup.dir*7))<=12){
   pup.biteX=nearest.x;pup.biteY=nearest.y;pup.biteColor=visibleBallColor(nearest);pup.bite=chompDuration;
   pop(balls.indexOf(nearest),false,true);
 }
}
const pupAtlas=document.getElementById('pup-art');
const sitAtlas=document.getElementById('pup-sit');
function sitFrame(t){return lowGraphics?8:t<.4?Math.min(7,Math.floor(t*20)):8+Math.floor((t-.4)*27)%16;}
// A visual-only approach: no new visit, bite, score or simulation movement.
function clearDogPose(t){
 const side=pup.x===player.x?(player.x<W/2?1:-1):Math.sign(pup.x-player.x);
 let target=player.x+side*32;if(target<22||target>W-22)target=player.x-side*32;
 const dx=clamp(target,22,W-22)-pup.x,duration=clamp(Math.abs(dx)/225,.55,2.35);
 const p=Math.min(1,t/duration),travel=p*(2-p),grow=p*p*(3-2*p);
 return {x:pup.x+dx*travel,dir:Math.sign(dx)||pup.dir,scale:1+.55*grow,
   phase:pup.t+Math.abs(dx)*travel*.58+t*22,
   sitTime:t-duration};
}
const chompHead=document.getElementById('pup-chomp'),bracedBody=document.getElementById('pup-braced');
const dogUnit=46/360;
function drawChomp(elapsed){
 const u=dogUnit,nx=49*u,ny=-148*u;
 const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n);};
 // Spring toward the captured world position, snap shut, do two smaller
 // chews on the way back, then settle out of the mask at the original neck.
 const reach=smooth(elapsed/.20)*(1-smooth((elapsed-.36)/.69));
 const grow=smooth(elapsed/.16)*(1-smooth((elapsed-1.45)/.55)),scale=1+grow;
 const tx=(pup.biteX-pup.x)*pup.dir,ty=pup.biteY-ground;
 const angle=clamp(Math.atan2(ty-ny,Math.max(3,tx-nx)),-1.40,.24)*reach;
 const hx=nx+(tx-Math.cos(angle)*scale*8-nx)*reach;
 const hy=ny+(Math.min(-10,ty-Math.sin(angle)*scale*8)-ny)*reach;
 const gape=elapsed<.23?smooth(elapsed/.14):elapsed<.35?1-smooth((elapsed-.23)/.12):
   elapsed<1.48?.68*Math.sin(Math.PI*clamp((elapsed-.40)/1.08,0,1)*2)**2:0;
 const f=Math.round(7*gape);
 ctx.save();ctx.translate(pup.x,ground);ctx.scale(pup.dir,1);
 ctx.drawImage(bracedBody,-152*u,-251*u,288*u,276*u);
 // A tapered, two-tone elastic neck joins the unmoving shoulders to the
 // transformed skull. No runtime filters, temporary surfaces or readbacks.
 ctx.lineCap='round';ctx.lineWidth=5.8;ctx.strokeStyle='#916539';ctx.beginPath();ctx.moveTo(nx-1,ny+2);ctx.quadraticCurveTo(nx-2,(ny+hy)/2,hx,hy);ctx.stroke();
 ctx.lineWidth=2.2;ctx.strokeStyle='#d3a56a';ctx.stroke();
 // Keep a visual copy at the catch point until the jaws actually close.
 // The prey was scored and removed once, so it cannot also hit the hero.
 if(elapsed<.34&&ballArt.naturalWidth){const r=sizes[0]*(1-smooth((elapsed-.20)/.14));
   ctx.drawImage(ballTile(pup.biteColor),tx-r,ty-r,2*r,2*r);}
 ctx.translate(hx,hy);ctx.rotate(angle);ctx.scale(scale,scale);
 ctx.drawImage(chompHead,(f%4)*144,(f>>2)*144,144,144,-48*u,-71*u,144*u,144*u);ctx.restore();
}
function drawDog(){if(!pup||!pupAtlas.naturalWidth)return;
 // If the last tiny ball clears the stage, finish its bite first. The run-in
 // still fits the existing five-second celebration and never delays gameplay.
 const clear=mode==='clear',remaining=pup.bite-(clear?cheerTime:0);
 if(remaining>1e-9&&bracedBody.naturalWidth&&chompHead.naturalWidth){
   drawGroundShade(pup.x,0,11,2,.55);drawChomp(chompDuration-remaining);return;
 }
 const approach=clear?clearDogPose(Math.max(0,cheerTime-pup.bite)):null;
 const sitting=approach&&approach.sitTime>=0&&sitAtlas.naturalWidth;
 const barking=!approach&&pup.bark>0;
 const f=sitting?sitFrame(approach.sitTime):approach?Math.floor(approach.phase)%32:lowGraphics?0:barking?32+Math.floor((.6-pup.bark)*48)%16:Math.floor(pup.t)%32;
 const x=approach?approach.x:pup.x,zoom=approach?approach.scale:1;
 const dir=sitting?(Math.sign(player.x-x)||pup.dir):approach?approach.dir:pup.dir;
 drawGroundShade(x,0,11*zoom,2*zoom,.55);ctx.save();ctx.translate(x,ground);ctx.scale(dir*zoom,zoom);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(sitting?sitAtlas:pupAtlas,f%8*288,(f/8|0)*276,288,276,-152*dogUnit,-251*dogUnit,288*dogUnit,276*dogUnit);ctx.restore();
 if(barking){ctx.save();ctx.font='bold italic 8px sans-serif';ctx.textAlign='center';ctx.strokeStyle='#4a322b';ctx.fillStyle='#fff5c0';ctx.lineWidth=1.8;const x=clamp(pup.x+pup.dir*13,14,W-14);ctx.strokeText('Woof!',x,ground-30);ctx.fillText('Woof!',x,ground-30);ctx.restore();}
}

// Comic balloon stays inside the field even on a narrow deck or at the edge.
function drawDogPraise(){
 if(mode!=='clear'||!pup)return;
 const headY=player.feet-(lowGraphics?53:54*(1+.55*Math.min(1,cheerTime/cheerDuration)));
 const side=player.x<W/2?1:-1,cx=clamp(player.x+side*34,33,W-33),cy=clamp(headY-12,16,ground-14);
 ctx.save();ctx.translate(cx,cy);ctx.fillStyle='#fff9dd';ctx.strokeStyle='#332c40';ctx.lineWidth=1.65;
 ctx.beginPath();ctx.ellipse(0,0,30,10.5,-.04,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(-side*14,7);ctx.lineTo(clamp(player.x-cx,-31,31),clamp(headY+4-cy,10,22));ctx.lineTo(-side*5,9);ctx.fill();ctx.stroke();
 ctx.fillStyle='#39283d';ctx.font='bold italic 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Good boy!',0,0);ctx.restore();
}
