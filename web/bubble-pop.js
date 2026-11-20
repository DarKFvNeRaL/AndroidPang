'use strict';
// Each fleck is a curled sliver of the ball's reflective skin. Bake the
// material once per hue; rotate the slivers, not an entire explosion sprite.
const filmCache=new Map();
function filmShard(color){
 if(filmCache.has(color))return filmCache.get(color);
 const c=surface(72,32),g=c.getContext('2d'),p=new Path2D('M3 23 Q25 -3 68 7 Q47 9 36 16 Q18 15 3 23Z');
 const grad=g.createLinearGradient(14,2,39,29);
 for(const [stop,col] of [[0,'#f3ffff'],[.22,'#adeaf8'],[.43,color],[.72,'#b897ed'],[1,'#fff7dc']])grad.addColorStop(stop,col);
 g.fillStyle=grad;g.fill(p);g.strokeStyle='#fff9ef';g.lineWidth=1.6;g.beginPath();g.moveTo(5,21);g.quadraticCurveTo(28,0,66,7);g.stroke();filmCache.set(color,c);return c;
}
function paintPopFrame(ctx,u,color){
 const ease=1-(1-u)**2,r=32,stamp=filmShard(color);
 ctx.save();ctx.translate(66,66);
 // The film briefly retains its original outline, tears in arcs, then fades.
 if(u<.54){const q=u/.54;ctx.globalAlpha=(1-q)*.84;ctx.strokeStyle=color;ctx.lineWidth=Math.max(.8,r*.10*(1-q));
   for(let i=0;i<3;i++){const a=i*2.094;ctx.beginPath();ctx.arc(0,0,r*(.91+.25*q),a+q*.3,a+1.9-q);ctx.stroke();}}
 const count=8;
 for(let i=0;i<count;i++){
   const a=2*Math.PI*i/count+.12*Math.sin(i*4),d=r*(.65+ease*(.78+.20*Math.sin(i*7)))+ease*5;
   const w=(3+r*.36)*(1-.52*u);ctx.save();ctx.translate(d*Math.cos(a),d*Math.sin(a)+9*u*u);ctx.rotate(a+Math.PI/2+.65*u*Math.sin(i*2));
   ctx.globalAlpha=1-u*u;ctx.drawImage(stamp,-w/2,-w*.23,w,w*.46);ctx.restore();
   ctx.globalAlpha=.85*(1-u);ctx.fillStyle='#fffbef';ctx.beginPath();ctx.arc(Math.cos(a+.16)*(d+3*ease),Math.sin(a+.16)*(d+3*ease)+7*u*u,Math.max(.3,(1+.02*r)*(1-u)),0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}

// Keep vector paths off the game canvas. At runtime each pop is a single
// textured quad; all tiers share the same short strip for their hue.
const popSheets=new Map();
function drawBubblePop(f){
 let sheet=popSheets.get(f.c);const cell=132,frames=16;
 if(!sheet){sheet=surface(cell*4,cell*4);const g=sheet.getContext('2d');
   for(let i=0;i<frames;i++){g.save();g.translate(i%4*cell,(i>>2)*cell);paintPopFrame(g,i/frames,colors[f.c]);g.restore();}
   popSheets.set(f.c,sheet);
 }
 const i=Math.min(frames-1,Math.floor(f.age/.42*frames)),size=cell*f.r/32;
 ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.angle);ctx.drawImage(sheet,i%4*cell,(i>>2)*cell,cell,cell,-size/2,-size/2,size,size);ctx.restore();
}
