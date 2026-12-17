'use strict';
// These foreground gulls affect physics. Unlike the distant scenery birds,
// they must stay visible in low graphics (use one still wing pose there).
let gulls=[],gullTime=0,nextGull=0,feathers=[],gullSlow=0;
let nextHeroGullTouch=0;
const firstGullTime=10,visitTime=8;
// The sprite is painted in a 36x36 square and can bank as it flies. Restore
// the earlier low-dive lane: gull centers may approach the quay to within
// 14 world units, independent of whether the hero is standing or climbing.
const gullPaintRadius=18*Math.SQRT2;
function gullLowestCenter(){return ground-14;}
function resetGulls(){nextHeroGullTouch=0;snacks=[];snackBreaks=[];shotLock=0;gulls=[];feathers=[];gullTime=0;gullSlow=0;nextGull=firstGullTime;}
function gullLimit(){return stage<4?2:stage<7?4:5;}
function deferGull(){nextGull=Math.max(nextGull,gullTime+3+Math.random()*3);}
function advanceGulls(dt){
 gullTime+=dt;
 const floor=gullLowestCenter();
 const limit=Math.min(gullLimit(),1+Math.floor(Math.max(0,gullTime-firstGullTime)/7));
 for(let $i38=0,$a38=gulls,g;$i38<$a38.length&&((g=$a38[$i38]),true);$i38++){
   if(g.scared){ // Alarmed gulls bank up, beat their wings faster and never rebound at the edge.
     g.panic+=dt;g.dx=g.fleeSide*(200+Math.min(1,g.panic)*145);g.vy=-68-36*Math.sin(Math.min(1,g.panic)*Math.PI);
     g.x+=g.dx*dt;g.y=Math.min(floor,g.y+g.vy*dt);g.phase+=24*dt;continue;
   }
   g.steer-=dt;if(g.steer<=0){const dive=Math.random()<.32;
     if(g.age>.4&&g.age<5.5&&Math.random()<.38)g.dx*=-1;
     g.dx=Math.sign(g.dx)*(76+stage*4.25+Math.random()*(24+stage*1.7))*lateStageEase(stage)*worldPace;g.swell=4+Math.random()*15;g.frequency=1+Math.random()*3;
     g.target=Math.min(floor,dive?floor:H*(.15+Math.random()*.59));g.steer=dive?2.4+Math.random():.9+Math.random()*1.6;}
   g.phase+=dt*(g.vy>24?5:11);g.vy+=(clamp((g.target-g.y)*1.4,-88,115)+g.swell*Math.cos(g.age*g.frequency+g.phase*.2)-g.vy)*Math.min(1,dt*2.4);
   g.age+=dt;g.y+=g.vy*dt;
   // Momentum and wave motion can overshoot a target. Turn the dive back up
   // at the hard limit, including on a long simulation tick.
   if(g.y>floor){g.y=floor;g.vy=-Math.max(16,Math.abs(g.vy)*.5);g.target=Math.min(g.target,floor-22);g.steer=Math.min(g.steer,.6);}
   if(g.age<6){g.x+=g.dx*dt;if(g.x<=0||g.x>=W){g.x=clamp(g.x,0,W);g.dx=g.x===0?Math.abs(g.dx):-Math.abs(g.dx);}}
   else{ // Bank toward the nearer edge, arriving offscreen at eight seconds.
     if(g.exitSide===undefined)g.exitSide=g.x<W/2?-1:1;
     const target=g.exitSide<0?-18:W+18;g.dx=(target-g.x)/Math.max(dt,visitTime-g.age+dt);g.x+=dt*g.dx;
   }
   tryGullDrop(g,dt);
 }
 for(let $i39=0,$a39=feathers,f;$i39<$a39.length&&((f=$a39[$i39]),true);$i39++)f.t+=dt;if(feathers.length)retain(feathers,f=>f.t<.55);
 const before=gulls.length;if(before)retain(gulls,g=>g.scared?(g.x>=-18&&g.x<=W+18&&g.y>=-18):g.age<visitTime-1e-9);
 if(gulls.length<before)deferGull();
 if(gullTime>=nextGull&&gulls.length<limit){
   const dir=Math.random()<.5?-1:1,base=Math.min(floor,H*(.13+Math.random()*.60));
   gulls.push({age:0,dropWait:.45+Math.random()*1.4,x:dir>0?0:W,y:base,base,dx:dir*(76+stage*4.25+Math.random()*(24+stage*1.7))*lateStageEase(stage)*worldPace,vy:0,target:base,steer:0,phase:Math.random()*6.28,contacts:new Set()});
   nextGull=gullTime+(2+Math.random()*3)/Math.sqrt(limit);
 }
}
function deflectBalls(){
 for(let $i40=0,$a40=gulls,g;$i40<$a40.length&&((g=$a40[$i40]),true);$i40++){
   if(g.scared)continue;
   for(let $i41=0,$a41=balls,b;$i41<$a41.length&&((b=$a41[$i41]),true);$i41++){
     if(g.contacts.has(b)||gullTime<(b.nextGullTouch||0))continue;
     const x=b.x-g.x,y=b.y-g.y,r=b.r+9;if(world===0?!hexBoxOverlap(b,{left:g.x-9,right:g.x+9,top:g.y-9,bottom:g.y+9}):x*x+y*y>r*r)continue;
     g.contacts.add(b);b.nextGullTouch=gullTime+10;
     b.dx=-b.dx; // Lifetime limit per pair; shared cooldown uses active stage time.
   }
 }
}
function checkGullTouches(){for(let $i42=0,$a42=gulls,g;$i42<$a42.length&&((g=$a42[$i42]),true);$i42++){
 if(g.scared)continue;
 // tweak2: the hazard box is 5% smaller (HERO_HAZARD), same feet line.
 const contact=Math.abs(g.x-player.x)<18*HERO_HAZARD&&g.y+3.75>=player.feet-(heroHeight-4)*HERO_HAZARD&&g.y-3.75<=player.feet;
 if(contact&&!g.hitHero&&gullTime>=nextHeroGullTouch){g.hitHero=true;nextHeroGullTouch=gullTime+10;gullSlow=2;}
}}
const gullAtlas=document.getElementById('gull-atlas');
function scatterGull(i){const [g]=gulls.splice(i,1);deferGull();points(150);dropSourceLoot('gull',g.x,g.y);labels.push({x:g.x,y:g.y,t:.65,text:'+150'});sfx('gull');
 for(let n=0;n<7;n++){const a=n*.898+Math.random()*.3;feathers.push({x:g.x,y:g.y,t:0,a,dx:Math.cos(a)*49+g.dx*.22,dy:Math.sin(a)*37-10});}
}
const gullShadowArt=document.getElementById('gull-shadow-art');
function gullFrame(g){return g.vy>45?6:Math.floor(g.phase*24/(2*Math.PI))%24;}
function drawGullShadows(){if(!gullShadowArt.naturalWidth)return;
 for(let $i43=0,$a43=gulls,g;$i43<$a43.length&&((g=$a43[$i43]),true);$i43++){const altitude=clamp((ground-g.y)/ground,0,1),lod=altitude*4,lo=Math.floor(lod),f=gullFrame(g);
   ctx.save();ctx.translate(g.x+(ground-g.y)*groundSlope(g.x),ground+1+3*altitude);ctx.scale(Math.sign(g.dx)||1,1);
   const w=37+19*altitude,h=10+12*altitude;
   for(let i=lo;i<=Math.min(4,lo+1);i++){const weight=1-Math.abs(lod-i);if(!weight)continue;
     const n=96>>i,top=768*(1-1/2**i);ctx.globalAlpha=(.54-.24*altitude)*weight;
     ctx.drawImage(gullShadowArt,(f%6)*n,top+Math.floor(f/6)*n,n,n,-w/2,-h/2,w,h);}
   ctx.restore();}}
function drawGulls(){for(let $i44=0,$a44=feathers,f;$i44<$a44.length&&((f=$a44[$i44]),true);$i44++){const t=f.t;ctx.save();ctx.translate(f.x+f.dx*t,f.y+f.dy*t+48*t*t);ctx.rotate(f.a+t*4);ctx.globalAlpha=1-t/.55;
 ctx.fillStyle='#f7f4df';ctx.strokeStyle='#677c90';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(-4,0);ctx.quadraticCurveTo(0,-4,5,0);ctx.quadraticCurveTo(0,3,-4,0);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-6,1);ctx.lineTo(3,0);ctx.stroke();ctx.restore();}
 for(let $i45=0,$a45=gulls,g;$i45<$a45.length&&((g=$a45[$i45]),true);$i45++){ctx.save();ctx.translate(g.x,g.y);if(g.scared&&g.panic<.65){ctx.font='bold 10px sans-serif';ctx.fillStyle='#ffe984';ctx.strokeStyle='#482f35';ctx.lineWidth=2;ctx.strokeText('!',4,-8);ctx.fillText('!',4,-8);}
 ctx.scale(Math.sign(g.dx),1);ctx.rotate(Math.atan2(g.vy,Math.abs(g.dx))*.38);const f=gullFrame(g);
 if(gullAtlas.naturalWidth){const n=gullAtlas.naturalWidth/6;ctx.drawImage(gullAtlas,(f%6)*n,Math.floor(f/6)*n,n,n,-18,-18,36,36);if(world===4)drawMoonGullHelmet(ctx);}ctx.restore();}}

// Helmet sits on the head of the existing 24-frame gull atlas. The entire
// bird, including helmet, shares the same bank and horizontal mirror.
function drawMoonGullHelmet(g){
 g.save();const x=6.2,y=-1.7,rx=7.4*.83,ry=6.7*.83;
 // Restrained transparent blue glass leaves the eyes and beak readable.
 const glass=g.createLinearGradient(x-rx,y-ry,x+rx,y+ry);
 glass.addColorStop(0,'rgba(223,246,255,.17)');glass.addColorStop(.48,'rgba(230,247,255,.025)');glass.addColorStop(1,'rgba(111,194,231,.12)');
 g.fillStyle=glass;g.strokeStyle='rgba(210,239,255,.83)';g.lineWidth=.48;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();g.stroke();
 g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=.7;g.lineCap='round';g.beginPath();g.ellipse(x,y,rx-1,ry-1,0,3.75,4.38);g.stroke();
 g.strokeStyle='rgba(133,177,198,.85)';g.lineWidth=.7;g.beginPath();g.arc(x-3.2,y+ry-.8,1.08,.1,1.95);g.stroke();
 g.restore();
}
