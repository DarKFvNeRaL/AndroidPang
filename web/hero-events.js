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
