'use strict';
const clearLeadIn=1,cheerDuration=1.15, clearLock=5, hurtDuration=.46;
const easeOut=t=>1-(1-t)**3;
// Local, directional ink-and-light impact. The collision circle never moves;
// only the visible pose recoils. No full-screen flash or vanishing sprite.
function drawHurt(actor,remaining,side){
 const t=1-remaining/hurtDuration;
 if(t>=.82)return;
 const f=t/.82,r=5+13*easeOut(f);
 ctx.save();ctx.translate(actor.x+side*6,player.feet-25);ctx.scale(side,1);
 ctx.globalAlpha=(1-f)**1.3;ctx.lineJoin='round';ctx.fillStyle='#fff1c2';ctx.strokeStyle='#a94839';ctx.lineWidth=1.2;
 ctx.beginPath();for(let i=0;i<16;i++){
   const a=i*Math.PI/8,rad=r*(i%2?.28:.80+.20*Math.cos(3*a));
   const x=Math.cos(a)*rad,y=Math.sin(a)*rad*.85;i?ctx.lineTo(x,y):ctx.moveTo(x,y);
 }ctx.closePath();ctx.stroke();ctx.fill();
 ctx.strokeStyle='#ffe7a2';ctx.lineWidth=1.25;ctx.lineCap='round';
 for(const a of [-1.18,-.6,.05,.64,1.14]){
   const d=8+15*f;ctx.beginPath();ctx.moveTo(Math.cos(a)*d,Math.sin(a)*d);ctx.lineTo(Math.cos(a)*(d+5),Math.sin(a)*(d+5));ctx.stroke();
 }ctx.restore();
}
// Secondary motion only: movement and the contact box still obey input immediately.
function advanceBodyMotion(dt,direction){
 const target=player.moving&&!player.climb&&!player.falling?direction:0;
 // Exact critically damped spring. A reversal briefly leaves the shoulders
 // behind the feet; returning to idle does not slide the collision capsule.
 const w=14,offset=player.lean-target,rate=player.leanRate+w*offset,damp=Math.exp(-w*dt);
 player.lean=target+(offset+rate*dt)*damp;player.leanRate=(player.leanRate-w*rate*dt)*damp;
 player.landing=Math.max(0,player.landing-3.8*dt);
}
function clearScene(){return mode==='clear'||mode==='paused'&&pausedFrom==='clear';}
function clearProgress(){return clearScene()?clamp((cheerTime-clearLeadIn)/cheerDuration,0,1):0;}
// Character growth is off. Marcos used to ease to +55% during the clear salute
// and Kika used to grow with her approach; both now keep their normal size.
// Kept as a function so every caller (aura layer, shadow, tile resolution,
// Kika gap and head target) stays consistent -- and so one constant can put
// it back.
const growthEnabled=false;
function celebrationScale(){if(!growthEnabled)return 1;const v=clearProgress();return 1+.55*v*v*(3-2*v);}
function drawHeroEvent(){
 const clear=clearScene(),v=clearProgress();
 const victory=v*v*(3-2*v),t=1-hitFlash/hurtDuration;
 const hurt=!clear&&hitFlash>0?Math.sin(Math.PI*Math.min(1,t*2.4))*.45+Math.sin(Math.PI*t)*.55:0;
 const pet=clear&&pup&&cheerTime>=clearLeadIn?clearDogPose(Math.max(0,cheerTime-Math.max(clearLeadIn,pup.bite))):null;
 const face=pet?pet.side:player.turn>0?player.shotFace:player.face;
 // Open the hero's display frame once and reuse it for both the body and the
 // aura. The aura used to be drawn outside it, from the raw actor position,
 // while the body was drawn inside a lean-driven shear. That shear springs
 // behind his actual position, so while he moved the torso drifted out of a
 // flame that had not drifted with it. Same matrix, so they cannot separate.
 const rise=pet?(ground-player.feet)*victory:0;
 const heroFrame=()=>{ctx.save();ctx.translate(player.x,player.feet+rise);
  const scale=celebrationScale();ctx.scale(scale,scale);};
 heroFrame();
 if(mode==='playing'&&!player.climb){
   // A low-cost display transform around the soles. Breathing does not require
   // rerasterizing an idle mesh on the worker.
   const breath=player.moving||player.falling?0:.008*Math.sin(tick*2.8),load=player.landing;
   // The visible run lean lives mostly in this display shear, which stacks on
   // top of the pose's own lean. It was steep enough to read as falling over,
   // so the pose leans a little and this adds only a little more.
   ctx.transform(1+.045*load,0,-.040*player.lean+.032*player.face*player.kick,1+breath-.064*load,0,0);
 }
 ctx.translate(-hurtSide*hurt*3,-hurt*2);
 ctx.rotate(-hurtSide*hurt*.19);ctx.translate(-player.x,-player.feet);
 if(!clear&&!hitFlash&&invul)ctx.globalAlpha=.7+.3*Math.cos(invul*20);
 drawPlayer(player.x,face,!clear&&player.moving,player.turn*(1-victory),player.phase,clear?0:player.kick,heroAura(),victory,hurt,pet);
 ctx.restore();if(!clear&&hitFlash>0)drawHurt(player,hitFlash,hurtSide);
}
// Draw one aura pass inside the hero's own display matrix: same translate,
// same celebration scale, same lean shear and the same hit recoil. Without
// this the aura sat in world space and lagged a moving hero.
function drawHeroAura(front){
 const clear=clearScene(),v=clearProgress(),victory=v*v*(3-2*v);
 const pet=clear&&pup&&cheerTime>=clearLeadIn?clearDogPose(Math.max(0,cheerTime-Math.max(clearLeadIn,pup.bite))):null;
 const opacity=1,aura=heroAura();
 if(!aura)return;
 ctx.save();ctx.translate(player.x,player.feet+(pet?(ground-player.feet)*victory:0));
 const scale=celebrationScale();ctx.scale(scale,scale);
 if(mode==='playing'&&!player.climb){
   const breath=player.moving||player.falling?0:.008*Math.sin(tick*2.8),load=player.landing;
   ctx.transform(1+.045*load,0,-.040*player.lean+.032*player.face*player.kick,1+breath-.064*load,0,0);
 }
 if(!clear&&!hitFlash&&invul)ctx.globalAlpha=.7+.3*Math.cos(invul*20);
 drawShieldLayer(player,front,aura,opacity);
 ctx.restore();
}
// Launch from the saved impact point. Arrive at center before splitting.
const heartDuration=2;
let heartTime=0,heartY=0,heartX=0,lifeGrace=false;
const heartHalf=new Path2D('M0 -2 C-4 -9 -11 -5 -8 1 Q-6 5 0 9 L-1.4 4 L.8 1 L-1 -1 Z');
const otherHalf=new Path2D('M0 -2 C4 -9 11 -5 8 1 Q6 5 0 9 L-1.4 4 L.8 1 L-1 -1 Z');
function drawLostHeart(){if(!heartTime)return;
 const age=heartDuration-heartTime,rise=Math.min(1,age/.86),split=Math.max(0,(age-.86)/1.14);
 const t=rise*rise*(3-2*rise),cx=heartX+(W/2-heartX)*t,cy=(heartY-26)*(1-t)+H/2*t-20*Math.sin(Math.PI*rise);
 for(const side of [-1,1]){ctx.save();ctx.translate(cx+side*split*12,cy-12*split+20*split*split);ctx.rotate(side*split*.64);ctx.scale(.78+.48*t,.78+.48*t);
 ctx.globalAlpha=Math.min(1,heartTime*2.4);ctx.fillStyle='#ff4560';ctx.strokeStyle='#702738';ctx.lineWidth=1.15;
 const shape=side<0?heartHalf:otherHalf;ctx.fill(shape);ctx.stroke(shape);ctx.fillStyle='#ffd6bf';ctx.beginPath();ctx.ellipse(side*5,-3,1.8,.85,side*.4,0,7);ctx.fill();ctx.restore();}
}
// Only update DOM when a displayed second or effect changes, not every paint.
const timerRow=id=>{const row=document.getElementById(id),digits=row.querySelector('b');let last=-1;
 return seconds=>{const n=Math.ceil(seconds);if(n===last)return;last=n;row.hidden=!n;if(n)digits.textContent=n;};};
const showGreen=timerRow('green-readout'),showClock=timerRow('clock-readout'),showJam=timerRow('jam-readout'),showSlow=timerRow('slow-readout');
let readoutGold=false;
function updateBoostReadout(){const gold=heroAura()===3;if(gold!==readoutGold){readoutGold=gold;const row=$('green-readout');row.classList.toggle('fused',gold);row.firstElementChild.textContent=gold?'Lightning aura':'Invencible';}
 const priority=bombIn>0||bombFlash>0;showGreen(priority?0:greenLeft);showClock(priority?0:clockLeft);showJam(priority?0:shotLock);showSlow(priority?0:gullSlow);
 const bomb=document.getElementById('bomb-readout'),off=bombFlash<=0;if(bomb.hidden!==off)bomb.hidden=off;
}
function drawStatus(){
 if(mode!=='playing'&&mode!=='paused')return;
 updateBoostReadout();
 if(lifeGrace&&invul>0&&!heroAura()){const a=(2.15-invul)*4;
 ctx.save();ctx.translate(player.x,player.feet-23);ctx.scale(1,1.34);ctx.strokeStyle='#174762';ctx.lineWidth=2.8;ctx.beginPath();ctx.ellipse(0,0,16,19,0,0,Math.PI*2);ctx.stroke();
 ctx.lineWidth=1.25;ctx.strokeStyle='#a8ffff';ctx.stroke();ctx.strokeStyle='#fff7cb';ctx.lineWidth=2;
 for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,19,a+i*2.094,a+i*2.094+.83);ctx.stroke();}ctx.restore();}
}
const cryDuration=3.4;   // at least three seconds of weeping before the continue screen
let cryTime=0,countTime=0,countEnd=3;
// Bake one curved water bead, with a dark refracted core, transmission at
// the lower rim and two reflected lights. Reuse at each point in the spray.
let tearArt;
function tearSprite(){if(tearArt)return tearArt;
 const tile=surface(42,66),g=tile.getContext('2d');
 const bead=new Path2D('M21 3 C20 17 7 30 6 42 C4 57 12 63 22 63 C35 63 39 52 35 39 C32 29 25 17 21 3Z');
 const water=g.createRadialGradient(14,27,2,24,44,31);
 for(const [at,c] of [[0,'#dafcffe8'],[.28,'#78cde9eb'],[.60,'#3884adeb'],[.81,'#9aebff'],[1,'#264f86']])water.addColorStop(at,c);
 g.shadowColor='#123043a6';g.shadowOffsetY=2;g.shadowBlur=2;g.fillStyle=water;g.fill(bead);g.shadowBlur=g.shadowOffsetY=0;
 g.strokeStyle='#ecffff';g.lineWidth=2.4;g.lineCap='round';g.beginPath();g.moveTo(13,39);g.quadraticCurveTo(14,32,19,26);g.stroke();
 g.strokeStyle='#afffff';g.beginPath();g.moveTo(23,58);g.quadraticCurveTo(30,57,32,51);g.stroke();return tearArt=tile;
}
function drawCrying(){
 const t=cryTime,front=easeOut(Math.min(1,t/.65));
 const sob=t<.6?0:Math.sin((t-.6)*13),x=clamp(player.x,20,W-20);
 // He grows as he weeps, the same curve a stage clear uses. `drawPlayer`
 // already translates to (x, feet) itself, so this must NOT wrap it in another
 // translate: doing that painted the weeping hero one screen-height below the
 // quay and the game-over screen looked empty.
 heroGrow=growthEnabled?1+.30*front*front*(3-2*front):1;
 // A fresh knockout restarts the growth from the normal size.
 if(cryTime<.02)heroGrow=1;
 drawPlayer(x,player.face,false,0,0,0,false,-front,0);
 const r=window.heroPaintRect;
 // Ask for the eye position only while he is weeping: measuring it inside the
 // painter ran a pixel readback on every frame and cost 95 ms per paint.
 const e=(typeof measureHeroEyes==='function')?measureHeroEyes():null;
 if(front<=.90||!r||!e)return;
 // Tears hang off the eyes the renderer actually found, not a fraction of the
 // sprite: the spine, the bob and the growth all move them.
 // paint() puts the sprite's top-left corner at (x - size/2, y - size*.945),
 // so the eye offset measured inside the tile has to be added to that corner.
 const size=r.size;
 ctx.save();ctx.translate(r.x-size/2+(e.l+e.r)/2*size,r.y-size*.945+e.y*size);
 ctx.scale(r.dir,1);
 const spread=Math.max(size*.015,Math.abs(e.r-e.l)*size*.5);

 ctx.fillStyle='#3f2340';
 // Tears well up in the corners, then run down the cheeks: a bead that grows
 // first, then slides and shrinks away.
 for(const side of [-1,1]){
   const px=side*spread;
   for(let i=0;i<4;i++){
     const q=(t*.85+i/4)%1;
     const size2=size*(.030+.008*Math.sin(q*9.4));
     const w=size2,hh=size2*1.18;
     const dx=px+side*q*size*.026+side*size*.008*Math.sin(q*4),dy=q*q*size*.105;
     ctx.globalAlpha=Math.min(1,q*6)*(1-q)*1.6;
     ctx.drawImage(tearSprite(),dx-w/2,dy-hh/2,w,hh);
   }
 }
 ctx.globalAlpha=1;
 // Mouth sits below the eye line; the sob opens it vertically.
 ctx.fillStyle='#5f2c40';ctx.beginPath();
 ctx.ellipse(0,size*.052,size*.020,size*.014+.008*size*sob,0,0,Math.PI*2);ctx.fill();
 ctx.restore();
}
// A fresh run visits the Earth briefing before the regular stage countdown.
const worldDuration=6;
let worldTime=0;
function advanceWorld(dt){if(mode!=='world'||document.hidden)return;worldTime+=dt;if(worldTime>=worldDuration)beginStage();}
function beginStage(){try{entryScore=score;entryLives=lives;const fromWorld=mode==='world',fromTitle=mode==='ready'||fromWorld;setMode('countdown');if(fromTitle)resize();loadStage();countTime=0;countEnd=3;$('headline').textContent='3';if(!fromWorld)sfx('bark');}catch(error){recoverStage(error);}}
function advanceCountdown(dt){
 if(mode!=='countdown'||document.hidden)return;
 countTime+=dt;const left=countEnd-countTime;
 if(left<=1e-9){ballStartHold=.5;setMode('playing');return;}
 const n=String(Math.ceil(left));if($('headline').textContent!==n)$('headline').textContent=n;
}
function advanceCheer(dt,now=performance.now()){
 const pausedClear=mode==='paused'&&pausedFrom==='clear';
 if(mode!=='clear'&&!pausedClear)return;
 if(!pausedClear&&!document.hidden){const previous=cheerTime;cheerTime+=dt;
   if(previous<clearLeadIn&&cheerTime>=clearLeadIn){syncMusic();if(pup)sfx('goodkika');}}
 // The gesture uses simulation time, but the lock has a real deadline. Never
 // auto-start a level, and do not let a paused submenu cover the prompt.
 if(clearUnlocked||now<clearDeadline)return;clearUnlocked=true;
 if(pausedClear){for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();}
 if(stage===stages.length-1)setMode('won');else if(pausedClear)setMode('clear');else $('next-stage').hidden=false;
}
// Input requests the earliest safe boundary, never skips a gesture or leaks a
// shot/click into the countdown, following stage or victory menu.
const transitionMode=()=>mode==='clear'||mode==='countdown'||mode==='world';
function canEnterNextStage(){return mode==='clear'&&clearUnlocked&&stage<stages.length-1;}
function requestAdvance(){if(canEnterNextStage()){stage++;last=performance.now();beginStage();}else if(mode==='countdown'){countEnd=Math.min(countEnd,countTime+1);advanceCountdown(0);}}
// Countdown consumes play gestures, not a deliberate press on the HUD pause control.
const transitionPauseTarget=e=>transitionMode()&&e.target.closest?.('#pause');
let swallowClearClick=false,pressedDuringClearPause=false;
window.addEventListener('pointerdown',e=>{
 pressedDuringClearPause=false;swallowClearClick=false;if(!transitionMode()||transitionPauseTarget(e)){if(mode==='paused'&&pausedFrom==='clear'&&!clearUnlocked)pressedDuringClearPause=true;return;}
 // Commit the next stage on click (after release). A press that began
 // before unlock is consumed even if its release lands after the deadline.
 swallowClearClick=!canEnterNextStage();e.preventDefault();e.stopImmediatePropagation();
 if(mode==='countdown')requestAdvance();
},true);
window.addEventListener('click',e=>{
 if(swallowClearClick||(pressedDuringClearPause&&mode==='clear')){pressedDuringClearPause=false;swallowClearClick=false;e.preventDefault();e.stopImmediatePropagation();return;}
 if(transitionMode()&&!transitionPauseTarget(e)){e.preventDefault();e.stopImmediatePropagation();requestAdvance();}
},true);
window.addEventListener('keydown',e=>{
 if(!transitionMode()||['KeyP','Escape','Tab'].includes(e.code)||transitionPauseTarget(e)&&['Space','Enter'].includes(e.code))return;
 e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&(mode!=='clear'||(e.target.id==='next-stage'&&['Enter','Space'].includes(e.code))))requestAdvance();
},true);
