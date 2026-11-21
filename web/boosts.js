'use strict';
// Integer weights out of 900 represent every intermediate stage exactly:
// e.g. 11% -> 25% adds 14 units per level, without rounding percentages.
const lootKinds=['arrows','shield','speed','clock','bomb','green','life'];
const lootCurves={ball:[11,25,5,11],gull:[8,15,5,8],brick:[5,15,5,15]};
function lootWeight(source,kind,level){
 if(kind==='life')return 9;
 const rates=lootCurves[source],i=kind==='green'?2:0;
 return rates[i]*9+(rates[i+1]-rates[i])*level;
}
// Plan distinct pop numbers across the split tree, excluding the stage-clear pop.
function planDrops(level,starters,random=Math.random){
 const total=starters.reduce((sum,b)=>sum+2**(b.k+1)-1,0);
 const slots=Array.from({length:total-1},(_,i)=>i+1),plan=new Map();
 for(const kind of lootKinds){
   const chance=lootWeight('ball',kind,level)/900;
   for(let n=0;n<(kind==='life'?1:2)&&slots.length;n++){
     if(random()>=chance)break;
     plan.set(slots.splice(Math.floor(random()*slots.length),1)[0],kind);
   }
 }
 return plan;
}
function dropSourceLoot(source,x,y,random=Math.random){
 if(source!=='brick'&&source!=='gull'||source==='brick'&&overtime)return;
 // Disjoint intervals preserve each item's marginal chance without ever
 // paying two boxes for one shot. Unallocated intervals award nothing.
 const roll=random();let end=0;
 for(const kind of lootKinds){
   if(overtime&&kind!=='life')continue;
   end+=lootWeight(source,kind,stage);if(roll<end/900){
     dropBoost(kind,x,y,source==='brick'?1:kind==='life'?.5:.325);return;
   }
 }
}
// Rear flame and near fringe share a boot anchor and sway as one volume. The
// near pass draws only the flame base so the face and both hands stay clear.
const groundGlow=surface(96,24);
{
 const g=groundGlow.getContext('2d');g.scale(48,12);
 const light=g.createRadialGradient(1,1,0,1,1,1);
 light.addColorStop(0,'#9bedffc2');light.addColorStop(.46,'#438aff68');light.addColorStop(1,'#245aff00');g.fillStyle=light;g.fillRect(0,0,2,2);
}
const greenIcon=document.getElementById('green-icon');
const greenGlow=surface(96,24);
{const g=greenGlow.getContext('2d');g.drawImage(groundGlow,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#8dffab';g.fillRect(0,0,96,24);}
function heroAura(){return greenLeft>0?(shield?3:2):shield?1:0;}
const goldIcon=document.getElementById('gold-icon');
// A small cached loop: paired forked discharges orbit the flame at different
// heights. No blur filter, random path building or full-screen flash per frame.
let goldArcs;
function drawLightning(w,h){
 if(!goldArcs)goldArcs=Array.from({length:12},(_,i)=>{
   const arc=new Path2D();for(const side of [-1,1]){
     const a=i*Math.PI/6+(side>0?0:2.4),x=side*(15.8+3*Math.cos(a)),y=-47+9*Math.sin(a);
     arc.moveTo(x-side*6,y-9);arc.lineTo(x+side*3,y-3);arc.lineTo(x-side*1.5,y);
     arc.lineTo(x+side*4,y+7);arc.lineTo(x,y+6);arc.lineTo(x-side*2,y+15);arc.lineTo(x-side*7,y+20);
     arc.moveTo(x+side*2,y+4);arc.lineTo(x+side*6,y+2);arc.lineTo(x+side*4,y-2);
   }
   return arc;
 });
 const arc=goldArcs[Math.floor(tick*12)%12];ctx.save();ctx.scale(w/34,h/54);
 ctx.lineJoin='miter';ctx.strokeStyle='#ffce28';ctx.lineWidth=2.2;ctx.stroke(arc);
 ctx.strokeStyle='#ffffd9';ctx.lineWidth=.84;ctx.stroke(arc);ctx.restore();
}
function drawShieldLayer(actor,front,aura,opacity){
 const icon=aura===3?goldIcon:aura===2?greenIcon:auraIcon;
 if(!icon.naturalWidth)return;
 const wave=Math.sin(actor.phase*Math.PI/4),run=actor.moving?1:0;
 const h=54+1.2*Math.sin(tick*7)+run*1.6*Math.abs(wave)+2*actor.turn;
 const w=34+2*actor.turn+1.4*Math.sin(tick*9)+actor.kick*2;
 ctx.save();const v=clearProgress(),scale=1.2*celebrationScale();ctx.translate(actor.x,actor.feet+1+(pup?(ground-actor.feet)*v*v*(3-2*v):0));ctx.scale(scale,scale);
 ctx.globalAlpha=opacity;if(!front&&aura!==3)ctx.drawImage(aura===2?greenGlow:groundGlow,-21,-4,42,8);
 ctx.transform(1,0,actor.face*run*(.075+.035*wave),1,0,0);
 if(!front){ctx.globalAlpha=(aura===3?1:.82)*opacity;ctx.drawImage(icon,-w/2,-h,w,h);}
 else{
   if(aura===3)drawLightning(w,h);
   const ih=icon.naturalHeight,frac=.14;
   ctx.globalAlpha=.60*opacity;ctx.drawImage(icon,0,ih*(1-frac),icon.naturalWidth,ih*frac,-w/2,-h*frac,w,h*frac);
 }
 ctx.restore();
}
let breakY=0;
function drawShieldBreak(x,p){
 if(!auraIcon.naturalWidth)return;
 const crack=Math.min(1,p/.22),fly=Math.max(0,(p-.16)/.84),ease=1-(1-fly)**2;
 ctx.save();ctx.translate(x,breakY-31);ctx.scale(1.2,1.72);
 // The unchanged aura fractures along radial seams, then separates into
 // eight lit pieces. Leave a bright leading edge as each shard spins away.
 for(let i=0;i<8;i++){
   const a=i*Math.PI/4-.4,b=a+Math.PI/4,m=(a+b)/2;
   ctx.save();ctx.translate(Math.cos(m)*ease*19,Math.sin(m)*ease*19+fly*fly*7);
   ctx.rotate((i%2?1:-1)*fly*.38);ctx.globalAlpha=(1-fly)**1.2;
   ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,29,a,b);ctx.closePath();ctx.clip();
   ctx.drawImage(auraIcon,-18,-20,36,40);ctx.strokeStyle='#c4f6ff';ctx.lineWidth=1.15*(1-fly);
   ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a+.10)*8*crack,Math.sin(a+.10)*8*crack);ctx.lineTo(Math.cos(a)*18*crack,Math.sin(a)*18*crack);ctx.stroke();ctx.restore();
 }
 ctx.globalAlpha=.8*(1-p);ctx.strokeStyle='#66caff';ctx.lineWidth=1.6*(1-p);ctx.beginPath();ctx.arc(0,0,14+24*p,0,2*Math.PI);ctx.stroke();ctx.restore();
}
// Cache the bevels and inlaid original item art, not just a flat icon square.
const crates=new Map();
function crateTile(kind){
 const icon=kind==='bomb'?$('bomb-icon'):kind==='clock'?$('clock-icon'):kind==='green'?greenIcon:kind==='shield'?auraIcon:kind==='speed'?bootsIcon:upgradeIcon;
 let c=crates.get(kind);if(!c&&(kind==='life'||icon.naturalWidth)){
   c=surface(192,192);const g=c.getContext('2d');g.scale(2,2);g.imageSmoothingQuality='high';
   const ink='#d3b784';
   function panel(path,...colors){const grad=g.createLinearGradient(10,5,73,88);colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));g.fillStyle=grad;g.fill(new Path2D(path));}
   panel('M4 12L8 9 92 13 88 16Z','#fff2be',ink,'#a97441');panel('M88 16L92 13 92 88 88 91Z','#8f9ba2','#34485d','#233042');
   panel('M4 12L88 16 88 91 4 87Z',ink,'#958978','#422f36');
   g.save();g.transform(1.26,.061,0,1.23,5,12);g.fillStyle='#203347';g.fillRect(2,2,61,57);if(kind==='life'){g.save();g.translate(7,6);g.scale(2,2);g.fillStyle='#ff526d';g.fill(new Path2D(document.querySelector('#i-heart path').getAttribute('d')));g.restore();}else g.drawImage(icon,3,3,59,55);
   for(const x of [0,61])for(const y of [1,55]){g.fillStyle='#382e35';g.fillRect(x,y+1,4,4);g.fillStyle='#fff2bd';g.fillRect(x,y,3,2);}g.restore();crates.set(kind,c);
 }
 return c;
}
function drawCrate(p){const c=crates.get(p.kind)||crateTile(p.kind);
 if(c){const d=pickupRadius*.95*1.15*.85*.60*1.30;ctx.save();ctx.imageSmoothingQuality='high';ctx.drawImage(c,p.x-d*.98,p.y-d*.99,d*1.96,d*2);ctx.restore();}
}
