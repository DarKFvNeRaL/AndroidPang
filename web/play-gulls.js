'use strict';
// These foreground gulls affect physics. Unlike the distant scenery birds,
// they must stay visible in low graphics (use one still wing pose there).
let gulls=[],gullTime=0,nextGull=0;
function resetGulls(){gulls=[];gullTime=0;nextGull=10+Math.random()*4;}
function advanceGulls(dt){
 gullTime+=dt;
 const limit=Math.min(3,1+Math.floor(Math.max(0,gullTime-10)/15));
 if(gullTime>=nextGull&&gulls.length<limit){
   const dir=Math.random()<.5?-1:1,base=H*(.29+Math.random()*.44);
   gulls.push({x:dir>0?-17:W+17,y:base,base,dx:dir*(48+Math.random()*26),phase:Math.random()*6.28,contacts:new Set()});
   nextGull=gullTime+2+Math.random()*4;
 }
 for(const g of gulls){g.x+=g.dx*dt;g.phase+=dt*2.3;g.y=g.base+8*Math.sin(g.phase);}
 gulls=gulls.filter(g=>g.x>=-20&&g.x<=W+20);
}
function deflectBalls(){
 for(const g of gulls){
   const touching=new Set();
   for(const b of balls){
     const x=b.x-g.x,y=b.y-g.y,d=Math.hypot(x,y);
     if(d>b.r+12)continue;touching.add(b);
     if(g.contacts.has(b))continue;
     const nx=d?x/d:Math.sign(g.dx),ny=d?y/d:0;
     const toward=b.dx*nx+b.dy*ny;
     if(toward<0){b.dx-=2*toward*nx;b.dy-=2*toward*ny;}
     else if((b.dx*stages[stage].pace-g.dx)*nx+(b.dy*stages[stage].pace-18.4*Math.cos(g.phase))*ny<0){
       // The bird caught up with the ball. Redirect rather than adding energy.
       const speed=Math.hypot(b.dx,b.dy);b.dx=nx*speed;b.dy=ny*speed;
     }
     // A steep downward bounce must not become a stage-wide horizontal missile.
     const cap=138+20*(3-b.k);b.dx=clamp(b.dx,-cap,cap);
   }
   g.contacts=touching;
 }
}
const gullFrames=Array.from({length:8},(_,i)=>{
 const c=surface(108,60),g=c.getContext('2d');g.scale(3,3);g.translate(18,10);
 const wing=7*Math.cos(i*Math.PI/4);
 function shape(path,color){const p=new Path2D(path);g.fillStyle=color;g.fill(p);g.strokeStyle='#434e64';g.lineWidth=.65;g.stroke(p);}
 shape(`M-2 1 Q-9 ${-wing-3} -16 ${-wing} Q-9 ${-wing+5} -4 4Z`,'#b2bfcc');
 shape('M-14 3 L-6 2 Q1 4 6 0 Q7 -4 10 -3 Q13 -3 12 0 L16 1 L11 2 Q4 8 -4 6Z','#fff6dd');
 shape(`M-2 3 Q2 ${-wing-5} 10 ${-wing-2} Q4 ${-wing} 1 5Z`,'#f4f4e7');
 g.fillStyle='#d79240';g.fillRect(11.8,.1,4.2,1.5);g.fillStyle='#283847';g.fillRect(10,-1.7,.9,.9);return c;
});
function drawGulls(){for(const g of gulls){ctx.save();ctx.translate(g.x,g.y);ctx.scale(Math.sign(g.dx),1);ctx.drawImage(gullFrames[lowGraphics?1:Math.floor(g.phase*3)%8],-18,-10,36,20);ctx.restore();}}
