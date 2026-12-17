'use strict';
// Integer weights out of 900 represent every intermediate stage exactly:
// e.g. 11% -> 25% adds 14 units per level, without rounding percentages.
const lootKinds=['arrows','shield','speed','clock','bomb','green','life'];
// One random brick life drop per world per run; gold bricks bypass this.
let randomBrickLifeWorlds=new Set();
function resetRandomBrickLives(){randomBrickLifeWorlds.clear();}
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
 for(let $i54=0,$a54=lootKinds,kind;$i54<$a54.length&&((kind=$a54[$i54]),true);$i54++){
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
 for(let $i55=0,$a55=lootKinds,kind;$i55<$a55.length&&((kind=$a55[$i55]),true);$i55++){
   if(overtime&&kind!=='life')continue;
   end+=lootWeight(source,kind,stage);if(roll<end/900){
     if(source==='brick'&&kind==='life'){
       if(randomBrickLifeWorlds.has(world))return;
       randomBrickLifeWorlds.add(world);
     }
     dropBoost(kind,x,y,source==='brick'?1:kind==='life'?.5:.325);return;
   }
 }
}
// The active effect has a ground glow and a gently swaying flame.
const groundGlow=surface(96,24);
{
 const g=groundGlow.getContext('2d');g.scale(48,12);
 const light=g.createRadialGradient(1,1,0,1,1,1);
 light.addColorStop(0,'#9bedffc2');light.addColorStop(.46,'#438aff68');light.addColorStop(1,'#245aff00');g.fillStyle=light;g.fillRect(0,0,2,2);
}
const greenIcon=document.getElementById('green-icon');
const greenGlow=surface(96,24);
{const g=greenGlow.getContext('2d');g.drawImage(groundGlow,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#59ff41';g.fillRect(0,0,96,24);}
// Gold needs its own pool of light for the same reason green does: the blue
// glow under a golden aura read as a colour clash.
const goldGlow=surface(96,24);
{const g=goldGlow.getContext('2d');g.drawImage(groundGlow,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#ffc23d';g.fillRect(0,0,96,24);}
// Time manipulation wraps the hero in a fruit-orange aura with its own pool.
const orangeAuraIcon=document.getElementById('clock-icon');
const orangeGlow=surface(96,24);
{const g=orangeGlow.getContext('2d');g.drawImage(groundGlow,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#ffa43d';g.fillRect(0,0,96,24);}
const auraGlow={1:groundGlow,2:orangeGlow,3:greenGlow,4:goldGlow};
// Aura dominance order: blue < orange < green < yellow. A running clock
// shows orange over a bare shield; green invincibility outranks both, and
// shield+green still fuses to gold lightning.
function heroAura(){return greenLeft>0?(shield?4:3):clockLeft>0?2:shield?1:0;}
const goldIcon=document.getElementById('gold-icon');
// Draw the aura as two overlapping halves whose heights breathe out of phase.
// One image per side keeps it to two drawImage calls a pass and makes the
// silhouette irregular instead of a mirrored, perfectly symmetric flame.
// Both halves are anchored at the player position while the tips flicker.
function auraHalves(icon,sx,sy,sw,sh,dx,dy,dw,dh,alpha,t){
 const hw=sw/2,ov=dw*.035;
 const g1=1+.055*Math.sin(t*6.1),g2=1+.055*Math.sin(t*6.1+2.4);
 const wx=1.2*Math.sin(t*4.3),wxb=1.2*Math.sin(t*4.3+1.7);
 // Align each painted half to the feet, not the bottom of its transparent
 // source rectangle. Breathing still changes only height; size is unchanged.
 const sourceY=Math.floor(sy),sourceH=Math.ceil(sy+sh)-sourceY;
 const alphaBase=x=>{
  const edge=sourceY+groundAlphaBottom(icon,x,sourceY,hw,sourceH)*sourceH;
  return Math.max(0,Math.min(1,(edge-sy)/sh));
 };
 const bottom1=alphaBase(sx),bottom2=alphaBase(sx+hw);
 ctx.globalAlpha=alpha;
 ctx.drawImage(icon,sx,sy,hw,sh,dx+wx,-dh*g1*bottom1,dw/2+ov,dh*g1);
 ctx.drawImage(icon,sx+hw,sy,hw,sh,dx+dw/2-ov+wxb,-dh*g2*bottom2,dw/2+ov,dh*g2);
}
function drawShieldLayer(actor,front,aura,opacity){
 const icon=aura===4?goldIcon:aura===3?greenIcon:aura===2?orangeAuraIcon:auraIcon;
 if(!icon.naturalWidth)return;
 const hl=(54+1.2*Math.sin(tick*7))*1.075*HERO_SCALE; // V5.4.1: Marcos +10%
 const w=(47+1.4*Math.sin(tick*9))*HERO_SCALE;
 // User-requested trim: every aura except the bolted gold flame reads 15%
 // smaller around the same anchored feet point. Being hurt always uses the
 // hero hitbox; only the gold flame's ball contact follows this drawn outline
 // (game.js goldAuraBoxes, round 9), so keep the two in step.
 const fit=aura===4?1.2:1.2*.85;
 ctx.save();ctx.translate(actor.x,actor.feet+3);ctx.scale(fit,fit);
 ctx.globalAlpha=opacity;
 if(!front){
   ctx.globalAlpha=.60*opacity;
   ctx.drawImage(auraGlow[aura]||groundGlow,-21,-4,42,8);
 }
 if(aura===4){
   // Each frame has a rising gold flame and branched plasma.
   const i=Math.floor(tick*16)%16,cw=icon.naturalWidth/4,ch=icon.naturalHeight/8;
   auraHalves(icon,i%4*cw,((i>>2)+(front?4:0))*ch,cw,ch,-w*.70,-hl*1.16,w*1.4,hl*1.18,
     front?.34*opacity:.60*opacity,tick);
 }else if(!front){
   auraHalves(icon,0,0,icon.naturalWidth,icon.naturalHeight,-w/2,-hl,w,hl,.60*opacity,tick);
 }else{
   // The near fringe uses only the base of the flame at low alpha.
   const ih=icon.naturalHeight,frac=.14;
   auraHalves(icon,0,ih*(1-frac),icon.naturalWidth,ih*frac,-w/2,-hl*frac,w,hl*frac,.30*opacity,tick);
 }
 ctx.restore();
}
// A tiny cached animation avoids a per-frame blur or full-screen light pass.
// Each boot uses the same twelve flame drawings at a different phase.
let speedFireAtlas=null;
function speedFireTiles(){
 if(speedFireAtlas)return speedFireAtlas;
 const cellW=72,cellH=96;speedFireAtlas=surface(cellW*12,cellH);
 const g=speedFireAtlas.getContext('2d');g.scale(2,2);
 for(let i=0;i<12;i++){
   const phase=i*Math.PI*2/12,sway=2.4*Math.sin(phase),height=2.5*Math.sin(phase*2+.7);
   g.save();g.translate(i*36,0);
   const glow=g.createRadialGradient(18,32,1,18,32,17);
   glow.addColorStop(0,'rgba(255,187,58,.38)');glow.addColorStop(.45,'rgba(255,104,12,.17)');glow.addColorStop(1,'rgba(255,76,0,0)');
   g.fillStyle=glow;g.fillRect(0,12,36,36);
   g.fillStyle='rgba(255,104,12,.82)';g.beginPath();g.moveTo(11,40);
   g.bezierCurveTo(7,34,11,28,10,23);g.bezierCurveTo(10,18,14+sway,14,15+sway,7+height);
   g.bezierCurveTo(19+sway,16,18,20,20,24);g.bezierCurveTo(23,20,24-sway,16,25-sway,13-height);
   g.bezierCurveTo(25,23,30,28,25,40);g.closePath();g.fill();
   g.fillStyle='rgba(255,207,74,.9)';g.beginPath();g.moveTo(14,40);
   g.bezierCurveTo(12,34,15,29,16+sway*.5,23+height*.5);
   g.bezierCurveTo(18,29,21,28,22,22-height*.4);
   g.bezierCurveTo(22,30,26,34,22,40);g.closePath();g.fill();
   g.fillStyle='rgba(255,248,185,.85)';g.beginPath();g.ellipse(18.5,37,2.6,3.2,0,0,Math.PI*2);g.fill();
   g.restore();
 }
 return speedFireAtlas;
}
function paintBootFlames(boots,opacity){
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=opacity;
 const atlas=speedFireTiles();
 boots.forEach((boot,i)=>{
   const frame=(Math.floor(tick*16)+i*5)%12;
   ctx.drawImage(atlas,frame*72,0,72,96,boot.x-8,boot.y-17.8,16,21.36);
 });
 ctx.restore();
}
// Back layer is in sprite-local coordinates, before the character is painted.
function drawSpeedBootBack(boots){paintBootFlames(boots,.68);}
function drawSpeedBootFire(){
 const boots=heroPaintRect?.boots;if(!speedBoots||!boots?.length)return;
 ctx.save();ctx.globalCompositeOperation='screen';
 // A faint contact reflection belongs to the actual ground/deck surface; it
 // disappears in midair or on the ladder rather than floating below the actor.
 if(!player.climb&&!player.falling){for(const boot of boots){
   ctx.globalAlpha=.18*Math.exp(-Math.abs(player.feet-boot.y)*.25);
   ctx.drawImage(goldGlow,boot.x-10,player.feet-1.2,20,3);
 }}
 ctx.restore();
 // A much softer front pass lights the boots without hiding their details.
 paintBootFlames(boots,.22);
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
// Immutable snapshots avoid replaying a complex Canvas2D display list whenever
// a pickup moves. Keep the original tile as a synchronous fallback until the
// snapshot is ready, or permanently when the browser cannot create one.
const crates=new Map(),crateSnapshots=new Map();
function cacheCrate(kind,tile){
 crates.set(kind,tile);
 if(typeof createImageBitmap==='function'){
   const pending=Promise.resolve().then(()=>createImageBitmap(tile)).then(bitmap=>{
     if(crates.get(kind)===tile)crates.set(kind,bitmap);else bitmap.close();
     return true;
   }).catch(()=>false).finally(()=>crateSnapshots.delete(kind));
   crateSnapshots.set(kind,pending);
 }
 return tile;
}
function crateTile(kind){
 const icon=kind==='bomb'?$('bomb-icon'):kind==='clock'?$('clock-icon'):kind==='green'?greenIcon:kind==='shield'?auraIcon:kind==='speed'?speedAuraIcon:upgradeIcon;
 let c=crates.get(kind);if(!c&&(kind==='life'||icon.naturalWidth)){
   c=surface(192,192);const g=c.getContext('2d');g.scale(2,2);g.imageSmoothingQuality='high';
   const ink='#d3b784';
   function panel(path,...colors){const grad=g.createLinearGradient(10,5,73,88);colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));g.fillStyle=grad;g.fill(new Path2D(path));}
   panel('M4 12L8 9 92 13 88 16Z','#fff2be',ink,'#a97441');panel('M88 16L92 13 92 88 88 91Z','#8f9ba2','#34485d','#233042');
   panel('M4 12L88 16 88 91 4 87Z',ink,'#958978','#422f36');
   g.save();g.transform(1.26,.061,0,1.23,5,12);g.fillStyle='#203347';g.fillRect(2,2,61,57);if(kind==='life'){g.save();g.translate(7,6);g.scale(2,2);g.fillStyle='#ff526d';g.fill(new Path2D(document.querySelector('#i-heart path').getAttribute('d')));g.restore();}else g.drawImage(icon,3,3,59,55);
   for(const x of [0,61])for(const y of [1,55]){g.fillStyle='#382e35';g.fillRect(x,y+1,4,4);g.fillStyle='#fff2bd';g.fillRect(x,y,3,2);}g.restore();cacheCrate(kind,c);
 }
 return c;
}
// Measure the painted lower edge (not the transparent image rectangle) once
// per sprite/source region. Grounded art can then meet the physics contact
// line without changing collision, timing, pickup sizes, or the scene plane.
const groundAlphaCache=new WeakMap();
function groundAlphaBottom(image,sx=0,sy=0,sw=image.width||image.naturalWidth,sh=image.height||image.naturalHeight){
 let cached=groundAlphaCache.get(image);const source=image.currentSrc||image.src||'';
 if(!cached||cached.source!==source){cached={source,regions:new Map()};groundAlphaCache.set(image,cached);}
 const key=[sx,sy,sw,sh].join(':');if(cached.regions.has(key))return cached.regions.get(key);
 let bottom=1;
 try{const c=surface(sw,sh),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,sx,sy,sw,sh,0,0,sw,sh);
  const data=g.getImageData(0,0,sw,sh).data;outer:for(let y=sh-1;y>=0;y--)for(let x=0;x<sw;x++)if(data[(y*sw+x)*4+3]>16){bottom=(y+1)/sh;break outer;}
 }catch{}cached.regions.set(key,bottom);return bottom;
}
function drawCrate(p){const c=crates.get(p.kind)||crateTile(p.kind);
 if(c){const d=pickupRadius*.95*1.15*.85*.60*1.30,h=d*2,top=p.y+pickupRadius-h*groundAlphaBottom(c);ctx.save();ctx.imageSmoothingQuality='high';ctx.drawImage(c,p.x-d*.98,top,d*1.96,h);ctx.restore();}
}
