'use strict';
// Reeling is visual only. Only the extending shot participates in collisions.
const reelTime=.14;
function cable(x,top,age,alpha=1){
  ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(x,ground-1);
  const length=ground-1-top;
  for(let h=7;h<length;h+=7){
    const taper=Math.sin(Math.PI*h/length);
    ctx.lineTo(x+1.25*taper*Math.sin(h*.17-age*24),ground-1-h);
  }
  ctx.lineTo(x,top);ctx.strokeStyle='#302435';ctx.lineWidth=3.9;ctx.stroke();
  ctx.strokeStyle='#de9447';ctx.lineWidth=2.2;ctx.stroke();
  ctx.setLineDash([2,5]);ctx.lineDashOffset=-age*56;ctx.lineWidth=1.3;ctx.strokeStyle='#fff4be';ctx.stroke();ctx.restore();
}
function drawHarpoon(s){
  cable(s.x,Math.max(0,s.tip),s.age);
  const open=Math.min(1,s.age/.085);
  if(s.tip>=-10){ctx.save();ctx.translate(s.x,s.tip);
    ctx.fillStyle='#77e5ffbb';ctx.beginPath();ctx.moveTo(-1.65,5);ctx.lineTo(0,15+3*Math.sin(s.age*50));ctx.lineTo(1.65,5);ctx.fill();
    ctx.strokeStyle='#272944';ctx.lineWidth=1.3;ctx.lineJoin='round';ctx.fillStyle='#ffab42';
    ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(2.4,0);ctx.lineTo(2+3.2*open,5+2*open);
    ctx.lineTo(.9,3);ctx.lineTo(0,6);ctx.lineTo(-.9,3);ctx.lineTo(-2-3.2*open,5+2*open);ctx.lineTo(-2.4,0);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff4ce';ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(0,1.7);ctx.lineTo(-1.3,.5);ctx.fill();ctx.restore();}
  if(s.age<.09){const t=s.age/.09;ctx.save();ctx.globalAlpha=1-t;ctx.strokeStyle='#ffdf88';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.ellipse(s.x,ground-heroHeight+4,2+t*6,1+t*2,0,0,2*Math.PI);ctx.stroke();ctx.restore();}
}
function drawReel(r){const f=Math.min(1,r.age/reelTime);cable(r.x,r.top+(ground-1-r.top)*f*f,r.age,.85*(1-f));}
