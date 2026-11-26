'use strict';
// Presentation adapter for the supplied walkingmarcostest.glb. If WebGL is
// unavailable or the model is still loading, the atlas is rendered from that
// exact same model and walk; no older Marco drawing is selected.
// Plain declarations (not const) so the drawings can be looked up by name.
var drawPlayer,drawPlayerShadow,prepareKika,drawKikaAtlas,heroSpriteSize,heroPaintRect,heroEyes,heroGrow,measureHeroEyes;
(()=>{
 // The branch's enlarged 61.6-unit hero keeps its existing aura unchanged.
 // The body collision bounds in game.js scale with this presentation size.
 const heroSize=61.6;
 // Eye position as a fraction of the sprite, measured on the current drawing.
 const EYE_X=.44,EYE_Y=.20;
 const last={};
 const artImg=id=>{let i=last[id];if(i===undefined){i=last[id]=document.getElementById(id);}return i;};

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

 function drawClip(clip,x,feet,dir){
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
   heroPaintRect={x,y:feet,size:drawn,dir,w,h,left:x-w/2,top:feet+yOffset-h};
   heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y};
   return true;
  }
  if(!drawAtlas(clip==='run',x,feet,dir))return false;
  heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y};
  return true;
 }
 measureHeroEyes=function(){return heroEyes;};
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){
  // The original model has no shot-turn pose. While moving, use the actual
  // travel direction rather than a stale shot-facing direction from a shot
  // fired just before a reversal.
  const facing=moving?player.face:face,dir=facing>=0?1:-1;
  if(typeof Marcos3D!=='undefined'&&Marcos3D.available())Marcos3D.setWalking(!!moving,dir);
  if(moving) drawClip('run',x,player.feet,dir);
  else drawClip('stand',x,player.feet,dir);
 };
 drawPlayerShadow=function(){let h=Math.max(0,ground-player.feet),f=shadowFraction(h),zoom=celebrationScale();drawGroundShade(player.x,h,(10+9*f)*zoom,2.7+2*f,.58*(1-f)**2);
 };
 // Kika is disabled. These hooks still draw/prepare nothing; restoring her
 // gameplay presentation also requires a renderer, not just the spawn switch.
 prepareKika=()=>{};
 drawKikaAtlas=function(){};
})();
