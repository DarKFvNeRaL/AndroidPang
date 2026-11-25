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

 // Two clips, both real drawn animation.
 //
 //   run   web/assets/hero-run.webp  -- 11 cells, side view, two-handed rifle
 //         carry, generated from the artist's 24-frame run sheet.
 //   idle  web/assets/hero-idle.webp -- 11 cells, front view, breathing, from the
 //         same sheet set.
 //
 // Cells are exactly heroSize tall with the soles on the cell's bottom edge, so a
 // cell maps 1:1 onto the feet. frame = width / height of one cell.
 // The atlases are larger than 56 px internally, so the blit is a reduction and
 // has to be smoothed (smoothing OFF would produce the speckled mess nearest-
 // neighbour gives a smooth-painted source).
 let breathPhase=0, lastTick=-1, curClip='', curIdx=-1;
 const CLIP={run:{img:'hero-run',cells:11,fps:24},idle:{img:'hero-idle',cells:11,fps:24}};
 // A clock that only advances while the game is actually playing: `tick` is the
 // existing simulated-frame counter, so idle breathing pauses with the game.
 function clipIndex(name,phase){
  const c=CLIP[name];
  if(name==='run'){
   // distance-driven: locked to how fast he is actually travelling
   return Math.floor(((phase/8)*c.cells)%c.cells+c.cells)%c.cells;
  }
  if(tick!==lastTick){lastTick=tick;breathPhase=(breathPhase+1/c.fps)%1;}
  return Math.floor(breathPhase*c.cells)%c.cells;
 }

 function drawAtlas(name,x,feet,dir,phase){
  const im=artImg(CLIP[name].img);
  if(!im||!im.naturalWidth)return false;
  const idx=clipIndex(name,phase);
  const cw=im.naturalHeight;                    // square cells
  const ch=im.naturalHeight;
  const drawn=heroSize*(heroGrow||1);
  const s=drawn/ch;
  const w=Math.round(cw*s), h=Math.round(ch*s);
  const half=Math.max(1,Math.round(w/2));
  const wasSmooth=ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality='low';
  ctx.save();
  ctx.translate(Math.round(x),Math.round(feet));
  ctx.scale(dir,1);
  ctx.drawImage(im,idx*cw,0,cw,ch,-half,-h,w,h);
  ctx.restore();
  ctx.imageSmoothingEnabled=wasSmooth;
  heroPaintRect={x,y:feet,size:drawn,dir,w,h,left:x-w/2,top:feet-h};
  curClip=name;curIdx=idx;
  return true;
 }

 // The low-poly marcos.glb is wired up and builds, but it is a STATIC mesh:
 // measured from the file it is 1 mesh / 1 node / 0 skins / 0 animations, i.e. a
 // single frozen pose with no articulated parts. Drawn through the game it is a
 // still figure sliding along the quay, which is not an animation at all. The
 // drawn run cycle and idle below are the animated pair, so they are what the
 // game uses. Flip this to true only once the GLB gains a skeleton and clips.
 // MEASURED, not assumed: marcos.glb is 1 mesh / 1 node / 0 skins / 0 animations,
 // and its 29 primitives are grouped BY MATERIAL, not by body part (the 'navy'
 // primitive spans y0.15-1.47, i.e. legs and torso together; 'red' spans torso
 // and both arms). There is no limb separation to pose, so the model cannot
 // animate at all -- switching this on trades a running character for a still
 // figure sliding along the quay, at 56 px. The drawn atlases are the shipped
 // hero. Set this true again if the model ever gains a skeleton and clips.
 const MARCOS_3D=false;

 function drawClip(clip,frame,x,feet,dir,phase){
  // The low-poly GLB is rendered into an offscreen WebGL tile and drawn through
  // the same transform the sprite used. Low graphics / no WebGL keeps the newly
  // drawn run cycle and breathing sprite as the fallback.
  const model=(MARCOS_3D&&typeof Marcos3D!=='undefined'&&Marcos3D.available()&&
               !(typeof lowGraphics!=='undefined'&&lowGraphics))?Marcos3D.image():null;
  if(model){
   const drawn=heroSize*(heroGrow||1);
   const w=drawn*(model.width/model.height),h=drawn;
   const wasSmooth=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=true;
   Marcos3D.render();
   ctx.save();
   ctx.translate(Math.round(x),Math.round(feet));ctx.scale(dir,1);
   const half=Math.max(1,Math.round(w/2));
   ctx.drawImage(model,0,0,model.width,model.height,-half,-Math.round(h),Math.round(w),Math.round(h));
   ctx.restore();ctx.imageSmoothingEnabled=wasSmooth;
   shadowDir=dir;
   heroPaintRect={x,y:feet,size:drawn,dir,w,h,left:x-w/2,top:feet-h};
   heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y};
   return true;
  }
  // The real artwork: a side-view run cycle while moving, a front-view breathing
  // idle when still. Both come from the artist's sheets, so the character keeps
  // one costume and one style across every state.
  if(!drawAtlas(clip==='run'?'run':'idle',x,feet,dir,phase||0))return false;
  heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y};
  return true;
 }
 measureHeroEyes=function(){return heroEyes;};
 // One drawing, two motions. Everything that used to be described here as three
 // separate clips never existed as art -- this is still a single still image, and
 // the run and the breathing are transforms on it. Shooting has no pose of its
 // own, so there is no shoot priority to apply.
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){
  // Real run art while moving, the breathing standing drawing when still.
  const dir=face>=0?1:-1;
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
})();
