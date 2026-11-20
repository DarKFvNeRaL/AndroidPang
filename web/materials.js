'use strict';
// The same sky illuminates the clear-coated bubbles and the hero's gear.
const harborSkies = ['#ffe5b3', '#ffd3dc', '#e8ceff', '#ccffdb', '#ffc39b', '#bfcfff'];
const sphereCache = new Map(), heroCache = new Map();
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
  const pixels = g.createImageData(n, n), dye = ballPalettes[color], sky = channels(harborSkies[stage]);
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
  g.putImageData(pixels,0,0); sphereCache.set(key,c); return c;
}
// Project the painted harbor sun onto a convex surface. The half-vector
// between the sun and camera slides across the glass as the object moves.
function sunNormal(x,y) {
  const dx=(.78*W-x)/W, dy=(.29*H-y)/H, len=Math.hypot(dx,dy,.32);
  const scale=1/Math.sqrt(2*len*(len+.32));
  return [dx*scale,dy*scale];
}
const sunSpots = new Map();
function sunSpot() {
  if (sunSpots.has(stage)) return sunSpots.get(stage);
  const c=surface(64,64), g=c.getContext('2d'), halo=g.createRadialGradient(32,32,0,32,32,32);
  halo.addColorStop(0,'#fffcef'); halo.addColorStop(.23,harborSkies[stage]);
  halo.addColorStop(.48,'#ffe6ac66'); halo.addColorStop(1,'#fff0bd00');
  g.fillStyle=halo;g.fillRect(0,0,64,64);sunSpots.set(stage,c);return c;
}
function drawBall(b) {
  ctx.drawImage(sphere(b.c), b.x-b.r,b.y-b.r,2*b.r,2*b.r);
  const [nx,ny]=sunNormal(b.x,b.y), r=b.r*.19;
  ctx.drawImage(sunSpot(),b.x+nx*b.r-r,b.y+ny*b.r-r,2*r,2*r);
  // A little colored spill pools on the quay just before contact.
  const near = 1 - Math.min(1, Math.max(0,ground-b.y-b.r)/(2*b.r));
  if (near > 0) {
    ctx.save(); ctx.globalAlpha = .28*near; ctx.fillStyle = colors[b.c];
    ctx.beginPath(); ctx.ellipse(b.x, ground+1,b.r*(.25+.5*near),2*near,0,0,Math.PI*2); ctx.fill(); ctx.restore();
  }
}

// Each row has an idle and eight rigged stride cells. The second row is
// independently drawn from behind, not a flipped front-facing sprite.
const heroArt=document.getElementById('hero-art');
const heroHeight=45, cellW=148, cellH=204;
let litStage=-1;
function heroFrame(facing,pose,rear) {
  if (!heroArt.complete || !heroArt.naturalWidth) return null;
  if (litStage!==stage) {heroCache.clear();litStage=stage;}
  const key=(facing>0?18:0)+(rear?9:0)+pose;
  if (heroCache.has(key)) return heroCache.get(key);
  const c=surface(cellW,cellH),g=c.getContext('2d');
  if (rear ? facing<0 : facing>0) {g.translate(cellW,0);g.scale(-1,1);}
  g.drawImage(heroArt,pose*cellW,rear?cellH:0,cellW,cellH,0,0,cellW,cellH);
  g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-atop';
  const sheen=g.createLinearGradient(0,145,cellW,45);
  sheen.addColorStop(0,'#4052a32a');sheen.addColorStop(.52,'#ffffff00');sheen.addColorStop(1,harborSkies[stage]+'62');
  g.fillStyle=sheen;g.fillRect(0,0,cellW,cellH);heroCache.set(key,c);return c;
}
function drawPlayer(x,facing,moving,turn=0,phase=0) {
  const pose=moving?1+(Math.floor(phase)%8):0;
  // Project depth as the shoulders rotate through profile. A slight lateral
  // pivot and recoil keep the planted boots anchored during the transition.
  const theta=turn*Math.PI, side=Math.sin(theta), width=cellW*.25*(1-.42*side);
  ctx.fillStyle='#1b173b80';ctx.beginPath();ctx.ellipse(x,ground,12-2*side,2.5,0,0,Math.PI*2);ctx.fill();
  const left=x-width/2+facing*side*.9, top=ground-(cellH-4)*.25+side*.7;
  const mix=Math.max(0,Math.min(1,(turn-.4)*5));
  const frame=heroFrame(facing,pose,mix===1);if (!frame) return;
  ctx.drawImage(frame,left,top,width,cellH*.25);
  if (mix>0 && mix<1) {
    ctx.globalAlpha=mix;ctx.drawImage(heroFrame(facing,pose,true),left,top,width,cellH*.25);ctx.globalAlpha=1;
  }
  // Small view-dependent reflection on the metal grip; the rear arm is raised.
  const [nx,ny]=sunNormal(x,top+14);
  ctx.fillStyle=harborSkies[stage];ctx.beginPath();
  ctx.ellipse(x+facing*(8-1.4*mix)*(1-.42*side)+nx*.3,top+18-12*mix+ny*.25,.55,.3,0,0,Math.PI*2);ctx.fill();
}
