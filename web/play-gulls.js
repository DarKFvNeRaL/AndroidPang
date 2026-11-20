'use strict';
// These foreground gulls affect physics. Unlike the distant scenery birds,
// they must stay visible in low graphics (use one still wing pose there).
let gulls=[],gullTime=0,nextGull=0,feathers=[];
function resetGulls(){gulls=[];feathers=[];gullTime=0;nextGull=10+Math.random()*4;}
function advanceGulls(dt){
 gullTime+=dt;
 const limit=Math.min(10,1+Math.floor(Math.max(0,gullTime-10)/7));
 if(gullTime>=nextGull&&gulls.length<limit){
   const dir=Math.random()<.5?-1:1,base=H*(.29+Math.random()*.44);
   gulls.push({x:dir>0?-17:W+17,y:base,base,dx:dir*(48+Math.random()*26),vy:0,target:base,steer:0,phase:Math.random()*6.28,contacts:new Set()});
   nextGull=gullTime+(2+Math.random()*3)/Math.sqrt(limit);
 }
 for(const g of gulls){
   g.steer-=dt;if(g.steer<=0){g.target=H*(.16+Math.random()*.60);g.steer=.9+Math.random()*1.8;}
   g.phase+=dt*2.3;g.vy+=(clamp((g.target-g.y)*1.4,-62,62)+7*Math.cos(g.phase)-g.vy)*Math.min(1,dt*2.4);
   g.x+=g.dx*dt;g.y+=g.vy*dt;
 }
 for(const f of feathers)f.t+=dt;feathers=feathers.filter(f=>f.t<.55);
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
     else if((b.dx*stages[stage].pace-g.dx)*nx+(b.dy*stages[stage].pace-g.vy)*ny<0){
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
 const breast=g.createLinearGradient(0,-3,0,7);breast.addColorStop(0,'#e8ede8');breast.addColorStop(.4,'#fffdf0');breast.addColorStop(.72,'#e2dfcf');breast.addColorStop(1,'#889cae');
 shape('M-14 3 L-6 2 Q1 4 6 0 Q7 -4 10 -3 Q13 -3 12 0 L16 1 L11 2 Q4 8 -4 6Z',breast);
 g.strokeStyle='#8092a3';g.lineWidth=.45;for(let j=0;j<3;j++){g.beginPath();g.moveTo(-5,4.6);g.lineTo(-12+j*.8,3.2+j*.62);g.stroke();}
 const coat=g.createLinearGradient(0,-10,0,7);coat.addColorStop(0,'#425265');coat.addColorStop(.38,'#a0b7c7');coat.addColorStop(.70,'#e8efec');coat.addColorStop(1,'#fff8dc');
 shape(`M-2 3 Q2 ${-wing-5} 10 ${-wing-2} Q4 ${-wing} 1 5Z`,coat);
 g.lineWidth=.48;g.strokeStyle='#53657c';for(let j=0;j<4;j++){g.beginPath();g.moveTo(1+j,-wing*.50);g.lineTo(7+j*.8,-wing-1+j*.25);g.stroke();}
 g.fillStyle='#d79240';g.fillRect(11.8,.1,4.2,1.5);g.fillStyle='#283847';g.fillRect(10,-1.7,.9,.9);return c;
});
function scatterGull(i){const [g]=gulls.splice(i,1);sfx('pop');
 if(!lowGraphics)for(let n=0;n<7;n++){const a=n*.898+Math.random()*.3;feathers.push({x:g.x,y:g.y,t:0,a,dx:Math.cos(a)*49+g.dx*.22,dy:Math.sin(a)*37-10});}
}
function drawGulls(){for(const f of feathers){const t=f.t;ctx.save();ctx.translate(f.x+f.dx*t,f.y+f.dy*t+48*t*t);ctx.rotate(f.a+t*4);ctx.globalAlpha=1-t/.55;
 ctx.fillStyle='#f7f4df';ctx.strokeStyle='#677c90';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(-4,0);ctx.quadraticCurveTo(0,-4,5,0);ctx.quadraticCurveTo(0,3,-4,0);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-6,1);ctx.lineTo(3,0);ctx.stroke();ctx.restore();}
 for(const g of gulls){ctx.save();ctx.translate(g.x,g.y);ctx.scale(Math.sign(g.dx),1);ctx.rotate(Math.atan2(g.vy,Math.abs(g.dx))*.38);ctx.drawImage(gullFrames[lowGraphics?1:Math.floor(g.phase*3)%8],-18,-10,36,20);ctx.restore();}}
