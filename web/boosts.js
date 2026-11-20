'use strict';
// Sample distinct pop numbers across the whole split tree (not just opening
// balls). Exclude the final pop: a pickup should still be useful when it lands.
function planDrops(level, starters, random=Math.random){
 const difficulty=level/9;
 const total=starters.reduce((sum,b)=>sum+2**(b.k+1)-1,0);
 const slots=Array.from({length:total-1},(_,i)=>i+1), plan=new Map();
 function place(kind){
   const [index]=slots.splice(Math.floor(random()*slots.length),1);plan.set(index,kind);
 }
 if(random()<.75+.20*difficulty)place('arrows');
 if(random()<.48+.42*difficulty){
   place('shield');
   if(random()<.08+.36*difficulty)place('shield');
 }
 return plan;
}
// Use the supplied lightning artwork with its black matte removed, so the
// player and scenery remain visible through the middle of the aura.
function drawShield(x, progress=null){
 if(!auraIcon.naturalWidth)return;
 const breaking=progress!==null,p=progress||0;
 const w=breaking?49+44*p:49+1.8*Math.sin(tick*9),h=breaking?66+19*p:66+2*Math.sin(tick*7);
 ctx.save();ctx.globalAlpha=breaking?(1-p)**1.4:.93;
 ctx.drawImage(auraIcon,x-w/2,ground+2-h,w,h);
 if(breaking){ctx.strokeStyle='#fff5a3';ctx.lineWidth=1.6*(1-p);ctx.beginPath();ctx.ellipse(x,ground-25,18+32*p,22+19*p,0,0,2*Math.PI);ctx.stroke();}
 ctx.restore();
}
