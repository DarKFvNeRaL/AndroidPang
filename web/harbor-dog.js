'use strict';
// A visiting harbor corgi. Visits are rolled against active time with prey,
// never against rendered frames. It has no collision with hero, birds or loot.
let pup=null,pupWait=0;
function resetDog(){pup=null;pupWait=4+Math.random()*12;}
function advanceDog(dt){
 let nearest=null,dist=Infinity;for(const b of balls){if(b.k!==0)continue;const d=Math.abs(b.x-(pup?pup.x:W/2));if(d<dist){dist=d;nearest=b;}}
 if(!nearest){if(pup)resetDog();return;}
 if(!pup){pupWait-=dt;if(pupWait>0)return;pupWait=4+Math.random()*8;if(Math.random()>=.42)return;
   const dir=Math.random()<.5?1:-1;pup={x:dir>0?-12:W+12,dir,t:0,age:0,bite:0};}
 const d=nearest.x-pup.x;pup.age+=dt;pup.t+=dt*11;pup.bite=Math.max(0,pup.bite-dt);
 if(Math.abs(d)>2)pup.dir=Math.sign(d);pup.x+=Math.sign(d)*Math.min(Math.abs(d),dt*162);
 if(!pup.bite&&Math.abs(nearest.x-(pup.x+pup.dir*7))<=12&&nearest.y+nearest.r>=ground-16){pop(balls.indexOf(nearest));pup.bite=.35;}
 if(pup.age>9||!balls.some(b=>b.k===0))resetDog();
}
const dogFrames=Array.from({length:8},(_,i)=>{
 const c=surface(140,96),g=c.getContext('2d');g.scale(4,4);g.translate(17,21);const stride=Math.sin(i*Math.PI/4);
 const coat=g.createLinearGradient(0,-13,0,1);coat.addColorStop(0,'#f1b258');coat.addColorStop(.48,'#cc854a');coat.addColorStop(1,'#945737');
 function shape(d,fill){const p=new Path2D(d);g.fillStyle=fill;g.fill(p);g.strokeStyle='#553f43';g.lineWidth=.53;g.stroke(p);}
 function leg(x,f,col){g.save();g.translate(x,-4);g.rotate(f*.50);shape('M-1.8 -1 Q0 -2 1.4 0 L1.4 3 Q3 3.5 2.4 4.2 L-.7 4.2Z',col);g.restore();}
 leg(-6,-stride,'#aa7653');leg(4,stride,'#aa7653');
 shape('M-7 -8 Q-14 -8 -14 -14 Q-11 -14 -9 -11 L-5 -10Z','#f8d496');shape('M-10 -7 Q-9 -12 -2 -11 L5 -12 Q10 -12 9 -6 Q8 -2 2 -2 L-6 -2 Q-10 -2 -10 -7Z',coat);
 leg(-6,stride,'#ffdb9e');leg(5,-stride,'#fff0ce');
 shape('M3 -12 L2 -20 Q6 -20 8 -16 L12 -19 L12 -13 Q14 -11 15 -10 L15 -8 Q12 -5 7 -6 Q4 -7 3 -12Z',coat);
 shape('M6 -8 Q10 -9 11 -12 Q13 -11 15 -10 L16 -9 Q15 -6 10 -6Z','#fff2d6');shape('M3 -19 L6 -16 L4 -15Z','#a95a59');
 g.fillStyle='#2a2c37';g.beginPath();g.arc(11,-12,.95,0,7);g.arc(15.3,-9.5,1,0,7);g.fill();g.fillStyle='white';g.fillRect(11,-12.5,.45,.45);
 shape('M3 -10 Q6 -7 9 -7 L6 -4 L5 -6Z','#258cb0');return c;
});
function drawDog(){if(!pup)return;const i=lowGraphics?0:Math.floor(pup.t)%8;ctx.save();ctx.translate(pup.x,ground-(lowGraphics?0:Math.abs(Math.sin(pup.t))*.8));ctx.scale(pup.dir,1);ctx.drawImage(dogFrames[i],-17,-21,35,24);ctx.restore();}
