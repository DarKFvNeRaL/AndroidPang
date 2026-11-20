'use strict';
const cheerDuration=1.15, cheerHold=2, hurtDuration=.46;
const easeOut=t=>1-(1-t)**3;
// Local, directional ink-and-light impact. The collision circle never moves;
// only the visible pose recoils. No full-screen flash or vanishing sprite.
function drawHurt(actor,remaining,side){
 const t=1-remaining/hurtDuration;
 if(t>=.82)return;
 const f=t/.82,r=5+13*easeOut(f);
 ctx.save();ctx.translate(actor.x+side*6,ground-25);ctx.scale(side,1);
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
function drawHeroEvent(){
 const clear=mode==='clear',v=clear?Math.min(1,cheerTime/cheerDuration):0;
 const victory=v*v*(3-2*v),t=1-hitFlash/hurtDuration;
 const hurt=!clear&&hitFlash>0?Math.sin(Math.PI*Math.min(1,t*2.4))*.45+Math.sin(Math.PI*t)*.55:0;
 const face=player.turn>0?player.shotFace:player.face;
 ctx.save();ctx.translate(player.x,ground);
 const scale=1+.55*victory;ctx.scale(scale,scale);ctx.translate(-hurtSide*hurt*3,-hurt*2);
 ctx.rotate(-hurtSide*hurt*.19);ctx.translate(-player.x,-ground);
 if(!clear&&!hitFlash&&invul)ctx.globalAlpha=.7+.3*Math.cos(invul*20);
 drawPlayer(player.x,face,!clear&&player.moving,player.turn*(1-victory),player.phase,clear?0:player.kick,shield,victory,hurt);
 ctx.restore();if(!clear&&hitFlash>0)drawHurt(player,hitFlash,hurtSide);
}
// Anchor the lost life at the impact point, not at the moving player.
const heartDuration=2;
let heartTime=0,heartX=0,lifeGrace=false;
const heartHalf=new Path2D('M0 -2 C-4 -9 -11 -5 -8 1 Q-6 5 0 9 L-1.4 4 L.8 1 L-1 -1 Z');
const otherHalf=new Path2D('M0 -2 C4 -9 11 -5 8 1 Q6 5 0 9 L-1.4 4 L.8 1 L-1 -1 Z');
function drawLostHeart(){if(!heartTime)return;
 const age=heartDuration-heartTime,rise=Math.min(1,age/.86),split=Math.max(0,(age-.86)/1.14);
 for(const side of [-1,1]){ctx.save();ctx.translate(heartX+side*split*12,ground-26-32*easeOut(rise)-12*split+20*split*split);ctx.rotate(side*split*.64);ctx.scale(.78,.78);
 ctx.globalAlpha=Math.min(1,heartTime*2.4);ctx.fillStyle='#ff4560';ctx.strokeStyle='#702738';ctx.lineWidth=1.15;
 const shape=side<0?heartHalf:otherHalf;ctx.fill(shape);ctx.stroke(shape);ctx.fillStyle='#ffd6bf';ctx.beginPath();ctx.ellipse(side*5,-3,1.8,.85,side*.4,0,7);ctx.fill();ctx.restore();}
}
function drawStatus(){
 if(mode!=='playing'&&mode!=='paused')return;
 if(lifeGrace&&invul>0){const a=lowGraphics?0:(2.15-invul)*4;
 ctx.save();ctx.translate(player.x,ground-23);ctx.scale(1,1.34);ctx.strokeStyle='#174762';ctx.lineWidth=2.8;ctx.beginPath();ctx.ellipse(0,0,16,19,0,0,Math.PI*2);ctx.stroke();
 ctx.lineWidth=1.25;ctx.strokeStyle='#a8ffff';ctx.stroke();ctx.strokeStyle='#fff7cb';ctx.lineWidth=2;
 for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,19,a+i*2.094,a+i*2.094+.83);ctx.stroke();}ctx.restore();}
 if(gullSlow>0){ctx.save();ctx.fillStyle='#252b46';ctx.fillRect(player.x-10,ground-51,20,3);ctx.fillStyle='#ffcd67';ctx.fillRect(player.x-9,ground-50,18*gullSlow/2,1.5);ctx.restore();}
}
function advanceCheer(dt){
 if(mode!=='clear'||document.hidden||$('help-modal').open)return;
 cheerTime+=dt;
 if(cheerTime+1e-9<cheerDuration+cheerHold)return;
 finishCheer();
}
function finishCheer(){
 if(mode!=='clear')return;
 if(stage===stages.length-1)setMode('won');
 else{stage++;loadStage();setMode('playing');sfx('start');}
}

// Consume the advancing input so it cannot also shoot, pause, or replay.
let swallowClearClick=false;
window.addEventListener('pointerdown',e=>{
 swallowClearClick=mode==='clear';if(!swallowClearClick)return;
 e.preventDefault();e.stopImmediatePropagation();finishCheer();
},true);
window.addEventListener('click',e=>{
 if(!swallowClearClick&&mode!=='clear')return;
 swallowClearClick=false;e.preventDefault();e.stopImmediatePropagation();finishCheer();
},true);
window.addEventListener('keydown',e=>{
 swallowClearClick=false;if(mode!=='clear'||e.repeat)return;
 e.preventDefault();e.stopImmediatePropagation();finishCheer();
},true);
