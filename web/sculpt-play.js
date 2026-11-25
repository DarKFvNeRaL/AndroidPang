'use strict';
// Presentation adapter: draws the sculpted hero and Kika, never touching
// collision, score, bite or time state. Live WebGL when available, else the
// baked pose atlas (both at the actor's projected pixel footprint).
// Plain declarations (not const) so the drawings can be looked up by name.
var drawPlayer,drawPlayerShadow,prepareKika,drawKikaAtlas,heroSpriteSize,heroPaintRect,heroEyes,heroGrow,measureHeroEyes;
(()=>{
 // 10% bigger than the shipped 55, per the player's request. The hitbox in
 // game.js grew with it so the silhouette and the collision box still agree.
 // 6% bigger than the shipped 60.5; the hitbox in game.js grew with it.
 const heroSize=64.1,kikaSize=44*.8;heroSpriteSize=heroSize;
 // Measured against the idle sculpt in the running game: at 1.0 the drawn
 // frames stood 317px tall next to his 286px, so switching into the run popped
 // him up 11%. 286/317 = 0.902 matches the two heights exactly.
 const runArtScale=1.0;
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
  // The crying animation grows him the way a stage clear does. Sizing happens
  // here, in the painter, so the published paint rect stays truthful.
  // Growth belongs to the game-over frame only. Reading the flag unconditionally
  // left him 30% oversized for every later stage.
  const grow=k==='hero'&&mode==='knockout'?(heroGrow||1):1,drawn=size*grow;
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.drawImage(g.tile,-drawn/2,-drawn*.945,drawn,drawn);ctx.restore();
  // Publish where the hero actually landed, in the caller's coordinate space.
  // The cry overlay needs to sit on his eyes, and deriving that from sprite
  // constants alone broke once the knockout frame applied its own zoom: the
  // tears ended up floating above his hair.
  // Publish the paint rect in world units. draw() sets a uniform
  // canvas.width/W scale on the context, so canvas pixels are world * that
  // factor -- sampling or overlaying in world space is the only space that
  // does not depend on the device.
  if(k==='hero')heroPaintRect={x, y, size:drawn, dir};
  // Scanning for the eyes costs a 512px readback, so it is NOT done per paint:
  // the pose key changes every frame and that alone dropped play to 1 FPS.
  // The crying overlay asks for the eye position once, when it needs it.
  if(k==='hero'){heroFace={tile:g.tile,side:g.tile.width,key:g.key||key};heroEyes=null;eyeKey='';}
  return true;
 }
 // Locate the eyes in the posed tile. A fixed fraction of the sprite height was
 // always wrong in some pose -- the weeping frame tilts his head -- and a colour
 // search for the iris caught the blue jacket instead. So find the patch of lit
 // face skin (warm and bright) in the head band and place the eyes at the
 // measured offsets inside it: 30% and 70% across, a quarter down.
 let eyeKey='',heroFace=null;
 function measureEyes(tile,key,side){
  if(eyeKey===key||!tile.getContext)return;
  const g=tile.getContext('2d',{willReadFrequently:true});if(!g)return;
  let data;try{data=g.getImageData(0,0,side,side).data;}catch(e){return;}
  // Collect the lit face pixels, then take the band nearest the top of the
  // face: a bounding box over all of them also catches the hand and collar and
  // pushed the eyes down onto his chin.
  const pts=[];
  for(let y=Math.floor(side*.10);y<side*.40;y++)for(let x=0;x<side;x++){
    const i=(y*side+x)*4;if(data[i+3]<210)continue;
    const r=data[i],gg=data[i+1],b=data[i+2];
    if(r<155||r<b+28||gg<115||r-gg<20||gg-b<10)continue;
    pts.push([x,y]);
  }
  eyeKey=key;
  if(pts.length<20){heroEyes=null;return;}
  pts.sort((a,b)=>a[1]-b[1]);
  const y0=pts[0][1],band=pts.filter(q=>q[1]<y0+Math.max(4,side*.05));
  const xs=band.map(q=>q[0]),ys=band.map(q=>q[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),yy=(ys.reduce((a,b)=>a+b,0)/ys.length);
  if(x1-x0<3){heroEyes=null;return;}
  heroEyes={l:(x0+(x1-x0)*.26)/side,r:(x0+(x1-x0)*.74)/side,y:yy/side};
 }
 // Called once by the crying overlay, not once per frame.
 measureHeroEyes=function(){const f=heroFace;if(!f)return null;
  if(eyeKey!==f.key)measureEyes(f.tile,f.key,f.side);
  return heroEyes;};
 // Marco's run is drawn from the reference sheet itself: eight hand-drawn
 // frames of him carrying the launcher, at the size he occupies on screen. The
 // 3D pose remains the source for every other state -- idle, firing, climbing,
 // falling, victory, petting -- so nothing else changes.
 const runArt=document.getElementById('marco-run');
 function paintRun(x,y,size,dir,phase){
  if(!runArt||!runArt.naturalWidth)return false;
  const n=8,cw=runArt.naturalWidth/n,ch=runArt.naturalHeight;
  const f=((Math.floor(phase)%n)+n)%n;
  const drawn=size*runArtScale;
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
  // The run frames carry their own sole line at the bottom of the cell, so the
  // sprite is anchored at y=0 (his feet) rather than the sculpt's -0.945 offset.
  ctx.drawImage(runArt,f*cw,0,cw,ch,-drawn*cw/ch/2,-drawn,drawn*cw/ch,drawn);
  ctx.restore();
  heroPaintRect={x,y,size:drawn,dir};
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
  const now=performance.now(),dt=Math.min(.1,(now-at)/1000);let dir=1,target=face*(moving?-1.14:-.66),row=moving?1:0,frame=sculptBeat(o.phase,16);
  if(turn>.01){target=face*(-.66-turn*2.36);row=1+Math.max(1,Math.round(turn*4));}
  if(climbing){target=-Math.PI;o.climb=1;o.pose=0;o.arm='climb';row=transfer?7:6;
   // A climb is a locomotion cycle, not a held pose. Without move=1 the shader
   // multiplies the whole leg solve by zero, so the boots cycled in place and
   // never planted. `moving` and a stride phase let each foot catch a rung.
   o.move=transfer?0:1;o.phase=phase*Math.PI/4;if(transfer){const t=transfer.down?1-transfer.t:transfer.t;hatchPose(o,t);dir=-player.climb.side;target=o.yaw;frame=Math.round(t*15);}}
  else if(player.falling&&!clearScene()){target=face*-.4;o.fall=1;o.arm='fall';row=8;o.phase=player.dy*.022;frame=sculptBeat(o.phase,16);}
  if(victory<0){target*=1+victory;row=13;}
  if(victory>0||pet){dir=pet?(Math.sign(pet.x-x)||pet.side):face;target=pet?petYaw:.12;o.arm=pet?'pet':'peace';
   // Hand height follows her crown, which rises with her growth and drops as
   // she sits. Petting a fixed height put his palm on her muzzle at full size.
   if(pet)o.petWristY=pet.yWrist??.120;o.amount=pet?clamp((pet.sitTime+.28)/.55,0,1):victory;o.move=0;o.pose=0;
   o.phase=pet?Math.max(0,pet.sitTime)*5.3:0;row=pet?(o.amount>=1?11:10):9;frame=row===11?sculptBeat(o.phase,16):Math.round(15*o.amount);}
  if(at<0||previousStage!==stage){yaw=target;pace=o.move;}
  else if(mode!=='paused'){const delta=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));yaw+=delta*(1-Math.exp(-18*dt));pace+=(o.move-pace)*(1-Math.exp(-15*dt));}at=now;previousStage=stage;
  if(!o.arm)o.move=Math.abs(pace-o.move)<.012?o.move:pace;
  o.yaw=yaw;o.secondary=kick;o.jam=shotLock>0;o.aura=aura;o.sky=channels(stages[stage].sky).map(c=>.79+.21*c/255);o.light=(stages[stage].light[0]-.5)*1.4*dir;
  // Mirroring is only used for the baked views and paired choreography. Live
  // locomotion physically yaws through the reversal; the boots turn with it.
  const baked=lowGraphics||Sculpt.unavailable();if(baked){if(row===1&&Math.abs(Math.sin(yaw))<.46)row=12;if(!pet&&!transfer&&victory<=0)dir=climbing?1:(Math.sin(yaw)>0?-1:1);}
  let bank=row+(speedBoots?14:0);if([1,6,12].includes(row)){const step=sculptBeat(o.phase,16);if(step%2)bank=28+(speedBoots?3:0)+(row===1?0:row===12?1:2);frame=step;}
  shadowDir=dir;
  // Running with the launcher follows the drawn sheet; every other state keeps
  // the sculpted pose. `row===1` is exactly the run cycle.
  if(row===1&&!o.arm&&victory<=0&&!climbing&&Math.abs(o.move)>0.05&&paintRun(x,player.feet,heroSize,dir,o.phase*4/Math.PI))return;
  paint('hero',o,16*bank+frame,x,player.feet,heroSize,dir);
 };
 drawPlayerShadow=function(){let h=Math.max(0,ground-player.feet),f=shadowFraction(h),s=groundSlope(player.x),zoom=celebrationScale();drawGroundShade(player.x,h,(10+9*f)*zoom,2.7+2*f,.58*(1-f)**2);
  if(!last.hero)return;ctx.save();ctx.translate(player.x+h*s,ground+1+4*f);ctx.transform(shadowDir*zoom,0,-s,-(.16+.10*f)*zoom,0,0);ctx.globalAlpha=.30-.14*f;ctx.drawImage(last.hero.tile,-heroSize/2,-heroSize*.945,heroSize,heroSize);ctx.restore();};
 // Keep the game's own path, catch, bark bubble, ground contact and ball logic.
 // The baseline calls drawKikaAtlas inside its correctly mirrored/lifted transform.
 // The countdown is the only safe place for shader compilation and the first
 // texture upload; both the live drawer and the test harness call this.
 prepareKika=()=>{try{Sculpt.prepare();}catch(e){console.warn('Sculpt prepare',e);}};
 // 16 baked cells per clip row, so a 24-frame clip resolves a cell every 1.5
 // frames instead of every third one -- the run no longer steps.
 drawKikaAtlas=function(o){let i=kikaCell(o);const cell=Math.floor(i/24)*16+Math.min(15,Math.floor((i%24)*2/3));paint('kika',kikaSculptPose(o),cell,0,0,kikaSize,1);};
})();
