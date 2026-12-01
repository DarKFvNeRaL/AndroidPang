/* Energy visuals follow the same finite ray used for collision. Glows are
   bounded Canvas2D passes rather than a full-screen HDR postprocess. */
'use strict';
// Two beam finishes: the main beam burns Ferrari red, the second beam of a
// twin pickup (the old `gold` slot flag) burns a dark pine green. Every
// layer -- column, helix, cap, muzzle, atmospheric spill, surface light and
// impact flash -- draws from the same palette so each beam reads as one
// coherent light source.
const beamPalettes={
 red:{
  column:[[12,'rgba(255,32,16,.12)'],[7,'rgba(255,74,30,.24)'],[3.4,'rgba(255,146,96,.68)'],[1.25,'rgba(255,250,244,.98)']],
  helix:'rgba(255,215,186,.72)',
  cap:['rgba(255,255,255,.9)','rgba(255,158,114,.55)','rgba(224,30,12,0)'],
  muzzleLink:'rgba(255,126,84,.45)',
  muzzle:['rgba(255,249,244,.95)','rgba(255,164,112,.8)','rgba(224,34,14,0)'],
  stripEdge:'rgba(236,42,20,0)',stripMid:'rgba(255,92,44,.13)',
  ballGlow:['rgba(255,174,132,.54)','rgba(236,56,24,0)'],
  brickEdge:'rgba(245,62,26,0)',brickMid:'rgba(255,184,142,.47)',
  impact:['rgba(255,251,247,.9)','rgba(255,152,100,.65)','rgba(224,34,14,0)'],
  impactSpokes:'#ffcbae',
 },
 pine:{
  column:[[12,'rgba(10,92,52,.14)'],[7,'rgba(22,128,74,.27)'],[3.4,'rgba(86,198,138,.68)'],[1.25,'rgba(240,255,247,.98)']],
  helix:'rgba(192,246,212,.72)',
  cap:['rgba(255,255,255,.9)','rgba(112,212,152,.55)','rgba(10,96,56,0)'],
  muzzleLink:'rgba(92,202,142,.45)',
  muzzle:['rgba(246,255,250,.95)','rgba(132,226,172,.8)','rgba(12,100,58,0)'],
  stripEdge:'rgba(14,104,60,0)',stripMid:'rgba(30,142,86,.13)',
  ballGlow:['rgba(142,232,182,.54)','rgba(16,110,64,0)'],
  brickEdge:'rgba(18,116,66,0)',brickMid:'rgba(152,236,188,.47)',
  impact:['rgba(247,255,251,.9)','rgba(112,222,162,.65)','rgba(14,105,60,0)'],
  impactSpokes:'#bdf2d2',
 },
};
function beamPalette(gold){return gold?beamPalettes.pine:beamPalettes.red;}
function paintEnergyColumn(x,top,bottom,alpha,age,gold){
 if(bottom<=top)return;
 const pal=beamPalette(gold);
 ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
 for(const [width,color] of pal.column){
   ctx.strokeStyle=color;ctx.lineWidth=width;
   ctx.beginPath();ctx.moveTo(x,bottom);ctx.lineTo(x,top);ctx.stroke();
 }
 // A fine, animated helix is a separate visual layer, never a collision path.
 if(!lowGraphics){ctx.strokeStyle=pal.helix;ctx.lineWidth=.7;ctx.beginPath();
   const segments=Math.min(36,Math.ceil((bottom-top)/8));
   for(let i=0;i<=segments;i++){
     const y=bottom-(bottom-top)*i/Math.max(1,segments),dx=2.1*Math.sin(age*13+i*.8);
     if(i===0)ctx.moveTo(x+dx,y);else ctx.lineTo(x+dx,y);
   }ctx.stroke();}
 const cap=ctx.createRadialGradient(x,top,0,x,top,8);
 cap.addColorStop(0,pal.cap[0]);cap.addColorStop(.3,pal.cap[1]);cap.addColorStop(1,pal.cap[2]);
 ctx.fillStyle=cap;ctx.fillRect(x-8,top-8,16,16);ctx.restore();
}
function paintEnergyPath(path,length,alpha,age,gold){
 if(length<=0)return;
 ctx.save();ctx.translate(path.x,path.y);ctx.rotate(Math.atan2(path.dx,-path.dy));
 paintEnergyColumn(0,-length,0,alpha,age,gold);ctx.restore();
}
function drawEnergyShot(s){const path=energyPath(s);paintEnergyPath(path,path.length,1,s.age,s.gold);}
function drawEnergyReel(r){
 const f=Math.min(1,r.age/reelTime),path=energyPath(r);
 paintEnergyPath(path,path.length*(1-f*f),1-f,r.age,r.gold);
}
function drawEnergyMuzzle(){
 for(const s of shots){
   if(s.age>=.12)continue;
   const pal=beamPalette(s.gold),origin=energyPath(s);
   // During the brief raise transition, or on a ladder, a short spark links
   // the visible hand to the fixed launch point without delaying the shot.
   const close=Math.abs(player.x-s.x)<16;
   const hands=close&&heroPaintRect?.hands?.length===2?heroPaintRect.hands:
     [close&&heroPaintRect?.palm?heroPaintRect.palm:origin];
   const fade=1-s.age/.12,r=hands.length===2?4+2*fade:8+3*fade;
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=fade;
   for(const hand of hands){
     if(Math.hypot(hand.x-origin.x,hand.y-origin.y)>1){
       ctx.strokeStyle=pal.muzzleLink;ctx.lineWidth=hands.length===2?1:2;ctx.beginPath();
       ctx.moveTo(hand.x,hand.y);ctx.lineTo(origin.x,origin.y);ctx.stroke();
     }
     const g=ctx.createRadialGradient(hand.x,hand.y,0,hand.x,hand.y,r);
     g.addColorStop(0,pal.muzzle[0]);g.addColorStop(.25,pal.muzzle[1]);
     g.addColorStop(1,pal.muzzle[2]);ctx.fillStyle=g;ctx.fillRect(hand.x-r,hand.y-r,r*2,r*2);
   }
   ctx.restore();
 }
}
function drawEnergySurfaceLight(){
 if(lowGraphics||!shots.length)return;
 ctx.save();ctx.globalCompositeOperation='screen';
 for(const s of shots){
   const pal=beamPalette(s.gold),path=energyPath(s);if(!path.length)continue;
   // The atmospheric strip rotates with the actual beam.
   ctx.save();ctx.translate(path.x,path.y);ctx.rotate(Math.atan2(path.dx,-path.dy));
   let gradient=ctx.createLinearGradient(-22,0,22,0);
   gradient.addColorStop(0,pal.stripEdge);gradient.addColorStop(.5,pal.stripMid);gradient.addColorStop(1,pal.stripEdge);
   ctx.fillStyle=gradient;ctx.fillRect(-22,-path.length,44,path.length);ctx.restore();
   for(const b of balls){
     const near=beamNearest(path,b.x,b.y);
     if((near.x-b.x)**2+(near.y-b.y)**2>(b.r+14)**2)continue;
     ctx.save();ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.clip();
     gradient=ctx.createRadialGradient(near.x,near.y,0,near.x,near.y,b.r+18);
     gradient.addColorStop(0,pal.ballGlow[0]);gradient.addColorStop(1,pal.ballGlow[1]);
     ctx.fillStyle=gradient;ctx.fillRect(b.x-b.r,b.y-b.r,2*b.r,2*b.r);ctx.restore();
   }
   for(const b of bricks){
     const center=b.u*W,w=brickWidth(b),y=b.y-brickHalf,left=center-w/2;
     if(beamBoxDistance(path,left-18,y-18,left+w+18,y+24)===null)continue;
     const near=beamNearest(path,center,y+3),px=-path.dy,py=path.dx;
     ctx.save();ctx.beginPath();ctx.rect(left,y,w,6);ctx.clip();
     gradient=ctx.createLinearGradient(near.x-px*22,near.y-py*22,near.x+px*22,near.y+py*22);
     gradient.addColorStop(0,pal.brickEdge);gradient.addColorStop(.5,pal.brickMid);gradient.addColorStop(1,pal.brickEdge);
     ctx.fillStyle=gradient;ctx.fillRect(left,y,w,6);ctx.restore();
   }
 }
 ctx.restore();
}
function drawEnergyImpact(){
 for(const f of arrowBreaks){const pal=beamPalette(f.gold),p=f.t/breakSpan;ctx.save();ctx.translate(f.x,f.y);
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.max(0,1-p);
   const g=ctx.createRadialGradient(0,0,0,0,0,13+10*p);
   g.addColorStop(0,pal.impact[0]);g.addColorStop(.2,pal.impact[1]);g.addColorStop(1,pal.impact[2]);
   ctx.fillStyle=g;ctx.fillRect(-24,-24,48,48);ctx.strokeStyle=pal.impactSpokes;ctx.lineWidth=1;
   ctx.beginPath();for(let i=0;i<7;i++){const a=i*Math.PI*2/7+f.twist,r=3+p*(11+i*1.5);ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);ctx.lineTo(Math.cos(a)*(r+3),Math.sin(a)*(r+3));}ctx.stroke();ctx.restore();
 }
}
