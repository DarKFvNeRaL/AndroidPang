'use strict';
// Presentation adapter for Marco. He is drawn from the hand-drawn reference
// sheet: 24-frame idle (front), 24-frame run (side, mirrored for the left) and a
// 24-frame shoot-up rotation. Those three clips are the ONLY animations.
// Every other game state falls back to idle (running frames while moving).
// Kika is out of the game for now; her hooks are no-ops at the bottom.
// Plain declarations (not const) so the drawings can be looked up by name.
var drawPlayer,drawPlayerShadow,prepareKika,drawKikaAtlas,heroSpriteSize,heroPaintRect,heroEyes,heroGrow,measureHeroEyes,advanceHeroClock,startShoot;
(()=>{
 // 10% smaller than the previous build, per the player's request; the hitbox in
 // game.js was reduced by the same 10% so the silhouette and the collision box
 // still agree.
 const heroSize=57.7;
 let shadowDir=1;
 // The sheet's own numbers (24 frames, 24 FPS) described the reference reel,
 // not the game: at 24 px he is 58 tall on a 720-tall field, so a 1 s cycle read
 // as a blur and the animation was over before the eye caught it. The drawings
 // are the same; they are just given room to be seen.
 // The strips do not all hold the same number of drawings: the settings panel on
 // the reference sheet covers the 12th drawing of the run and idle rows, so those
 // two carry 22 and only the shoot strip carries 24. The counts come from what
 // the builder wrote rather than being assumed, or the last frames would be blank.
 const ART=window.HERO_ART||{clips:{}};
 const FRAMES={};
 for(const k of ['idle','run','shoot'])FRAMES[k]=(ART.clips[k]&&ART.clips[k].frames)||24;
 const IDLE_FPS=6,RUN_FPS=12,SHOOT_FPS=12;
 const SHOOT_SECONDS=1.6;   // a shot owns the pose for the full shoot rotation
 const CELLS={
  idle:  {w:62,h:70,sole:65},
  run:   {w:76,h:71,sole:66},
  shoot: {w:66,h:97,sole:92},
 };
 const COLS=6;
 // Eye position as a fraction of the cell, measured on the idle sheet.
 const EYE_X=.425,EYE_Y=.506;
 let clock=0,shootLeft=0;
 const last={};
 const artImg=id=>{let i=last[id];if(i===undefined){i=last[id]=document.getElementById(id);}return i;};
 startShoot=()=>{shootLeft=SHOOT_SECONDS;};
 advanceHeroClock=dt=>{
  if(mode==='paused')return;
  clock=(clock+dt)%4;
  if(shootLeft>0)shootLeft=Math.max(0,shootLeft-dt);
 };
 // One clip frame, drawn with the soles exactly on `feet`. The builder reports
 // which row of the cell the soles sit on, so he is hung from that row rather
 // than from the cell's bottom edge -- hanging him from the edge put his ankles
 // under the quay.
 function drawClip(clip,frame,x,feet,dir){
  const im=artImg('hero-'+clip);if(!im||!im.naturalWidth)return false;
  const c=CELLS[clip];
  const drawn=heroSize*(heroGrow||1);
  // Scale so the figure is exactly `drawn` tall, measuring from his hairline to
  // the sole row the atlas reports -- not to the cell edge, which has padding
  // under the shoes and is what buried him in the quay.
  const scale=drawn/(c.sole-4);
  const w=c.w*scale,h=c.h*scale;
  const col=frame%COLS,row=Math.floor(frame/COLS);
  // Pixel art: no smoothing, and land him on whole pixels so he never shimmers
  // between two rasterisations as he walks.
  const wasSmooth=ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled=false;
  ctx.save();
  ctx.translate(Math.round(x),Math.round(feet));ctx.scale(dir,1);
  const half=Math.max(1,Math.round(w/2));   // never -0 on a left-facing draw
  ctx.drawImage(im,col*c.w,row*c.h,c.w,c.h,-half,-Math.round(c.sole*scale),Math.round(w),Math.round(h));
  ctx.restore();
  ctx.imageSmoothingEnabled=wasSmooth;
  shadowDir=dir;
  heroPaintRect={x,y:feet,size:drawn,dir,w,h,left:x-w/2,top:feet-c.sole*scale};
  // His eye inside a cell, measured off the idle atlas rather than guessed:
  // the previous value came from the old sculpt and would have hung the
  // game-over tears on his hair.
  heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y};
  return true;
 }
 measureHeroEyes=function(){return heroEyes;};
 // The three clips that exist, and nothing else. Shooting takes priority over
 // everything; otherwise movement picks the run, everything else idles.
 // `shootTrigger` is poked by game.js when a shot is fired, which starts the
 // rotation; it plays through even after the arrow has already left.
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){
  const climbing=!!player.climb&&!clearScene();
  const striding=moving||(mode==='playing'&&player.moving&&!player.falling&&!climbing&&!clearScene());
  const dir=face>=0?1:-1;
  if(shootLeft>0){
   const t=1-shootLeft/SHOOT_SECONDS;
   const frame=Math.min(FRAMES.shoot-1,Math.floor(t*FRAMES.shoot));
   drawClip('shoot',frame,x,player.feet,dir);
   return;
  }
  const clip=striding?'run':'idle';
  const frame=Math.floor(clock*(striding?RUN_FPS:IDLE_FPS))%FRAMES[clip];
  drawClip(clip,frame,x,player.feet,dir);
 };
 drawPlayerShadow=function(){let h=Math.max(0,ground-player.feet),f=shadowFraction(h),s=groundSlope(player.x),zoom=celebrationScale();drawGroundShade(player.x,h,(10+9*f)*zoom,2.7+2*f,.58*(1-f)**2);
 };
 // Kika is out of the game for now. The hooks stay so she can come back without
 // a rebuild, but they draw nothing and prepare nothing: her renderer, model and
 // atlas are no longer loaded.
 prepareKika=()=>{};
 drawKikaAtlas=function(){};
})();
