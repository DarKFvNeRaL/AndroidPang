'use strict';
// The same sky illuminates the clear-coated bubbles and the hero's gear.
const sphereCache = new Map();
function surface(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function channels(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}
function sphere(color) {
  const key = stage * 5 + color;
  if (sphereCache.has(key)) return sphereCache.get(key);
  // One supersampled material per hue serves every split size.
  const n = 160, c = surface(n, n), g = c.getContext('2d');
  const pixels = g.createImageData(n, n), dye = ballPalettes[color], sky = channels(stages[stage].sky);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (2*i+1)/n-1, y = (2*j+1)/n-1, r2 = x*x+y*y;
    if (r2 >= 1) continue;
    const z = Math.sqrt(1-r2), rim = Math.pow(1-z, 2.5);
    const lambert = Math.max(0, -.48*x-.65*y+.59*z);
    // Sample a stylized harbor reflection in sphere-normal space: bright sky,
    // dark far shore and thin water glints folded around the curved surface.
    const rx = 2*z*x, ry = 2*z*y;
    const shore = ry-.13-.035*Math.sin(11*rx)-.015*Math.cos(21*rx);
    const horizon = Math.exp(-20*Math.abs(shore+.055));
    const water = shore>0 ? .5+.5*Math.cos(46*shore+2*Math.sin(5*rx)) : 0;
    const spec = Math.exp(-(((x+.35)/.22)**2 + ((y+.49+.32*(x+.35))/.095)**2)*1.6);
    const pin = Math.exp(-(((x+.58)/.056)**2+((y+.28)/.076)**2));
    const bounceLight = Math.max(0, .64*x+.83*y)*(.09+.45*rim);
    const a = (j*n+i)*4;
    for (let k = 0; k < 3; k++) {
      const body = dye[k]*(.36+.48*lambert+.09*water-(shore>0?.09:0));
      const reflected = sky[k]*(.14*lambert+.26*horizon+.43*rim) + [90,182,246][k]*bounceLight;
      const glint = Math.min(1, spec+pin);
      pixels.data[a+k] = (body+reflected)*(1-glint)+[255,252,237][k]*glint;
    }
    pixels.data[a+3] = Math.min(255, (1-Math.sqrt(r2))*n*150);
  }
  g.putImageData(pixels,0,0); sphereCache.set(key,c);
  // Keep at most two full stage palettes resident over the ten-stage run.
  if(sphereCache.size>10)sphereCache.delete(sphereCache.keys().next().value);
  return c;
}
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
function drawBall(b) {
  ctx.drawImage(sphere(b.c), b.x-b.r,b.y-b.r,2*b.r,2*b.r);
  if(lowGraphics)return; // Static sphere texture; no moving glints or light spill.
  const [nx,ny]=sunNormal(b.x,b.y), r=b.r*.19;
  ctx.drawImage(sunSpot(),b.x+nx*b.r-r,b.y+ny*b.r-r,2*r,2*r);
  // A little colored spill pools on the quay just before contact.
  const near = 1 - Math.min(1, Math.max(0,ground-b.y-b.r)/(2*b.r));
  if (near > 0) {
    ctx.save(); ctx.globalAlpha = .28*near; ctx.fillStyle = colors[b.c];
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
function drawBallShadow(b){
  const height=Math.max(0,ground-b.r-b.y), f=Math.min(1,height/ground);
  drawGroundShade(b.x-height*.20,ground+1+f*4,b.r*(.9+.65*f),b.r*(.14+.13*f),.68-.41*f);
}
