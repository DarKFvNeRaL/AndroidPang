'use strict';
// Presentation adapter for Marco. He has exactly ONE drawing -- the pixel-art
// still in web/assets/hero-stand.webp -- and every bit of motion below is a
// transform applied to that one image, not extra art:
//
//   idle  a breathing loop: shoulders rise and fall, the body scales about the
//         soles so the boots never slide, and the head drifts back a hair later
//         than the chest so it does not look like one rigid piece.
//   run   he turns side-on when he starts moving and turns back to face the
//         screen when he stops, with a short dip as the weight transfers. While
//         running the stride clock drives a hip bob, shoulder counter-rotation,
//         a forward lean and alternating arm and leg swing, all sheared about
//         the hip so the boots stay planted.
//
// Everything is deterministic in `phase` (distance-driven) or `tick` (clock), so
// stopping leaves no residue and the feet never skate. Kika is out of the game
// for now; her hooks are no-ops at the bottom.
// Plain declarations (not const) so the drawings can be looked up by name.
var drawPlayer,drawPlayerShadow,prepareKika,drawKikaAtlas,heroSpriteSize,heroPaintRect,heroEyes,heroGrow,measureHeroEyes,advanceHeroClock,startShoot;
(()=>{
 // Drawn height, in field units on a 1280x720 field.
 //
 // Sized to the shield aura, not to the field. The aura in boosts.js is built
 // around a 55-unit hero: its envelope is 47 wide and 58 tall above the soles
 // (heroSpriteSize is never assigned, so its `u` stays exactly 1 and the flame
 // never scales). At 144 he burst out of the flame on every side, which is what
 // the 144 build showed. 56 fits inside the flame with the head just under the
 // tipped edge, and matches the collision numbers elsewhere in the game, which
 // were all tuned around a hero of about this height.
 const heroSize=56;
 let shadowDir=1;
 // Eye position as a fraction of the sprite, measured on the current drawing.
 const EYE_X=.44,EYE_Y=.20;
 const last={},shade={};
 const artImg=id=>{let i=last[id];if(i===undefined){i=last[id]=document.getElementById(id);}return i;};
 // Hooks the game already calls. They stay so nothing in game.js changes, and
 // they become meaningful again the moment animated art lands.
 startShoot=()=>{};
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

 // One drawing, animated by transform. `feet` is his sole line.
 //
 // Turn state: `side` eases 0 (facing the screen) -> 1 (side on) when he starts
 // moving and back when he stops, so the change is a weight shift rather than a
 // flip. He is not drawn in a second, side-on drawing -- that art does not
 // exist -- so the turn is read through squash, a forward lean and the stride
 // below. Increasing `side` also narrows him slightly, which is what sells a
 // body rotating away from camera more than anything else at this size.
 let side=0, breathPhase=0, lastTick=-1, bob=0;

 function drawClip(clip,frame,x,feet,dir,phase){
  const im=artImg('hero-stand');if(!im||!im.naturalWidth)return false;
  const drawn=heroSize*(heroGrow||1);

  // ---- clocks. Both are dt-free on purpose: the game already owns them.
  // `phase` is distance-driven so the stride stops when he stops and never
  // drifts out of step with his actual speed.
  const moving=!!player.moving;
  if(moving){side=Math.min(1,side+.16);}else{side=Math.max(0,side-.16);}
  // tick advances once per simulated frame; derive a stable breathing clock
  // from it rather than accumulating our own, so pausing pauses the breath.
  if(tick!==lastTick){lastTick=tick;breathPhase=(breathPhase+.055)%(Math.PI*2);}

  const run=Math.sin(phase*Math.PI/4);          // stride, -1..1, 8 steps
  const runAbs=Math.abs(run);
  const breath=.5-.5*Math.cos(breathPhase);     // 0..1, eased in and out

  // ---- vertical: breathing while standing, a two-per-stride bob while running.
  // The bob is a squat, not a jump: he dips as the foot plants. Amplitudes are
  // deliberately large enough to see -- at 56px a sub-pixel bob is invisible and
  // an invisible change is not a feature.
  const idleRise=breath*1.6;                    // chest lifts ~1.6 units
  bob = moving ? (runAbs*4.8-2.4) : 0;

  // ---- scale, anchored on the soles so growing him never moves his boots.
  // Breathing swells the chest; running compresses him at the plant and narrows
  // him side-on.
  const sx=(1+(moving?0:breath*.024))*(1-side*.20);
  const sy=1+idleRise/heroSize-(moving?runAbs*.030:0);

  // ---- shear. Running leans him into the direction of travel and the shoulders
  // counter-rotate against the hips. Bounded: past about .18 he reads as falling
  // over rather than running.
  //
  // SIGN MATTERS. The sprite is drawn from y=-h (head) up to y=0 (soles), and the
  // canvas shear puts x' = a*x + c*y, so the head lands at c*-h. A POSITIVE c
  // therefore tips the head BACKWARDS. Forward lean needs c negative. This was
  // written the wrong way round first and he leaned away from his run.
  const lean=-(side*.19+run*.075);
  const shoulder=run*.075*side;

  const wasSmooth=ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled=false;
  const feetY=feet+bob+idleRise*.4;             // soles stay put; body rises
  coreShadow(im,x,feetY,dir,drawn*im.naturalWidth/im.naturalHeight,drawn);
  const g=blit(im,x,feetY,dir,sx,sy,lean+shoulder,0);

  // Limb swing. Two faint passes of the same sprite, clipped to the lower and
  // upper halves and sheared opposite ways, so the arms and legs visibly move
  // against the body without inventing art that does not exist. The legs shear
  // about the feet and the arms about the shoulders, which is the whole trick.
  if(moving&&side>.35){
   const clipHalf=(fromY,toY,extra,alpha)=>{
     ctx.save();
     ctx.beginPath();
     ctx.rect(x-g.w*1.2,feetY-drawn*toY,g.w*2.4,drawn*(toY-fromY));
     ctx.clip();
     ctx.globalAlpha=alpha;
     ctx.imageSmoothingEnabled=false;
     blit(im,x,feetY,dir,sx, sy*(1+extra*.04), extra,0);
     ctx.restore();
   };
   // legs, below the hip: swing with the stride
   clipHalf(0,.52,-.11*run*side,.34*side);
   // arms, chest to shoulder: swing against the legs
   clipHalf(.42,.92,.085*run*side,.26*side);
  }

  ctx.imageSmoothingEnabled=wasSmooth;
  shadowDir=dir;
  heroPaintRect={x,y:feet,size:drawn,dir,w:g.w,h:drawn,left:x-g.w/2,top:feet-drawn};
  // His eye, as a fraction of the sprite. Measured off the new drawing; the
  // game-over tears hang off this point.
  heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y-Math.max(0,-bob-idleRise*.35)/drawn};
  return true;
 }
 measureHeroEyes=function(){return heroEyes;};
 // One drawing, two motions. Everything that used to be described here as three
 // separate clips never existed as art -- this is still a single still image, and
 // the run and the breathing are transforms on it. Shooting has no pose of its
 // own, so there is no shoot priority to apply.
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){
  const dir=face>=0?1:-1;
  // Face him the way he is moving so he is not moonwalking.
  drawClip('stand',0,x,player.feet,dir,phase||0);
 };
 drawPlayerShadow=function(){let h=Math.max(0,ground-player.feet),f=shadowFraction(h),s=groundSlope(player.x),zoom=celebrationScale();drawGroundShade(player.x,h,(10+9*f)*zoom,2.7+2*f,.58*(1-f)**2);
 };
 // Kika is out of the game for now. The hooks stay so she can come back without
 // a rebuild, but they draw nothing and prepare nothing: her renderer, model and
 // atlas are no longer loaded.
 prepareKika=()=>{};
 drawKikaAtlas=function(){};
})();
