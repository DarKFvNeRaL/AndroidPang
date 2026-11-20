'use strict';
// The same sky illuminates the clear-coated bubbles and the hero's gear.
const ballArt=document.getElementById('ball-art');
function surface(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function channels(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}
// Only upload the 160px cells actually used. Some Canvas2D backends rescale
// the whole multi-megabyte source even when drawing a tiny atlas subrect.
function cutTile(img,x,y,w,h){const c=surface(w,h);c.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h);return c;}
let tileStage=-1,ballTiles=[];
function ballTile(c){if(tileStage!==stage){ballTiles=[];tileStage=stage;}
 return ballTiles[c]??=cutTile(ballArt,c*160,stage*160,160,160);}
// Project the painted harbor sun onto a convex surface. The half-vector
// between the sun and camera slides across the glass as the object moves.
function sunNormal(x,y) {
  const [lx,ly]=stages[stage].light;
  const dx=lx-x/W, dy=ly-y/H, len=Math.hypot(dx,dy,.32);
  const scale=1/Math.sqrt(2*len*(len+.32));
  return [dx*scale,dy*scale];
}
const sunSpots = new Map();
function sunSpot() {
  if (sunSpots.has(stage)) return sunSpots.get(stage);
  const c=surface(64,64), g=c.getContext('2d'), halo=g.createRadialGradient(32,32,0,32,32,32);
  halo.addColorStop(0,'#fffcef'); halo.addColorStop(.23,stages[stage].sky);
  halo.addColorStop(.48,'#ffe6ac66'); halo.addColorStop(1,'#fff0bd00');
  g.fillStyle=halo;g.fillRect(0,0,64,64);sunSpots.set(stage,c);return c;
}
// A display-only override: children still inherit the original palette.
function visibleBallColor(b){return greenLeft>0?auraBallColor:b.c;}
// Two synchronized soft flashes; balls stay visible and green throughout.
function auraWarning(left){return left>0&&left<=1?Math.sin(2*Math.PI*left)**2:0;}
function drawBall(b,warning) {
  const color=visibleBallColor(b);
  // Lighting and reflection were baked at the original 160px sampling size.
  ctx.globalAlpha=.97;
  if(ballArt.naturalWidth)ctx.drawImage(ballTile(color),b.x-b.r,b.y-b.r,2*b.r,2*b.r);
  else{ctx.fillStyle=colors[color];ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,2*Math.PI);ctx.fill();}
  ctx.globalAlpha=1;
  if(warning>0){ctx.save();ctx.globalAlpha=.55*warning;ctx.fillStyle='#ccffcd';ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();ctx.restore();}
  if(lowGraphics)return; // Static sphere texture; no moving glints or light spill.
  const [nx,ny]=sunNormal(b.x,b.y), r=b.r*.19;
  ctx.drawImage(sunSpot(),b.x+nx*b.r-r,b.y+ny*b.r-r,2*r,2*r);
  // A little colored spill pools on the quay just before contact.
  const near = 1 - Math.min(1, Math.max(0,ground-b.y-b.r)/(2*b.r));
  if (near > 0) {
    ctx.save(); ctx.globalAlpha = .28*near; ctx.fillStyle = colors[color];
    ctx.beginPath(); ctx.ellipse(b.x, ground+1,b.r*(.25+.5*near),2*near,0,0,Math.PI*2); ctx.fill(); ctx.restore();
  }
}

// Cache the penumbra texture; changing altitude only changes its projection.
const penumbra=surface(96,96), pg=penumbra.getContext('2d');
const fade=pg.createRadialGradient(48,48,0,48,48,48);
fade.addColorStop(0,'#252137');fade.addColorStop(.47,'#29243cce');fade.addColorStop(1,'#31294700');
pg.fillStyle=fade;pg.fillRect(0,0,96,96);
function drawGroundShade(x,y,rx,ry,opacity){
  ctx.save();ctx.globalAlpha=opacity;ctx.drawImage(penumbra,x-rx,y-ry,2*rx,2*ry);ctx.restore();
}
// Like the gulls, blend neighboring resolution levels rather than swapping
// abruptly at height thresholds. Build these five little kernels only once.
const ballShadeMips=[penumbra];
for(let n=48;n>=6;n/=2){const tile=surface(n,n);tile.getContext('2d').drawImage(ballShadeMips[ballShadeMips.length-1],0,0,n,n);ballShadeMips.push(tile);}
function drawBallShadow(b){
 const h=Math.max(0,ground-b.r-b.y),f=Math.min(1,h/ground),lod=f*4,lo=Math.floor(lod);
 const x=b.x+(b.x/W-stages[stage].light[0])*h*.28,y=ground+1+f*4,rx=b.r*(.9+.65*f),ry=b.r*(.14+.13*f);
 ctx.save();for(let i=lo;i<=Math.min(lo+1,4);i++){const w=1-Math.abs(lod-i);if(!w)continue;ctx.globalAlpha=(.68-.41*f)*w;ctx.drawImage(ballShadeMips[i],x-rx,y-ry,2*rx,2*ry);}ctx.restore();
}

// Contact shadows tighten and darken as falling pickups meet the quay.
function drawItemShadow(p,r){const h=Math.max(0,ground-p.y-r),near=Math.max(0,1-h/85);if(!near)return;
 drawGroundShade(p.x-h*.12,ground+1,r*(.84+.14*near),r*(.30-.11*near),near*.62);}
