'use strict';
// Put conspicuous motion in the game frame itself. A WebView that displays
// just the first frame of the animated water still gets a fully moving bay.
let bayTime=0;
const narrowHarbor=matchMedia('(max-width:700px)');
const shipX=t=>W*(.09+.95*((t/32+.40)%1));
const yacht=surface(192,144), brush=yacht.getContext('2d');
brush.scale(3,3);brush.translate(31,40);
function paintBoat(d,color,edge){const p=new Path2D(d);brush.fillStyle=color;brush.fill(p);if(edge){brush.strokeStyle=edge;brush.lineWidth=.9;brush.stroke(p);}}
paintBoat('M-20 -3 Q0 0 22 -5 L15 2 Q-5 6 -16 0Z','#65434a','#493748');
paintBoat('M-21 -3 Q0 0 22 -5 L21 -3 Q1 2 -20 -1Z','#ffe4ac');
paintBoat('M-1 -35 L.2 -36 1 0 -.2 0Z','#574657');
paintBoat('M-1 -35 Q-6 -18 -18 -7 L-1 -9Z','#ffe2ae','#ccad93');
paintBoat('M1 -34 Q12 -20 18 -9 L2 -7Z','#db6956','#a65553');
paintBoat('M3 -27 Q9 -20 14 -12 L3 -14Z','#ffbf86');
paintBoat('M0 -36l7 2 -7 1Z','#b34942');
// Cache a stroke strip once. Perspective, different periods and fade create
// three distinct rows of whitecaps without repainting the whole panorama.
const surf=surface(480,18), sg=surf.getContext('2d');sg.strokeStyle='#d3fff5';sg.lineWidth=1.65;sg.lineCap='round';
for(let x=0,i=0;x<480;i++){
  const w=13+9*Math.sin(i*1.6),y=9+2*Math.sin(i*3);sg.beginPath();sg.moveTo(x,y);sg.quadraticCurveTo(x+w*.46,y-4,x+w,y-1);sg.stroke();x+=w+12+6*Math.cos(i);
}
// The baked ray lookup follows the same panoramic crop as the painted sky.
const reflectionArt=document.getElementById('water-reflections');
const lightLayer=document.getElementById('water-light').getContext('2d');
let lastReflection=-1;
function waterLight(t){
 if(!reflectionArt.naturalWidth)return;
 // Composite a tiny layer at 15 Hz; the browser scales it with the backdrop,
 // instead of blending two translucent Full HD water bands every game frame.
 const phase=Math.floor(t*15)%24,id=stage*24+phase;if(id===lastReflection)return;lastReflection=id;
 const f=Math.floor(phase/3),u=(phase%3)/3;
 lightLayer.clearRect(0,0,320,68);
 lightLayer.globalAlpha=1-u;lightLayer.drawImage(reflectionArt,f*320,stage*68,320,68,0,0,320,68);
 if(u){lightLayer.globalAlpha=u;lightLayer.drawImage(reflectionArt,((f+1)%8)*320,stage*68,320,68,0,0,320,68);}
}
function drawHarborLife(){
  const t=bayTime, x=shipX(t),water=.675*H;
  ctx.save();if(!lowGraphics){waterLight(t);
  // Animate the reflection below the current sun or moon. Map the cropped
  // panorama into field coordinates on narrow screens, just like the art.
  const lx=stages[stage].light[0], lightX=W*(narrowHarbor.matches?lx*1.16-.09:lx);
  ctx.fillStyle=stage<7?'#fff3ba':'#b9deff';
  for(let i=0;i<12;i++){
    const p=(i+.55)/12,wave=Math.sin(t*2.1+i*1.8);
    ctx.globalAlpha=(.10+.11*(1+wave))*(1-.4*p);
    ctx.fillRect(lightX+(wave*4-5)*(1+p),H*(.55+.25*p),8+6*p+2*wave,.65+p*.4);
  }
  for(let i=0;i<3;i++){
    const p=(t/(3.2+i*.6)+i*.37)%1;
    ctx.globalAlpha=.48*Math.sin(Math.PI*p)**2;
    const y=H*(.73+i*.032)+p*3;
    for(let at=-170+22*p+i*27;at<W;at+=240)ctx.drawImage(surf,at,y,240,9);
  }
  // Reflect the moving sail silhouette, with a phase offset per wave band.
  ctx.save();ctx.translate(x,water+1);ctx.scale(.73,-.32);
  for(let i=0;i<5;i++){ctx.globalAlpha=.23-.029*i;ctx.drawImage(yacht,0,110-i*18,192,18,-31+Math.sin(t*3+i)*1.8,-(i+1)*5,64,5);}
  ctx.restore();}ctx.globalAlpha=1-stage*.045;ctx.translate(x,water);ctx.scale(.73,.73);
  ctx.strokeStyle='#d7fff1';ctx.lineWidth=1.3;ctx.beginPath();const trail=4*Math.sin(4*t);
  ctx.moveTo(-39+trail,3);ctx.quadraticCurveTo(-26,6,-15,2);ctx.moveTo(-31,6);ctx.lineTo(-19+trail,6);ctx.stroke();
  ctx.translate(0,1.7*Math.sin(2.4*t));ctx.rotate(.055*Math.sin(2.4*t+.8));ctx.drawImage(yacht,-31,-40,64,48);
  if(stage>=7){ctx.globalAlpha=.85+.14*Math.sin(3*t);ctx.fillStyle='#ffe0a1';ctx.beginPath();ctx.arc(8,-4,1.6,0,Math.PI*2);ctx.fill();}ctx.restore();
  drawDolphins();
  const flight=W*(1.08-1.18*((t/22+.48)%1));ctx.save();ctx.strokeStyle='#596278';ctx.lineWidth=1.25;ctx.lineCap='round';
  for(let i=0;i<2;i++){
    const gx=flight+16*i,gy=H*(.20-.024*i)+3*Math.sin(t*.72+i),span=6-i*1.5,wing=3*Math.sin(t*5.4+i)-1.3;
    ctx.beginPath();ctx.moveTo(gx-span,gy+wing);ctx.quadraticCurveTo(gx-2,gy-2,gx,gy+1);ctx.quadraticCurveTo(gx+3,gy-2,gx+span,gy+wing);ctx.stroke();
  }ctx.restore();
}

// An occasional pair crosses the near water on one heading. Their clock
// counts active play, not render frames, and never participates in collisions.
let dolphinWait=18+Math.random()*20,dolphinAge=-1,dolphinDir=1;
const dolphinPass=12;
function advanceDolphins(dt){
 if(dolphinAge<0){dolphinWait-=dt;if(dolphinWait>0)return;dolphinDir=Math.random()<.5?-1:1;dolphinAge=0;}
 else if((dolphinAge+=dt)>=dolphinPass){dolphinAge=-1;dolphinWait=52+36*Math.random();}
}
let dolphinTile;
function dolphinArt(){
 if(dolphinTile)return dolphinTile;
 const c=surface(204,108),g=c.getContext('2d');g.scale(4,4);g.translate(26,17);
 function fill(color,path){g.fillStyle=color;g.fill(new Path2D(path));}
 const skin=g.createLinearGradient(0,-9,0,6);for(const [at,col] of [[0,'#adcbd2'],[.2,'#748f9f'],[.49,'#496d7f'],[.72,'#79969e'],[1,'#d1dcce']])skin.addColorStop(at,col);
 fill('#47677a','M-6 -5 Q-3 -9 -4 -14 Q1 -13 4 -5Z');
 fill(skin,'M-20 6 Q-15 0 -10 -5 Q0 -12 11 -7 Q16 -6 17 -2 L22 -2 Q24 -1 20 0 L15 1 Q10 5 2 4 Q-9 2 -17 7 L-20 10 Q-21 7 -25 6 Q-22 5 -20 6Z');
 fill('#c1d3d3','M-8 1 Q3 4 12 0 Q15 -1 20 -1 Q16 1 13 2 Q4 6 -8 1Z');
 fill('#426475','M4 1 Q3 7 -4 10 Q-1 5 -1 2Z');
 fill('#b4cdd3','M-12 -3 Q0 -12 11 -6 Q2 -9 -12 -3Z');
 fill('#243b4a','M11 -3 Q12 -4 13 -3 Q12 -1 11 -3Z');dolphinTile=c;return c;
}
function drawDolphins(){
 if(lowGraphics||dolphinAge<0||!['playing','paused','clear'].includes(mode))return;
 const t=dolphinAge,lead=-55+(W+157)*t/dolphinPass;
 for(let j=1;j>=0;j--){const at=lead-j*48,x=dolphinDir>0?at:W-at,water=H*(j?.762:.79);
   if(x< -30||x>W+30)continue;
   const phase=t*3.12-j*1.45,lift=4.6*Math.sin(phase),s=j?.73:.9;
   ctx.save();ctx.translate(x,water);ctx.scale(dolphinDir*s,s);ctx.globalAlpha=.9-stage*.034;
   // Clip to a level surface: a submerged flank disappears before the fin.
   ctx.save();ctx.beginPath();ctx.rect(-32,-26,64,26);ctx.clip();ctx.translate(0,3-lift);ctx.rotate(-.23*Math.cos(phase));ctx.drawImage(dolphinArt(),-26,-17,51,27);ctx.restore();
   ctx.strokeStyle='#d5f3e8';ctx.lineWidth=.74;ctx.globalAlpha=.45+.18*Math.cos(phase);ctx.beginPath();ctx.moveTo(-29,1.5);ctx.quadraticCurveTo(-17,3,-9,.3);ctx.moveTo(6,.4);ctx.quadraticCurveTo(10,1.4,15,.3);ctx.stroke();ctx.restore();
 }
}
