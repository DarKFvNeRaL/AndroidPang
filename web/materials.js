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
function drawBall(b) {
  ctx.drawImage(sphere(b.c), b.x-b.r,b.y-b.r,2*b.r,2*b.r);
  const [nx,ny]=sunNormal(b.x,b.y);
  ctx.save(); ctx.translate(b.x+nx*b.r,b.y+ny*b.r); ctx.scale(b.r,b.r);
  const halo=ctx.createRadialGradient(0,0,0,0,0,.19);
  halo.addColorStop(0,'#fffcef'); halo.addColorStop(.23,harborSkies[stage]);
  halo.addColorStop(.48,'#ffe6ac66'); halo.addColorStop(1,'#fff0bd00');
  ctx.fillStyle=halo; ctx.fillRect(-.2,-.2,.4,.4); ctx.restore();
  // A little colored spill pools on the quay just before contact.
  const near = 1 - Math.min(1, Math.max(0,ground-b.y-b.r)/(2*b.r));
  if (near > 0) {
    ctx.save(); ctx.globalAlpha = .28*near; ctx.fillStyle = colors[b.c];
    ctx.beginPath(); ctx.ellipse(b.x, ground+1,b.r*(.25+.5*near),2*near,0,0,Math.PI*2); ctx.fill(); ctx.restore();
  }
}

// Three authored 96 x 180 cells: idle, left step, right step. Keep the
// reflected sky on the world-facing edge even when the runner turns around.
const heroArt = document.getElementById('hero-art');
const heroHeight = 45, heroWidth = 24;
function heroFrame(facing, pose) {
  const key = `${stage}:${facing}:${pose}`;
  if (heroCache.has(key)) return heroCache.get(key);
  if (!heroArt.naturalWidth) return null;
  const c = surface(96,180), g = c.getContext('2d');
  if (facing > 0) { g.translate(96,0); g.scale(-1,1); }
  g.drawImage(heroArt,pose*96,0,96,180,0,0,96,180);
  g.setTransform(1,0,0,1,0,0);
  g.globalCompositeOperation = 'source-atop';
  const sheen = g.createLinearGradient(0,140,96,40);
  sheen.addColorStop(0,'#4052a320'); sheen.addColorStop(.52,'#ffffff00');
  sheen.addColorStop(1,harborSkies[stage]+'62');
  g.fillStyle=sheen; g.fillRect(0,0,96,180);
  heroCache.set(key,c); return c;
}
function drawPlayer(x,facing,moving) {
  ctx.fillStyle='#1b173b80';ctx.beginPath();ctx.ellipse(x,ground,12,2.5,0,0,Math.PI*2);ctx.fill();
  const pose=moving ? 1+(Math.floor(tick*10)%2) : 0;
  const frame=heroFrame(facing,pose);
  if (!frame) return;
  const top=ground-heroHeight-(pose===2?.6:0);
  ctx.drawImage(frame,Math.round(x)-heroWidth/2,top,heroWidth,heroHeight);
  const [nx,ny]=sunNormal(x,top+14);
  // A pinpoint on the staff collar complements the broad jacket rim light.
  ctx.fillStyle=harborSkies[stage];ctx.beginPath();
  ctx.ellipse(x+facing*8.4+nx*.3,top+14.8+ny*.3,.6,.35,0,0,Math.PI*2);ctx.fill();
}
