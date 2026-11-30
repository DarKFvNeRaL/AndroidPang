/* Blue energy replaces the old rope visually; shot slots and collisions still
   use the original game data. The glows are bounded Canvas2D passes rather
   than a full-screen HDR postprocess, for a mobile-friendly first pass. */
'use strict';
function energyBeamBottom(base){return base-(590-111)*heroUnit;}
function paintEnergyColumn(x,top,bottom,alpha,age,gold){
 top=Math.max(-12,top);if(bottom<=top)return;
 ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
 for(const [width,color] of [[12,'rgba(31,117,255,.11)'],[7,'rgba(32,193,255,.24)'],
                              [3.4,'rgba(68,228,255,.68)'],[1.25,'rgba(242,255,255,.98)']]){
   ctx.strokeStyle=gold&&width===7?'rgba(113,224,255,.40)':color;ctx.lineWidth=width;
   ctx.beginPath();ctx.moveTo(x,bottom);ctx.lineTo(x,top);ctx.stroke();
 }
 // A fine, animated helix is a separate visual layer, never a collision path.
 if(!lowGraphics){ctx.strokeStyle='rgba(187,252,255,.72)';ctx.lineWidth=.7;ctx.beginPath();
   const segments=Math.min(36,Math.ceil((bottom-top)/8));
   for(let i=0;i<=segments;i++){
     const y=bottom-(bottom-top)*i/Math.max(1,segments),dx=2.1*Math.sin(age*13+i*.8);
     if(i===0)ctx.moveTo(x+dx,y);else ctx.lineTo(x+dx,y);
   }ctx.stroke();}
 const cap=ctx.createRadialGradient(x,top,0,x,top,8);
 cap.addColorStop(0,'rgba(255,255,255,.9)');cap.addColorStop(.3,'rgba(125,241,255,.55)');cap.addColorStop(1,'rgba(29,139,255,0)');
 ctx.fillStyle=cap;ctx.fillRect(x-8,top-8,16,16);ctx.restore();
}
function drawEnergyShot(s){paintEnergyColumn(s.x,s.tip,energyBeamBottom(s.base),1,s.age,s.gold);}
function drawEnergyReel(r){
 const f=Math.min(1,r.age/reelTime),bottom=energyBeamBottom(r.base);
 paintEnergyColumn(r.x,r.top+(r.base-r.top)*f*f,bottom,1-f,r.age,r.gold);
}
function drawEnergyMuzzle(){
 for(const s of shots){
   if(s.age>=.12)continue;
   const bottom=energyBeamBottom(s.base);
   // A ladder pose keeps its hands on the rungs; a short spark joins the
   // nearest hand to the unchanged vertical collision line for this shot.
   const hand=heroPaintRect?.palm && Math.abs(player.x-s.x)<16 ? heroPaintRect.palm : {x:s.x,y:bottom};
   const fade=1-s.age/.12,r=8+3*fade;
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=fade;
   if(Math.hypot(hand.x-s.x,hand.y-bottom)>1){
     ctx.strokeStyle='rgba(91,216,255,.6)';ctx.lineWidth=2;ctx.beginPath();
     ctx.moveTo(hand.x,hand.y);ctx.lineTo(s.x,bottom);ctx.stroke();
   }
   const g=ctx.createRadialGradient(hand.x,hand.y,0,hand.x,hand.y,r);
   g.addColorStop(0,'rgba(245,255,255,.95)');g.addColorStop(.25,'rgba(117,237,255,.8)');
   g.addColorStop(1,'rgba(30,135,255,0)');ctx.fillStyle=g;ctx.fillRect(hand.x-r,hand.y-r,r*2,r*2);
   ctx.restore();
 }
}
function drawEnergySurfaceLight(){
 if(lowGraphics||!shots.length)return;
 ctx.save();ctx.globalCompositeOperation='screen';
 for(const s of shots){
   const top=Math.max(0,s.tip),bottom=Math.min(H,energyBeamBottom(s.base));if(bottom<=top)continue;
   // Air/scene glow along the beam; a separate, stronger pass is clipped to
   // nearby spheres and bricks, so their surfaces visibly receive blue light.
   let gradient=ctx.createLinearGradient(s.x-22,0,s.x+22,0);
   gradient.addColorStop(0,'rgba(27,137,255,0)');gradient.addColorStop(.5,'rgba(43,176,255,.13)');gradient.addColorStop(1,'rgba(27,137,255,0)');
   ctx.fillStyle=gradient;ctx.fillRect(s.x-22,top,44,bottom-top);
   for(const b of balls){
     if(Math.abs(b.x-s.x)>b.r+14||b.y+b.r<top||b.y-b.r>bottom)continue;
     ctx.save();ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.clip();
     gradient=ctx.createRadialGradient(s.x,Math.max(top,Math.min(bottom,b.y)),0,
                                      s.x,Math.max(top,Math.min(bottom,b.y)),b.r+18);
     gradient.addColorStop(0,'rgba(130,230,255,.54)');gradient.addColorStop(1,'rgba(36,141,255,0)');
     ctx.fillStyle=gradient;ctx.fillRect(b.x-b.r,b.y-b.r,2*b.r,2*b.r);ctx.restore();
   }
   for(const b of bricks){
     const center=b.u*W,w=brickWidth(b),y=b.y-brickHalf;
     if(Math.abs(center-s.x)>w/2+18||y>bottom||y+6<top)continue;
     ctx.save();ctx.beginPath();ctx.rect(center-w/2,y,w,6);ctx.clip();
     gradient=ctx.createLinearGradient(s.x-22,0,s.x+22,0);
     gradient.addColorStop(0,'rgba(33,150,255,0)');gradient.addColorStop(.5,'rgba(138,235,255,.47)');gradient.addColorStop(1,'rgba(33,150,255,0)');
     ctx.fillStyle=gradient;ctx.fillRect(center-w/2,y,w,6);ctx.restore();
   }
 }
 ctx.restore();
}
function drawEnergyImpact(){
 for(const f of arrowBreaks){const p=f.t/breakSpan;ctx.save();ctx.translate(f.x,f.y);
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.max(0,1-p);
   const g=ctx.createRadialGradient(0,0,0,0,0,13+10*p);
   g.addColorStop(0,'rgba(247,255,255,.9)');g.addColorStop(.2,'rgba(104,225,255,.65)');g.addColorStop(1,'rgba(26,133,255,0)');
   ctx.fillStyle=g;ctx.fillRect(-24,-24,48,48);ctx.strokeStyle='#a8efff';ctx.lineWidth=1;
   ctx.beginPath();for(let i=0;i<7;i++){const a=i*Math.PI*2/7+f.twist,r=3+p*(11+i*1.5);ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);ctx.lineTo(Math.cos(a)*(r+3),Math.sin(a)*(r+3));}ctx.stroke();ctx.restore();
 }
}
