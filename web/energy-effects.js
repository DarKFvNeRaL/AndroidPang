/* Energy visuals follow the same finite ray used for collision. Glows are
   bounded Canvas2D passes rather than a full-screen HDR postprocess. */
'use strict';
// Two beam finishes: the main beam burns Ferrari red, the second beam of a
// twin pickup (the old `gold` slot flag) burns a dark pine green. Every
// layer -- column, helix, cap, muzzle, atmospheric strip, surface light and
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
// The palette stops never change, so every glow below is rasterized once
// into a tiny offscreen sprite and blitted with a transform instead of
// building and filling a fresh CanvasGradient per shot/ball/brick per
// frame. Radial stops are proportional, so a sprite built at the glow's
// full radius and drawn one-to-one paints the same field a live gradient
// would; the animated muzzle and impact scale their fixed-radius sprite
// (stops stay proportional); linear strips are constant along their
// length, so a one-pixel source row scales exactly. Draws go through the
// same globalAlpha and composite op the gradients did.
const beamSprites=new Map();
function beamSprite(key,gold,w,h,build){
 let sprite=beamSprites.get(key);
 if(!sprite){sprite=document.createElement('canvas');sprite.width=w;sprite.height=h;
   build(sprite.getContext('2d'),beamPalette(gold));beamSprites.set(key,sprite);}
 return sprite;
}
// Brick-spill bands must cover the brick's full perpendicular extent at
// the current beam angle; bucket the height so the cache stays bounded.
const brickBandHeights=[8,16,32,64,128,256];
function brickBandSprite(gold,height){
 return beamSprite((gold?'pine:':'red:')+'brick:'+height,gold,44,height,(g,pal)=>{
   const gradient=g.createLinearGradient(0,height/2,44,height/2);
   gradient.addColorStop(0,pal.brickEdge);gradient.addColorStop(.5,pal.brickMid);gradient.addColorStop(1,pal.brickEdge);
   g.fillStyle=gradient;g.fillRect(0,0,44,height);});
}
// Build the fixed sprites during the countdown so the first shot of a
// stage never pays even this small rasterization cost.
function warmBeamSprites(){
 for(const gold of [false,true]){
   const pre=gold?'pine:':'red:';
   beamSprite(pre+'strip',gold,44,1,(g,pal)=>{const gradient=g.createLinearGradient(0,0,44,0);
     gradient.addColorStop(0,pal.stripEdge);gradient.addColorStop(.5,pal.stripMid);gradient.addColorStop(1,pal.stripEdge);
     g.fillStyle=gradient;g.fillRect(0,0,44,1);});
   beamSprite(pre+'cap',gold,16,16,(g,pal)=>{const gradient=g.createRadialGradient(8,8,0,8,8,8);
     gradient.addColorStop(0,pal.cap[0]);gradient.addColorStop(.3,pal.cap[1]);gradient.addColorStop(1,pal.cap[2]);
     g.fillStyle=gradient;g.fillRect(0,0,16,16);});
   beamSprite(pre+'muzzle',gold,24,24,(g,pal)=>{const gradient=g.createRadialGradient(12,12,0,12,12,12);
     gradient.addColorStop(0,pal.muzzle[0]);gradient.addColorStop(.25,pal.muzzle[1]);gradient.addColorStop(1,pal.muzzle[2]);
     g.fillStyle=gradient;g.fillRect(0,0,24,24);});
   beamSprite(pre+'impact',gold,48,48,(g,pal)=>{const gradient=g.createRadialGradient(24,24,0,24,24,24);
     gradient.addColorStop(0,pal.impact[0]);gradient.addColorStop(.2,pal.impact[1]);gradient.addColorStop(1,pal.impact[2]);
     g.fillStyle=gradient;g.fillRect(0,0,48,48);});
   for(const height of brickBandHeights)brickBandSprite(gold,height);
 }
}
function ballGlowSprite(gold,radius){
 // One exact-size sprite per palette and ball tier: a one-to-one blit
 // reproduces the live gradient's rasterization without rescaling.
 const size=Math.max(8,Math.ceil(radius*2)),key=(gold?'pine:':'red:')+'ball:'+size;
 return beamSprite(key,gold,size,size,(g,pal)=>{const c=size/2;
   const gradient=g.createRadialGradient(c,c,0,c,c,radius);
   gradient.addColorStop(0,pal.ballGlow[0]);gradient.addColorStop(1,pal.ballGlow[1]);
   g.fillStyle=gradient;g.fillRect(0,0,size,size);});
}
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
 const cap=beamSprite((gold?'pine:':'red:')+'cap',gold,16,16,(g,pal2)=>{
   const gradient=g.createRadialGradient(8,8,0,8,8,8);
   gradient.addColorStop(0,pal2.cap[0]);gradient.addColorStop(.3,pal2.cap[1]);gradient.addColorStop(1,pal2.cap[2]);
   g.fillStyle=gradient;g.fillRect(0,0,16,16);});
 ctx.drawImage(cap,x-8,top-8);ctx.restore();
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
   const muzzle=beamSprite((s.gold?'pine:':'red:')+'muzzle',s.gold,24,24,(g,pal2)=>{
     const gradient=g.createRadialGradient(12,12,0,12,12,12);
     gradient.addColorStop(0,pal2.muzzle[0]);gradient.addColorStop(.25,pal2.muzzle[1]);gradient.addColorStop(1,pal2.muzzle[2]);
     g.fillStyle=gradient;g.fillRect(0,0,24,24);});
   for(const hand of hands){
     if(Math.hypot(hand.x-origin.x,hand.y-origin.y)>1){
       ctx.strokeStyle=pal.muzzleLink;ctx.lineWidth=hands.length===2?1:2;ctx.beginPath();
       ctx.moveTo(hand.x,hand.y);ctx.lineTo(origin.x,origin.y);ctx.stroke();
     }
     // The sprite is built at radius 12 and scaled to r; the stops stay
     // proportional, so the painted field matches the old live gradient.
     ctx.drawImage(muzzle,hand.x-r,hand.y-r,r*2,r*2);
   }
   ctx.restore();
 }
}
function drawEnergySurfaceLight(){
 if(lowGraphics||!shots.length)return;
 ctx.save();ctx.globalCompositeOperation='screen';
 for(const s of shots){
   const path=energyPath(s);if(!path.length)continue;
   // The atmospheric strip rotates with the actual beam. It is constant
   // across its width, so one source row scales to any length exactly.
   const strip=beamSprite((s.gold?'pine:':'red:')+'strip',s.gold,44,1,(g,pal)=>{
     const gradient=g.createLinearGradient(0,0,44,0);
     gradient.addColorStop(0,pal.stripEdge);gradient.addColorStop(.5,pal.stripMid);gradient.addColorStop(1,pal.stripEdge);
     g.fillStyle=gradient;g.fillRect(0,0,44,1);});
   ctx.save();ctx.translate(path.x,path.y);ctx.rotate(Math.atan2(path.dx,-path.dy));
   ctx.drawImage(strip,-22,-path.length,44,path.length);ctx.restore();
   for(const b of balls){
     const near=beamNearest(path,b.x,b.y);
     if((near.x-b.x)**2+(near.y-b.y)**2>(b.r+14)**2)continue;
     const radius=b.r+18,sprite=ballGlowSprite(s.gold,radius),size=sprite.width;
     ctx.save();ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.clip();
     ctx.drawImage(sprite,near.x-size/2,near.y-size/2);ctx.restore();
   }
   for(const b of bricks){
     const center=b.u*W,w=brickWidth(b),y=b.y-brickHalf,left=center-w/2;
     if(beamBoxDistance(path,left-18,y-18,left+w+18,y+24)===null)continue;
     const near=beamNearest(path,center,y+3),px=-path.dy,py=path.dx;
     // The spill band only has to cover the brick's perpendicular extent
     // at this beam angle; the gradient itself extends infinitely across
     // the clip in the original, transparent past +-22 along the axis.
     const perp=(w/2)*Math.abs(py)+3*Math.abs(px);
     let height=brickBandHeights[brickBandHeights.length-1];
     for(const candidate of brickBandHeights)if(candidate>=perp*2){height=candidate;break;}
     const band=brickBandSprite(s.gold,height);
     ctx.save();ctx.beginPath();ctx.rect(left,y,w,6);ctx.clip();
     ctx.translate(near.x,near.y);ctx.rotate(Math.atan2(py,px));
     ctx.drawImage(band,-22,-height/2,44,height);ctx.restore();
   }
 }
 ctx.restore();
}
function drawEnergyImpact(){
 for(const f of arrowBreaks){const p=f.t/breakSpan;ctx.save();ctx.translate(f.x,f.y);
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.max(0,1-p);
   const radius=13+10*p;
   const sprite=beamSprite((f.gold?'pine:':'red:')+'impact',f.gold,48,48,(g,pal)=>{
     const gradient=g.createRadialGradient(24,24,0,24,24,24);
     gradient.addColorStop(0,pal.impact[0]);gradient.addColorStop(.2,pal.impact[1]);gradient.addColorStop(1,pal.impact[2]);
     g.fillStyle=gradient;g.fillRect(0,0,48,48);});
   // Built at radius 24 (half the box) so scaling to `radius` is exact.
   ctx.drawImage(sprite,-radius,-radius,radius*2,radius*2);
   ctx.strokeStyle=beamPalette(f.gold).impactSpokes;ctx.lineWidth=1;
   ctx.beginPath();for(let i=0;i<7;i++){const a=i*Math.PI*2/7+f.twist,r=3+p*(11+i*1.5);ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);ctx.lineTo(Math.cos(a)*(r+3),Math.sin(a)*(r+3));}ctx.stroke();ctx.restore();
 }
}
