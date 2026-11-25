'use strict';
// Presentation adapter for Marco. He is drawn from the hand-drawn reference
// sheet: 24-frame idle (front), 24-frame run (side, mirrored for the left) and a
// 24-frame shoot-up rotation. Those three clips are the ONLY animations.
// Every other game state falls back to idle (running frames while moving).
// Kika is out of the game for now; her hooks are no-ops at the bottom.
// Plain declarations (not const) so the drawings can be looked up by name.
var drawPlayer,drawPlayerShadow,prepareKika,drawKikaAtlas,heroSpriteSize,heroPaintRect,heroEyes,heroGrow,measureHeroEyes,advanceHeroClock,startShoot;
(()=>{
 // Drawn height, in field units on a 1280x720 field.
 //
 // The art is block-rendered pixel art on a ~10px grid. Drawing it at 72 averaged
 // ten source pixels into one and threw the detail away; the builder now recovers
 // the native 72x144 grid and scales by whole numbers, so it is drawn at 144 here
 // and stays sharp instead of soft. 144 of 720 is 20% of the field height.
 const heroSize=144;
 let shadowDir=1;
 // Eye position as a fraction of the sprite, measured on the current drawing.
 const EYE_X=.44,EYE_Y=.20;
 const last={},shade={};
 const artImg=id=>{let i=last[id];if(i===undefined){i=last[id]=document.getElementById(id);}return i;};
 // Hooks the game already calls. They stay so nothing in game.js changes, and
 // they become meaningful again the moment animated art lands.
 startShoot=()=>{};
 advanceHeroClock=dt=>{};
 // Warm light from the sun side, cool shadow opposite, as cached tinted
 // silhouettes blitted UNDER the sprite so only the fringe outside his outline
 // shows. Doing this with shadowBlur on the live canvas would smear the outline
 // and cost a blur pass per frame; a cached silhouette is a straight blit, so it
 // costs nothing at 60 fps.
 function rimLight(im,x,feet,dir,w,h){
  const half=Math.max(1,Math.round(w/2));
  const key=Math.round(w)+'x'+Math.round(h);
  let sil=shade[key];
  if(!sil){
   const mk=col=>{const c=document.createElement('canvas');
    c.width=Math.max(4,Math.round(w));c.height=Math.max(4,Math.round(h));
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;
    g.drawImage(im,0,0,im.naturalWidth,im.naturalHeight,0,0,c.width,c.height);
    g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,c.width,c.height);
    return c;};
   sil=shade[key]={warm:mk('rgb(255,238,205)'),cool:mk('rgb(46,62,96)')};
  }
  ctx.save();
  ctx.translate(Math.round(x),Math.round(feet));ctx.scale(dir,1);
  ctx.globalAlpha=.55;ctx.drawImage(sil.cool,-half+2,-Math.round(h)+1);
  ctx.globalAlpha=.75;ctx.drawImage(sil.warm,-half-1,-Math.round(h)-1);
  ctx.restore();
 }

 // One standing frame, drawn with his soles exactly on `feet`.
 //
 // There is one drawing for now -- the new pixel-art model -- so every state
 // shows the same pose. Walk, run and shoot art is still to come; this gets the
 // model on screen so it can be judged in the game rather than on a contact sheet.
 function drawClip(clip,frame,x,feet,dir){
  const im=artImg('hero-stand');if(!im||!im.naturalWidth)return false;
  const drawn=heroSize*(heroGrow||1);
  // The source is trimmed to the figure, so its bottom edge IS his sole line --
  // no cell padding to account for, which is what buried him in the quay before.
  const scale=drawn/im.naturalHeight;
  const w=im.naturalWidth*scale,h=drawn;
  // Pixel art: no smoothing, and land him on whole pixels so he never shimmers
  // between two rasterisations as he walks.
  const wasSmooth=ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled=false;
  rimLight(im,x,feet,dir,w,h);
  ctx.save();
  ctx.translate(Math.round(x),Math.round(feet));ctx.scale(dir,1);
  const half=Math.max(1,Math.round(w/2));   // never -0 on a left-facing draw
  ctx.drawImage(im,0,0,im.naturalWidth,im.naturalHeight,-half,-Math.round(h),Math.round(w),Math.round(h));
  ctx.restore();
  ctx.imageSmoothingEnabled=wasSmooth;
  shadowDir=dir;
  heroPaintRect={x,y:feet,size:drawn,dir,w,h,left:x-w/2,top:feet-h};
  // His eye, as a fraction of the sprite. Measured off the new drawing; the
  // game-over tears hang off this point.
  heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y};
  return true;
 }
 measureHeroEyes=function(){return heroEyes;};
 // The three clips that exist, and nothing else. Shooting takes priority over
 // everything; otherwise movement picks the run, everything else idles.
 // `shootTrigger` is poked by game.js when a shot is fired, which starts the
 // rotation; it plays through even after the arrow has already left.
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){
  const dir=face>=0?1:-1;
  // One drawing for now. Face him the way he is moving so he is not moonwalking.
  drawClip('stand',0,x,player.feet,dir);
 };
 drawPlayerShadow=function(){let h=Math.max(0,ground-player.feet),f=shadowFraction(h),s=groundSlope(player.x),zoom=celebrationScale();drawGroundShade(player.x,h,(10+9*f)*zoom,2.7+2*f,.58*(1-f)**2);
 };
 // Kika is out of the game for now. The hooks stay so she can come back without
 // a rebuild, but they draw nothing and prepare nothing: her renderer, model and
 // atlas are no longer loaded.
 prepareKika=()=>{};
 drawKikaAtlas=function(){};
})();
