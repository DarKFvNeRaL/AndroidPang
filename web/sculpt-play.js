'use strict';
// Presentation adapter: draws Marco and Kika, never touching collision, score,
// bite or time state. Marco is now drawn from the hand-drawn art -- an 11-frame
// right-profile run cycle, the same cycle mirrored for the left, and one back
// pose for shooting -- instead of the WebGL sculpt. Kika still uses the sculpt.
// Plain declarations (not const) so the drawings can be looked up by name.
var drawPlayer,drawPlayerShadow,prepareKika,drawKikaAtlas,heroSpriteSize,heroPaintRect,heroEyes,heroGrow,measureHeroEyes,advanceHeroClock;
(()=>{
 // 10% bigger than the shipped 55, per the player's request. The hitbox in
 // game.js grew with it so the silhouette and the collision box still agree.
 // 6% bigger than the shipped 60.5; the hitbox in game.js grew with it.
 const heroSize=64.1,kikaSize=44*.8;heroSpriteSize=heroSize;
 let shadowDir=1;
 // Animation settings from the reference sheet. The sheet asks for 24 frames
 // played at 24 FPS, but the art contains 11 distinct full-body drawings, and
 // playing 11 at 24 FPS gives a 0.46s stride -- twice as fast as the 1.00s cycle
 // the sheet specifies, which reads as a scurry. Holding the sheet's stated
 // *cycle duration* instead lands the 11 drawings at 11 FPS, and that is the
 // setting that actually looks like the reference.
 const CYCLE_SECONDS=1.0;   // the sheet's "Cycle duration approx. 1.00 s"
 const RUN_FRAMES=11;       // distinct full-body drawings the art actually has
 const RUN_FPS=RUN_FRAMES/CYCLE_SECONDS;
 // Frame 3 is the one both shoes are planted under him with the feet together,
 // measured as the narrowest shoe span in the cycle, so it is the standing pose.
 const IDLE_FRAME=3;
 // Climbing and falling reuse the cycle slowed down: the art has no rung or
 // fall pose, and a still frame there looked like the game had frozen.
 const CLIMB_SECONDS=1.35;
 // Atlas geometry, written by tools/build_hero_art.py.
 const CELL_W=311,CELL_H=283,COLS=6,BACK_W=186,BACK_H=439,SOLE_PAD=10;
 // Where his eye sits inside a cell, as a fraction of the cell. Measured off
 // the atlas (frame 3, the standing frame) rather than guessed: the game-over
 // tears hang off this point, and a fixed fraction of the sprite height put them
 // on his hair.
 const EYE_X=0.4253,EYE_Y=0.4921;
 let runClock=0;
 const last={};
 const artImg=id=>{let i=last[id];if(i===undefined){i=last[id]=document.getElementById(id);}return i;};
 advanceHeroClock=dt=>{if(mode==='paused')return;runClock=(runClock+dt)%4;};
 // One atlas cell spans CELL_H but the figure is only CELL_H-SOLE_PAD tall, so
 // scaling the whole cell to `drawn` would shrink him by that margin. Scale so
 // the body itself is `drawn` tall, then push the cell down so his soles land
 // exactly on the game's ground line -- the aura and shadow are sized to that.
 function drawHeroArt(x,feet,dir,back,frame){
  const im=artImg(back?'hero-back':'hero-run');
  if(!im||!im.naturalWidth)return false;
  const drawn=heroSize*(heroGrow||1);
  const scale=drawn/(CELL_H-SOLE_PAD);
  let w,h;
  if(back){
   w=BACK_W*scale;h=BACK_H*scale;
   ctx.save();ctx.translate(x,feet);ctx.scale(dir,1);
   ctx.drawImage(im,0,0,BACK_W,BACK_H,-w/2,-h+SOLE_PAD*scale,w,h);
   ctx.restore();
  }else{
   w=CELL_W*scale;h=CELL_H*scale;
   ctx.save();ctx.translate(x,feet);ctx.scale(dir,1);
   const col=frame%COLS,row=Math.floor(frame/COLS);
   ctx.drawImage(im,col*CELL_W,row*CELL_H,CELL_W,CELL_H,
    -w/2,-h+SOLE_PAD*scale,w,h);
   ctx.restore();
  }
  shadowDir=dir;
  // Publish the drawn rect in world units, not just a size. The game-over tears
  // hang off this, and they need the real top-left of the cell -- deriving it
  // from the sprite size alone assumed a square sprite and landed them on his
  // hair.
  heroPaintRect={x,y:feet,size:drawn,dir,w,h,
   left:x-w/2,top:feet-h+SOLE_PAD*scale};
  // The tears are drawn from this, in cell fractions, so they land on his face
  // whatever frame and size he is painted at.
  heroEyes={l:EYE_X,r:EYE_X,y:EYE_Y};
  return true;
 }
 function paint(k,o,cell,x,y,size,dir){let g=last[k];if(!g){const tile=document.createElement('canvas');tile.width=tile.height=224;g=last[k]={tile,c:tile.getContext('2d')};}
  const baked=lowGraphics||Sculpt.unavailable();
  // Render to the projected pixel footprint, including the clear close-up.
  // No full-screen FBO: a 1080p viewport needs only a few hundred actor pixels.
  const needed=size*canvas.height/H*1.10;
  const side=baked?192:needed<=192?192:needed<=320?320:512;
  o.samples=side;const key=(baked?'low:'+cell:JSON.stringify(o))+':'+side;
  if(g.key!==key){const source=!baked&&Sculpt.render(k,o),c=g.c;
   if(g.tile.width!==side)g.tile.width=g.tile.height=side;c.clearRect(0,0,side,side);
   const im=source||document.getElementById(k+'-poses');if(!source&&!im.naturalWidth)return false;
   const w=source?side:im.naturalWidth/12,sx=source?0:(cell%12)*w,sy=source?0:Math.floor(cell/12)*w;
   c.drawImage(im,sx,sy,w,w,0,0,side,side);
   g.key=source||baked?key:null;
  }
  // Size happens here, in the painter, so the published paint rect stays
  // truthful for the tears.
  const drawn=size;
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.drawImage(g.tile,-drawn/2,-drawn*.945,drawn,drawn);ctx.restore();
  return true;
 }
 measureHeroEyes=function(){return heroEyes;};
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){
  const climbing=!!player.climb&&!clearScene();
  const striding=moving||(mode==='playing'&&player.moving&&!player.falling&&!climbing&&!clearScene());
  const dir=face>=0?1:-1;
  // Firing points the rifle straight up, so he shows his back for the shot and
  // returns to the profile when the shot is spent. `shotHold` is the game's own
  // 0.23s shot window, so nothing here invents timing.
  const shooting=player.shotHold>0&&!climbing&&!pet&&victory<=0&&!player.falling;
  // The run cycle is played at a fixed 24 FPS off the wall clock rather than off
  // the stride phase: that phase is a shader uniform in radians, and tying the
  // frame to it made the cycle speed up and slow down with the pose solve.
  // Standing still holds one planted frame -- cycling it in place made him run
  // on the spot, which read as a broken animation rather than a still pose.
  const slow=climbing||(player.falling&&!clearScene());
  const rate=slow?RUN_FRAMES/CLIMB_SECONDS:RUN_FPS;
  const animating=striding||slow;
  const frame=animating?Math.floor(runClock*rate)%RUN_FRAMES:IDLE_FRAME;
  drawHeroArt(x,player.feet,dir,shooting,frame);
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
