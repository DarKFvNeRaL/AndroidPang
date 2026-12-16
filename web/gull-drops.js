'use strict';
// Separate from kill loot: these fall from living birds and expire five
// active-play seconds after release (not five seconds after landing).
const snackArt=document.getElementById('gull-drop-art'),snackRadius=7;
let snacks=[],snackBreaks=[],shotLock=0;
function tryGullDrop(g,dt){
 if(g.scared||g.y>H||g.y<0||g.x<0||g.x>W)return;
 g.dropWait-=dt;if(g.dropWait>0)return;
 g.dropWait=1.2+Math.random()*1.8;
 const roll=Math.random(),chance=.05*1.03;
 const kind=roll<chance?3:!overtime&&roll<2*chance?Math.floor(Math.random()*3):-1;
 if(kind>=0)snacks.push({kind,x:clamp(g.x,snackRadius,W-snackRadius),y:g.y,vy:7.5*.65,age:0});
}
function moveSnacks(dt){
 shotLock=Math.max(0,shotLock-dt);
 for(let $i56=0,$a56=snacks,p;$i56<$a56.length&&((p=$a56[$i56]),true);$i56++){p.age+=dt;p.vy+=117.5*.65*dt;p.y=Math.min(ground-snackRadius,p.y+dt*p.vy);}
 if(snacks.length)retain(snacks,p=>p.age+1e-9<5);
}
function resolveSnack(i,shot){
 const [p]=snacks.splice(i,1),poop=p.kind===3,value=poop?(shot?1000:0):75;
 if(!shot&&poop&&(greenLeft||invul>0))return; // round 13: the 2 s immunity also eats it
 if(value)points(value);else shotLock=2;
 if(value)labels.push({x:p.x,y:p.y-snackRadius,t:.85,text:'+'+value});if(shot)snackBreaks.push({x:p.x,y:p.y,k:p.kind,t:0,spin:Math.random()*Math.PI*2});
 sfx(shot?'balloon':poop?'fart':'crunch');
}
function collectSnacks(){for(let i=snacks.length-1;i>=0;i--){const p=snacks[i];if(Math.abs(p.x-player.x)<=9+snackRadius&&p.y+snackRadius>=player.feet-heroHeight&&p.y-snackRadius<=player.feet)resolveSnack(i,false);}}
function drawSnacks(){if(!snackArt.naturalWidth)return;for(let $i57=0,$a57=snacks,p;$i57<$a57.length&&((p=$a57[$i57]),true);$i57++){const top=snackRadius-18*groundAlphaBottom(snackArt,p.kind*128,0,128,128);ctx.save();ctx.translate(p.x,p.y);if(p.y<ground-snackRadius)ctx.rotate(.16*Math.sin(p.age*6));ctx.drawImage(snackArt,p.kind*128,0,128,128,-9,top,18,18);ctx.restore();}}

// Material-specific cut surfaces: citrus pulp/rind, a pale berry core,
// crescent peel and sticky brown clumps. Draw the detail once, not per hit.
const snackFragments=[['#ed8517','#ffd552','#fff2ad'],['#b12447','#ff655e','#ffeab3'],['#c79123','#ffe674','#fff7cb'],['#613422','#aa683f','#d39c68']].map(([rim,core,accent],k)=>{
 const c=surface(48,48),g=c.getContext('2d');const shape=new Path2D([
 'M6 13Q19 2 41 12L26 40Q24 43 22 39Z','M8 12Q22 2 38 14Q43 25 22 42Q16 35 8 12Z',
 'M5 28Q21 32 33 8L39 7Q35 36 18 39Q10 39 5 28Z','M7 26Q1 15 14 14Q12 4 24 10Q40 7 38 21Q48 33 32 38Q23 44 17 35Q5 37 7 26Z'][k]);
 const fill=g.createLinearGradient(10,5,33,42);fill.addColorStop(0,accent);fill.addColorStop(.38,core);fill.addColorStop(1,rim);g.fillStyle=fill;g.strokeStyle=rim;g.lineWidth=3;g.fill(shape);g.stroke(shape);g.clip(shape);g.strokeStyle=accent;g.lineWidth=1.5;
 if(k===0){for(let j=0;j<5;j++){g.beginPath();g.moveTo(24,37);g.lineTo(8+j*7,10);g.stroke();}}
 else if(k===1){g.fillStyle=accent;for(const [x,y] of [[13,16],[21,13],[32,18],[19,25],[27,29]])g.fillRect(x,y,1.7,3);}
 else{g.beginPath();g.moveTo(10,29);g.quadraticCurveTo(23,k===2?38:22,34,k===2?14:18);g.stroke();}
 return c;});
function advanceSnackBreaks(dt){for(let $i58=0,$a58=snackBreaks,b;$i58<$a58.length&&((b=$a58[$i58]),true);$i58++)b.t+=dt;if(snackBreaks.length)retain(snackBreaks,b=>b.t<.55);}
function drawSnackBreaks(){for(let $i59=0,$a59=snackBreaks,b;$i59<$a59.length&&((b=$a59[$i59]),true);$i59++){const t=b.t,u=t/.55,goo=b.k===3;
 ctx.save();ctx.translate(b.x,b.y);ctx.globalAlpha=(1-u*u);
 if(u<.28){ctx.lineWidth=(1-u)*1.6;ctx.strokeStyle=goo?'#b27c53':'#fff2bc';ctx.beginPath();ctx.ellipse(0,0,3+u*46,2+u*33,-.3,0,Math.PI*2);ctx.stroke();}
 for(let i=0;i<12;i++){const a=b.spin+i*2.4,v=(goo?31:42)+(i%5)*8,x=Math.cos(a)*t*v,y=Math.sin(a)*t*v+105*t*t-19*t;
   ctx.save();ctx.translate(x,y);ctx.rotate(a+t*(i%2?5:-6));
   if(i%3===0){const w=(goo?8:10)*(1-u*.3);ctx.drawImage(snackFragments[b.k],-w/2,-w/2,w,w);}
   else{ctx.fillStyle=['#ffae26','#dc2841','#ffe17a','#935631'][b.k];ctx.beginPath();ctx.ellipse(0,0,2.2*(1-u*.5),.94*(1-u*.45),0,0,Math.PI*2);ctx.fill();}
   ctx.restore();}ctx.restore();}}
