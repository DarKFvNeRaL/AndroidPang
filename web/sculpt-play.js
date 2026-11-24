'use strict';
// Presentation adapter: draws the sculpted hero and Kika, never touching
// collision, score, bite or time state. Live WebGL when available, else the
// baked pose atlas (both at the actor's projected pixel footprint).
// Plain declarations (not const) so the drawings can be looked up by name.
var drawPlayer,drawPlayerShadow,prepareKika,drawKikaAtlas,heroSpriteSize,heroPaintRect;
(()=>{
 const heroSize=55,kikaSize=44*.8;heroSpriteSize=heroSize;
 let yaw=-.66,at=-1,previousStage=-1,shadowDir=1,pace=0;
 const last={};
 function paint(k,o,cell,x,y,size,dir){let g=last[k];if(!g){const tile=document.createElement('canvas');tile.width=tile.height=224;g=last[k]={tile,c:tile.getContext('2d')};}
  const baked=lowGraphics||Sculpt.unavailable();
  // Render to the projected pixel footprint, including the clear close-up.
  // No full-screen FBO: a 1080p viewport needs only a few hundred actor pixels.
  const needed=size*canvas.height/H*(k==='hero'?celebrationScale()*1.42:1.10);
  const side=k==='hero'?(baked?192:needed<=192?192:needed<=320?320:512):224;
  o.samples=side;const key=(baked?'low:'+cell:JSON.stringify(o))+':'+side;
  if(g.key!==key){const source=!baked&&Sculpt.render(k,o),c=g.c;
   if(g.tile.width!==side)g.tile.width=g.tile.height=side;c.clearRect(0,0,side,side);
   const im=source||document.getElementById(k+'-poses');if(!source&&!im.naturalWidth)return false;
   const w=source?side:im.naturalWidth/12,sx=source?0:(cell%12)*w,sy=source?0:Math.floor(cell/12)*w;
   c.drawImage(im,sx,sy,w,w,0,0,side,side);
   if(k==='hero'){
    // Reuse the posed alpha, including the action fingers and loose hair tips.
    c.globalCompositeOperation='source-in';c.fillStyle='#27202a';c.fillRect(0,0,side,side);c.globalCompositeOperation='source-over';
    const mask=g.mask||(g.mask=document.createElement('canvas'));if(mask.width!==side)mask.width=mask.height=side;
    const mc=mask.getContext('2d');mc.clearRect(0,0,side,side);mc.drawImage(g.tile,0,0);const r=side*.0075;
    for(const [dx,dy] of [[-r,0],[r,0],[0,-r],[0,r]])c.drawImage(mask,dx,dy);
    c.drawImage(im,sx,sy,w,w,0,0,side,side);
   }g.key=source||baked?key:null;
  }
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.drawImage(g.tile,-size/2,-size*.945,size,size);ctx.restore();
  // Publish where the hero actually landed, in the caller's coordinate space.
  // The cry overlay needs to sit on his eyes, and deriving that from sprite
  // constants alone broke once the knockout frame applied its own zoom: the
  // tears ended up floating above his hair.
  // Publish the paint rect in world units. draw() sets a uniform
  // canvas.width/W scale on the context, so canvas pixels are world * that
  // factor -- sampling or overlaying in world space is the only space that
  // does not depend on the device.
  if(k==='hero')heroPaintRect={x, y, size, dir};
  return true;
 }
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){
  const o=heroSculptPose(turn,phase*Math.PI/4,moving,speedBoots),climbing=!!player.climb&&!clearScene(),transfer=climbing&&player.climb.transfer;
  // `run` was never set on the live pose, so every run-weighted term in the
  // shader -- the forward lean, the deeper chest pitch, the roll, the shoulder
  // shrug -- quietly multiplied by zero and he ran bolt upright. It now tracks
  // his real gait: a full run on the boots, a strong jog otherwise.
  // Fixing the yaw (a shot, the climb, the pet) is not locomotion, so nothing
  // flips `moving` there; read the live body state instead of the local flag.
  const striding=moving||(mode==='playing'&&player.moving&&!player.falling&&!climbing&&!clearScene());
  o.run=striding?(speedBoots?1:.78):0;
  const now=performance.now(),dt=Math.min(.1,(now-at)/1000);let dir=1,target=face*(moving?-1.14:-.66),row=moving?1:0,frame=sculptBeat(o.phase);
  if(turn>.01){target=face*(-.66-turn*2.36);row=1+Math.max(1,Math.round(turn*4));}
  if(climbing){target=-Math.PI;o.climb=1;o.pose=0;o.arm='climb';row=transfer?7:6;
   // A climb is a locomotion cycle, not a held pose. Without move=1 the shader
   // multiplies the whole leg solve by zero, so the boots cycled in place and
   // never planted. `moving` and a stride phase let each foot catch a rung.
   o.move=transfer?0:1;o.phase=phase*Math.PI/4;if(transfer){const t=transfer.down?1-transfer.t:transfer.t;hatchPose(o,t);dir=-player.climb.side;target=o.yaw;frame=Math.round(t*7);}}
  else if(player.falling&&!clearScene()){target=face*-.4;o.fall=1;o.arm='fall';row=8;o.phase=player.dy*.022;frame=sculptBeat(o.phase);}
  if(victory<0){target*=1+victory;row=13;}
  if(victory>0||pet){dir=pet?(Math.sign(pet.x-x)||pet.side):face;target=pet?petYaw:.12;o.arm=pet?'pet':'peace';o.amount=pet?clamp((pet.sitTime+.28)/.55,0,1):victory;o.move=0;o.pose=0;
   o.phase=pet?Math.max(0,pet.sitTime)*5.3:0;row=pet?(o.amount>=1?11:10):9;frame=row===11?sculptBeat(o.phase):Math.round(7*o.amount);}
  if(at<0||previousStage!==stage){yaw=target;pace=o.move;}
  else if(mode!=='paused'){const delta=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));yaw+=delta*(1-Math.exp(-18*dt));pace+=(o.move-pace)*(1-Math.exp(-15*dt));}at=now;previousStage=stage;
  if(!o.arm)o.move=Math.abs(pace-o.move)<.012?o.move:pace;
  o.yaw=yaw;o.secondary=kick;o.jam=shotLock>0;o.aura=aura;o.sky=channels(stages[stage].sky).map(c=>.79+.21*c/255);o.light=(stages[stage].light[0]-.5)*1.4*dir;
  // Mirroring is only used for the baked views and paired choreography. Live
  // locomotion physically yaws through the reversal; the boots turn with it.
  const baked=lowGraphics||Sculpt.unavailable();if(baked){if(row===1&&Math.abs(Math.sin(yaw))<.46)row=12;if(!pet&&!transfer&&victory<=0)dir=climbing?1:(Math.sin(yaw)>0?-1:1);}
  let bank=row+(speedBoots?14:0);if([1,6,12].includes(row)){const half=sculptBeat(o.phase,16);frame=half>>1;if(half%2)bank=28+(speedBoots?3:0)+(row===1?0:row===12?1:2);}
  shadowDir=dir;paint('hero',o,8*bank+frame,x,player.feet,heroSize,dir);
 };
 drawPlayerShadow=function(){let h=Math.max(0,ground-player.feet),f=shadowFraction(h),s=groundSlope(player.x),zoom=celebrationScale();drawGroundShade(player.x,h,(10+9*f)*zoom,2.7+2*f,.58*(1-f)**2);
  if(!last.hero)return;ctx.save();ctx.translate(player.x+h*s,ground+1+4*f);ctx.transform(shadowDir*zoom,0,-s,-(.16+.10*f)*zoom,0,0);ctx.globalAlpha=.30-.14*f;ctx.drawImage(last.hero.tile,-heroSize/2,-heroSize*.945,heroSize,heroSize);ctx.restore();};
 // Keep the game's own path, catch, bark bubble, ground contact and ball logic.
 // The baseline calls drawKikaAtlas inside its correctly mirrored/lifted transform.
 // The countdown is the only safe place for shader compilation and the first
 // texture upload; both the live drawer and the test harness call this.
 prepareKika=()=>{try{Sculpt.prepare();}catch(e){console.warn('Sculpt prepare',e);}};
 drawKikaAtlas=function(o){let i=kikaCell(o);const cell=Math.floor(i/24)*8+Math.min(7,Math.floor((i%24)/3));paint('kika',kikaSculptPose(o),cell,0,0,kikaSize,1);};
})();
