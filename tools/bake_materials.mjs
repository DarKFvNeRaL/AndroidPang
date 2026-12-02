// Development only. Run with playwright-core available and CHROME_BIN set.
// CHROME_ARGS may supply a JSON array of Chromium flags for headless machines.
// Capture the existing stage palettes directly from the web game; generated
// lossless WebP art is served as ordinary local files in all three builds.
import { chromium } from 'playwright-core';
import { resolve,join } from 'node:path';
import { pathToFileURL } from 'node:url';
const root=resolve(process.argv[2]||'.');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'["--no-sandbox","--disable-gpu"]')});
try{
 const page=await browser.newPage();await page.goto(pathToFileURL(join(root,'web/index.html')).href);
 const images=await page.evaluate(()=>{
// These dye values are only needed while baking, not by the running game.
const ballPalettes=[[255,40,0],[167,96,251],[75,255,103],[252,216,46],[78,174,252],[249,47,132],[255,118,22],[25,213,203]];
function surface(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function channels(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}
function sphere(color) {


  // One supersampled material per hue serves every split size.
  const n = 256, c = surface(n, n), g = c.getContext('2d');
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
  g.putImageData(pixels,0,0);
  return c;
}
const filmCache=new Map();
function filmShard(color){
 if(filmCache.has(color))return filmCache.get(color);
 const c=surface(72,32),g=c.getContext('2d'),p=new Path2D('M3 23 Q25 -3 68 7 Q47 9 36 16 Q18 15 3 23Z');
 const grad=g.createLinearGradient(14,2,39,29);
 for(const [stop,col] of [[0,'#f3ffff'],[.22,'#adeaf8'],[.43,color],[.72,'#b897ed'],[1,'#fff7dc']])grad.addColorStop(stop,col);
 g.fillStyle=grad;g.fill(p);g.strokeStyle='#fff9ef';g.lineWidth=1.6;g.beginPath();g.moveTo(5,21);g.quadraticCurveTo(28,0,66,7);g.stroke();filmCache.set(color,c);return c;
}
function paintPopFrame(ctx,u,color){
 const ease=1-(1-u)**2,r=32,stamp=filmShard(color);
 ctx.save();ctx.translate(66,66);
 // The film briefly retains its original outline, tears in arcs, then fades.
 if(u<.54){const q=u/.54;ctx.globalAlpha=(1-q)*.84;ctx.strokeStyle=color;ctx.lineWidth=Math.max(.8,r*.10*(1-q));
   for(let i=0;i<3;i++){const a=i*2.094;ctx.beginPath();ctx.arc(0,0,r*(.91+.25*q),a+q*.3,a+1.9-q);ctx.stroke();}}
 const count=8;
 for(let i=0;i<count;i++){
   const a=2*Math.PI*i/count+.12*Math.sin(i*4),d=r*(.65+ease*(.78+.20*Math.sin(i*7)))+ease*5;
   const w=(3+r*.36)*(1-.52*u);ctx.save();ctx.translate(d*Math.cos(a),d*Math.sin(a)+9*u*u);ctx.rotate(a+Math.PI/2+.65*u*Math.sin(i*2));
   ctx.globalAlpha=1-u*u;ctx.drawImage(stamp,-w/2,-w*.23,w,w*.46);ctx.restore();
   ctx.globalAlpha=.85*(1-u);ctx.fillStyle='#fffbef';ctx.beginPath();ctx.arc(Math.cos(a+.16)*(d+3*ease),Math.sin(a+.16)*(d+3*ease)+7*u*u,Math.max(.3,(1+.02*r)*(1-u)),0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}


 const balls=surface(256*colors.length,256*stages.length),pop=surface(792,792*colors.length);
 const ballG=balls.getContext('2d'),popG=pop.getContext('2d');
 for(stage=0;stage<stages.length;stage++)for(let c=0;c<colors.length;c++)ballG.drawImage(sphere(c),256*c,256*stage);stage=0;
 for(let c=0;c<colors.length;c++)for(let i=0;i<16;i++){popG.save();popG.scale(1.5,1.5);popG.translate(i%4*132,c*528+(i>>2)*132);paintPopFrame(popG,i/16,colors[c]);popG.restore();}
 // The preview is the same sheet at half size (all stages), so the title and
 // menu never decode the lit 2048x2560 atlas for a single ball colour.
 const preview=surface(balls.width/2,balls.height/2);
 preview.getContext('2d').drawImage(balls,0,0,preview.width,preview.height);
 return [balls,pop,preview].map(c=>c.toDataURL('image/png').split(',')[1]);
 });
 // Pillow's lossless encoder avoids adding shimmer to transparent rim pixels.
 const {execFileSync}=await import('node:child_process');
 for(const [i,name] of ['ball-materials','pop-frames','ball-preview'].entries())execFileSync('python3',['-c',
   "import io,sys;from PIL import Image;Image.open(io.BytesIO(sys.stdin.buffer.read())).save(sys.argv[1],lossless=True)",join(root,'web/assets',name+'.webp')],{input:Buffer.from(images[i],'base64')});
}finally{await browser.close();}
