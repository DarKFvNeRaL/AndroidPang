'use strict';
// The same sky illuminates the clear-coated bubbles and the sailor's enamel kit.
const harborSkies = ['#ffe5b3', '#ffd3dc', '#e8ceff', '#ccffdb', '#ffc39b', '#bfcfff'];
const sphereCache = new Map(), sailorCache = new Map();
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

// Draw at four times game resolution, then reuse each lit walk pose. Paths
// below are in a 34 x 38 cell, with the boot soles on the original baseline.
function sailor(facing, stride) {
  const key = `${stage}:${facing}:${stride}`;
  if (sailorCache.has(key)) return sailorCache.get(key);
  const c = surface(136,152), g = c.getContext('2d');
  g.scale(4,4); if (facing<0) {g.translate(34,0); g.scale(-1,1);}
  const sky = harborSkies[stage], ink = '#272036';
  function lacquer(x,y,w,h,stops) {
    const grad=g.createLinearGradient(x+(facing<0?w:0),y,x+(facing<0?0:w),y+h);
    stops.forEach(([at,col])=>grad.addColorStop(at,col)); return grad;
  }
  function shape(d,fill,edge=true) {
    const p=new Path2D(d); g.fillStyle=fill; g.fill(p);
    if(edge){g.strokeStyle=ink; g.lineWidth=.9; g.lineJoin='round'; g.stroke(p);}
  }
  const brass=()=>lacquer(8,1,16,10,[[0,sky],[.24,'#fff4b3'],[.40,'#ffbd42'],[.76,'#bd662d'],[1,'#603b42']]);
  const oilskin=lacquer(8,18,14,10,[[0,sky],[.18,'#92f3cd'],[.47,'#32bbad'],[.72,'#218187'],[1,'#254362']]);
  const metal=lacquer(24,16,5,9,[[0,'#e0faff'],[.3,'#759ca3'],[.49,'#39445b'],[.68,sky],[1,'#4c5269']]);
  for(const [x,offset] of [[11,stride],[18,-stride]]) {
    g.save();g.translate(x+offset*1.6,0);
    shape('M0 26h5l1 6-2 3H0l-1-3Z','#52476d');
    shape('M-1 32l6 .3.8 2 2.3 1v1.4H-2v-2Z','#403446');
    shape('M-.5 33l4.8.2.4 1-5 .2Z','#bd8872',false); g.restore();
  }
  g.translate(0, stride===1?-.7:0);
  shape('M10 18q5-2 10 0l3 4-1 6q-7 2-13-.4l.5-5Z',oilskin);
  shape('M10 26q6 1.6 12-.2v2q-6 2-12 .1Z','#523a4f');
  shape('M15 26.6h3v2h-3Z',sky,false);
  shape('M11 18l4 1 5-1-1 2-4 2-4-2Z','#ff9863');
  shape('M11 20q-2-1-3 1l-2 4 3 2 3-3Z',oilskin);
  shape('M6.5 24.5l3.3 1.3-.4 2-2 .7-2-1.5Z','#b77658');
  shape('M20 20l3.3 1.6 2-2 2 2-3 3.6-4.6-1.6Z',oilskin);
  shape('M25 23l-.7-7.4 4-.6.6 5-1.3.5.2 3Z',metal);
  shape('M24 19.6l3.3-.4.2 2.8-2.7.5Z','#f3b47d');
  shape('M10 10l11-.6 1 2.2-.3 1.2 1 1.7-1.6.7q-.3 3.5-5 3l-4.7-1.5Z',lacquer(11,10,10,8,[[0,'#995b58'],[.55,'#f1a470'],[1,'#ffe0a1']]));
  shape('M9.5 10h12l-.4 3.6-4.7.4-2.4-1.1-4-.2Z',lacquer(12,10,9,4,[[0,'#162d4b'],[.42,'#72dfdf'],[.49,sky],[.61,'#457892'],[1,'#243049']]));
  shape('M7.7 9.8Q8 .8 16 1.2q6.7.2 7 7.3l2 1.2v1q-9 1.6-18 .7l-.5-.9Z',brass());
  shape('M8 8.1q7.7-.2 14.6-.4l.4 1.5-15 .7Z','#915239',false);
  shape('M13 3.3q1.5-1.1 3.4-1.1l-.8 4.7-2.8.2Z',sky,false);
  sailorCache.set(key,c); return c;
}
function drawPlayer(x,facing,moving) {
  ctx.fillStyle='#1b173b80';ctx.beginPath();ctx.ellipse(x,ground,14,2.8,0,0,Math.PI*2);ctx.fill();
  const stride=moving?(Math.floor(tick*10)%2?1:-1):0;
  const left=Math.round(x)-17;
  ctx.drawImage(sailor(facing,stride),left,ground-38,34,38);
  const [nx,ny]=sunNormal(x,ground-32);
  ctx.fillStyle=harborSkies[stage]; ctx.beginPath();
  ctx.ellipse(left+17+5*nx,ground-33+2*ny-(stride===1?.7:0),1.5,.55,-.15,0,Math.PI*2); ctx.fill();
}
