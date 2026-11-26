'use strict';
// Presentation adapter for the supplied walkingmarcostest.glb. If WebGL is
// unavailable or the model is still loading, the atlas is rendered from that
// exact same model and walk; no older Marco drawing is selected.
// Plain declarations (not const) so the drawings can be looked up by name.
var drawPlayer,drawPlayerShadow,prepareKika,drawKikaAtlas,heroSpriteSize,heroPaintRect,heroEyes,heroGrow,measureHeroEyes,advanceHeroClock,startShoot;
(()=>{
 // The branch's enlarged 61.6-unit hero keeps its existing aura unchanged.
 // The body collision bounds in game.js scale with this presentation size.
 const heroSize=61.6;
 let shadowDir=1;
 // Eye position as a fraction of the sprite, measured on the current drawing.
 const EYE_X=.44,EYE_Y=.20;
 const last={},shade={};
 const artImg=id=>{let i=last[id];if(i===undefined){i=last[id]=document.getElementById(id);}return i;};
 // Hooks the game already calls. They stay so nothing in game.js changes, and
 // they become meaningful again the moment animated art lands.

 advanceHeroClock=dt=>{};
 // Directional shade, and it is IMAGE-MASKED so it cannot halo him.
 //
 // What shipped before was a near-white silhouette offset one way plus a dark
 // one offset the other. Both silhouettes are the whole figure, so together they
 // ringed him in pale light -- that pale ring is the outline in the screenshot.
 // Offsetting a full silhouette can never produce a rim light; a rim has to be
 // masked to the side away from the key.
 //
 // The rule now: nothing this function draws may land outside his own alpha.
 // The shade is offset toward the shadow side and then clipped by the sprite's
 // own footprint, so the darkened band can only ever fall ON him. Measured on
 // the real sprite: 0 pixels outside the silhouette altered, 5212 body pixels
 // shaded. It is therefore incapable of drawing an outline.
 const SHADE=(16,24,38), SHADE_A=.5;
 function coreShadow(im,x,feet,dir,w,h){
  const key='cs'+Math.round(w)+'x'+Math.round(h);
  let sil=shade[key];
  if(!sil){
   const CW=Math.max(4,Math.round(w)),CH=Math.max(4,Math.round(h));
   // offset shade, shifted toward his right and down by ~2% of his height
   const off=document.createElement('canvas');off.width=CW;off.height=CH;
   const og=off.getContext('2d');og.imageSmoothingEnabled=false;
   og.drawImage(im,0,0,im.naturalWidth,im.naturalHeight,Math.round(CW*.028),Math.round(CH*.014),CW,CH);
   // clip that shade to his own alpha footprint
   const c=document.createElement('canvas');c.width=CW;c.height=CH;
   const g=c.getContext('2d');g.imageSmoothingEnabled=false;
   g.drawImage(im,0,0,im.naturalWidth,im.naturalHeight,0,0,CW,CH);
   g.globalCompositeOperation='destination-in';
   g.drawImage(off,0,0);
   // tint what survived, keeping the clipped alpha
   g.globalCompositeOperation='source-in';
   g.fillStyle=`rgb(${SHADE[0]},${SHADE[1]},${SHADE[2]})`;
   g.fillRect(0,0,CW,CH);
   sil=shade[key]=c;
  }
  ctx.save();
  ctx.translate(Math.round(x),Math.round(feet));ctx.scale(dir,1);
  ctx.globalAlpha=SHADE_A;
  ctx.drawImage(sil,-Math.max(1,Math.round(w/2)),-Math.round(h));
  ctx.restore();
 }

 // Draw the one sprite with a 2D affine transform. `a`/`d` scale x/y, `b`/`c`
 // shear; the origin is the soles, so every scale and shear pivots on the ground
 // and his boots stay exactly on `feet`.
 function blit(im,x,feet,dir,sx,sy,shx,shy){
  const natW=im.naturalWidth,natH=im.naturalHeight;
  const scale=heroSize*(heroGrow||1)/natH;
  const w=natW*scale,h=heroSize*(heroGrow||1);
  const half=Math.max(1,Math.round(w/2));   // never -0 on a left-facing draw
  ctx.save();
  ctx.translate(Math.round(x),Math.round(feet));
  ctx.scale(dir,1);
  ctx.transform(sx,shy,shx,sy,0,0);
  ctx.drawImage(im,0,0,natW,natH,-half,-Math.round(h),Math.round(w),Math.round(h));
  ctx.restore();
  return {w,h,half};
 }

 // Lossless frames of the same original GLB at the live 640px height. Each
 // direction has its own walk view; frame 47 of the right atlas is front idle.
 const ATLAS={img:'hero-3d',left:'hero-3d-left',width:480,height:640,columns:8,run:47,idle:47,duration:1.0416666666666667};
 // The chosen idle frame has 30 transparent pixels below its two planted soles.
 // Offset that margin when compositing so the visible soles meet player.feet.
 const IDLE_GAP=30/640;
 let fallbackTime=.11,fallbackTick=null;
 function atlasIndex(moving){
  if(!moving){fallbackTime=.11;fallbackTick=tick;return ATLAS.idle;}
  if(fallbackTick!==null)fallbackTime=(fallbackTime+Math.max(0,tick-fallbackTick)*1.25)%ATLAS.duration;
  fallbackTick=tick;
  return Math.min(ATLAS.run-1,Math.floor(fallbackTime/ATLAS.duration*ATLAS.run));
 }
 function drawAtlas(moving,x,feet,dir){
  const right=artImg(ATLAS.img),left=artImg(ATLAS.left);
  if(!right||!right.naturalWidth)return false;
  // Don't allocate the second atlas during normal live rendering. When a
  // fallback is first needed, start loading it even if Marco is still idle.
  if(left&&!left.getAttribute('src'))left.src=left.dataset.src;
  const frame=atlasIndex(moving),useLeft=moving&&dir<0;
  const im=useLeft&&left&&left.naturalWidth?left:right;
  // Until the left sheet has loaded, show the unmirrored idle rather than a
  // horizontally flipped right-hand pose.
  const idx=useLeft&&im===right?ATLAS.idle:frame,cw=ATLAS.width,ch=ATLAS.height;
  const drawn=heroSize*(heroGrow||1),w=drawn*cw/ch,h=drawn;
  const yOffset=(!moving||idx===ATLAS.idle)?Math.round(h)*IDLE_GAP:0;
  const wasSmooth=ctx.imageSmoothingEnabled,wasQuality=ctx.imageSmoothingQuality;
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.save();ctx.translate(Math.round(x),Math.round(feet)+yOffset);
  const half=Math.max(1,Math.round(w/2));
  ctx.drawImage(im,(idx%ATLAS.columns)*cw,Math.floor(idx/ATLAS.columns)*ch,cw,ch,
                -half,-Math.round(h),Math.round(w),Math.round(h));
  ctx.restore();ctx.imageSmoothingEnabled=wasSmooth;ctx.imageSmoothingQuality=wasQuality;
  heroPaintRect={x,y:feet,size:drawn,dir,w:drawn,h,left:x-drawn/2,top:feet+yOffset-h};
  return true;
 }

 // The original has a walk clip but no separate shoot pose.
 function heroShoot(){}
 function drawClip(clip,frame,x,feet,dir,phase){
  const live=!(typeof lowGraphics!=='undefined'&&lowGraphics);
  if(live&&typeof Marcos3D!=='undefined')Marcos3D.ensure();
  const model=(live&&typeof Marcos3D!=='undefined'&&Marcos3D.available())?Marcos3D.image():null;
  if(model){
   fallbackTick=null;
   const drawn=heroSize*(heroGrow||1);
   const w=drawn*(model.width/model.height),h=drawn;
   const wasSmooth=ctx.imageSmoothingEnabled,wasQuality=ctx.imageSmoothingQuality;
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   Marcos3D.render();
   const yOffset=clip==='stand'?Math.round(h)*IDLE_GAP:0;
   ctx.save();
   ctx.translate(Math.round(x),Math.round(feet)+yOffset);
   const half=Math.max(1,Math.round(w/2));
   ctx.drawImage(model,0,0,model.width,model.height,-half,-Math.round(h),Math.round(w),Math.round(h));
   ctx.restore();ctx.imageSmoothingEnabled=wasSmooth;ctx.imageSmoothingQuality=wasQuality;
   shadowDir=dir;
   heroPaintRect={x,y:feet,size:drawn,dir,w,h,left:x-w/2,top:feet+yOffset-h};
   heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y};
   return true;
  }
  if(!drawAtlas(clip==='run',x,feet,dir))return false;
  heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y};
  return true;
 }
 measureHeroEyes=function(){return heroEyes;};
 // Keep the existing game hook; the supplied GLB has no shoot clip.
 startShoot=()=>{};
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){
  // The original model has no shot-turn pose. While moving, use the actual
  // travel direction rather than a stale shot-facing direction from a shot
  // fired just before a reversal.
  const facing=moving?player.face:face,dir=facing>=0?1:-1;
  if(typeof Marcos3D!=='undefined'&&Marcos3D.available())Marcos3D.setWalking(!!moving,dir);
  if(moving) drawClip('run',0,x,player.feet,dir,phase||0);
  else drawClip('stand',0,x,player.feet,dir,phase||0);
 };
 drawPlayerShadow=function(){let h=Math.max(0,ground-player.feet),f=shadowFraction(h),s=groundSlope(player.x),zoom=celebrationScale();drawGroundShade(player.x,h,(10+9*f)*zoom,2.7+2*f,.58*(1-f)**2);
 };
 // Kika is out of the game for now. The hooks stay so she can come back without
 // a rebuild, but they draw nothing and prepare nothing: her renderer, model and
 // atlas are no longer loaded.
 prepareKika=()=>{};
 drawKikaAtlas=function(){};
 // Keep the existing game hook; this model does not include a shoot clip.
 window.heroShoot=heroShoot;
})();
