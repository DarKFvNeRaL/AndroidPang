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
 // The sheet specifies 24 frames played at 24 FPS, and this sheet really does
 // contain 24 distinct drawings per clip, so the two agree: a 1.00s cycle.
 const FPS=24,FRAMES=24;
 const CELLS={
  idle:  {w:100,h:155,sole:145},
  run:   {w:135,h:161,sole:151},
  shoot: {w:109,h:155,sole:145},
 };
 const COLS=6;
 // Eye position as a fraction of the cell, measured on the idle sheet.
 const EYE_X=.425,EYE_Y=.506;
 // How long the shoot rotation owns the screen. The sheet's clip is a 1.00s
 // rotation, so the sequence runs for that long and restarts on each shot.
 const SHOOT_SECONDS=1.0;
 let clock=0,shootLeft=0;
 const last={};
 const artImg=id=>{let i=last[id];if(i===undefined){i=last[id]=document.getElementById(id);}return i;};
 startShoot=()=>{shootLeft=SHOOT_SECONDS;};
 advanceHeroClock=dt=>{
  if(mode==='paused')return;
  clock=(clock+dt)%4;
  if(shootLeft>0)shootLeft=Math.max(0,shootLeft-dt);
 };
 // One clip frame, drawn with the soles exactly on `feet`. Each cell holds a
 // 7px pad under the shoes, so the cell is scaled to `drawn` body height and
 // then shifted down by the pad -- that keeps his feet planted and the aura,
 // shadow and tears all tracking the same point they did before.
 function drawClip(clip,frame,x,feet,dir){
  const im=artImg('hero-'+clip);if(!im||!im.naturalWidth)return false;
  const c=CELLS[clip];
  const drawn=heroSize*(heroGrow||1);
  const scale=drawn/(c.h-7);
  const w=c.w*scale,h=c.h*scale;
  const col=frame%COLS,row=Math.floor(frame/COLS);
  ctx.save();ctx.translate(x,feet);ctx.scale(dir,1);
  ctx.drawImage(im,col*c.w,row*c.h,c.w,c.h,-w/2,-h+7*scale,w,h);
  ctx.restore();
  shadowDir=dir;
  heroPaintRect={x,y:feet,size:drawn,dir,w,h,left:x-w/2,top:feet-h+7*scale};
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
   const frame=Math.min(FRAMES-1,Math.floor(t*FRAMES));
   drawClip('shoot',frame,x,player.feet,dir);
   return;
  }
  const frame=Math.floor(clock*FPS)%FRAMES;
  drawClip(striding?'run':'idle',frame,x,player.feet,dir);
 };
 drawPlayerShadow=function(){let h=Math.max(0,ground-player.feet),f=shadowFraction(h),s=groundSlope(player.x),zoom=celebrationScale();drawGroundShade(player.x,h,(10+9*f)*zoom,2.7+2*f,.58*(1-f)**2);
 };
 // Kika is out of the game for now. The hooks stay so she can come back without
 // a rebuild, but they draw nothing and prepare nothing: her renderer, model and
 // atlas are no longer loaded.
 prepareKika=()=>{};
 drawKikaAtlas=function(){};
})();
