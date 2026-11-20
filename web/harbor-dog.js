'use strict';
// A visiting harbor corgi. Visits are rolled against active time with prey,
// never against rendered frames; at 30 seconds rescue overrides the roll. It has no collision with hero, birds or loot.
let pup=null,pupWait=0;
function resetDog(){pup=null;pupWait=4+Math.random()*12;}
function advanceDog(dt){
 let nearest=null,dist=Infinity;for(const b of balls){if(b.k!==0)continue;const d=Math.abs(b.x-(pup?pup.x:W/2));if(d<dist){dist=d;nearest=b;}}
 const rescue=time<=30;
 if(!nearest&&!rescue){if(pup)resetDog();return;}
 if(!pup){if(!rescue){pupWait-=dt;if(pupWait>0)return;pupWait=4+Math.random()*8;if(Math.random()>=.42)return;}
   const dir=Math.random()<.5?1:-1;pup={x:dir>0?0:W,dir,t:0,age:0,bite:0};}
 const d=(nearest?nearest.x:clamp(player.x-24,15,W-15))-pup.x;pup.age+=dt;pup.bite=Math.max(0,pup.bite-dt);
 if(Math.abs(d)>2)pup.dir=Math.sign(d);const dx=Math.sign(d)*Math.min(Math.abs(d),dt*162);pup.x+=dx;pup.t+=Math.abs(dx)*.48;
 if(nearest&&!pup.bite&&Math.abs(nearest.x-(pup.x+pup.dir*7))<=12&&nearest.y+nearest.r>=ground-16){pop(balls.indexOf(nearest));pup.bite=.35;}
 if(!rescue&&(pup.age>9||!balls.some(b=>b.k===0)))resetDog();
}
const pupAtlas=document.getElementById('pup-art');
function drawDog(){if(!pup||!pupAtlas.naturalWidth)return;
 const f=lowGraphics?0:pup.bite>0?16+Math.min(7,Math.floor((.35-pup.bite)*8/.35)):Math.floor(pup.t)%16;
 drawGroundShade(pup.x,ground,11,2,.55);ctx.save();ctx.translate(pup.x,ground);ctx.scale(pup.dir,1);
 ctx.drawImage(pupAtlas,f%6*144,(f/6|0)*144,144,144,-20,-30,40,40);ctx.restore();}
