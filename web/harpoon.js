'use strict';
const reelTime=.14;
// Render a cylindrical rope, not a dashed line. The front surface normal
// and the three helices' pitch determine shading. Cache a periodic strip so
// deploying or retracting even a full-height tether takes one drawImage.
const ropeStrip=surface(20,4*(402+12));
{
  const g=ropeStrip.getContext('2d'), tile=g.createImageData(20,40);
  for(let y=0;y<40;y++)for(let x=0;x<20;x++){
    const u=(x+.5-10)/8.4;if(Math.abs(u)>=1)continue;
    const z=Math.sqrt(1-u*u),a=3*Math.asin(u)-2*Math.PI*y/40;
    const ridge=.5+.5*Math.cos(a), light=.36+.57*Math.max(0,.6*u+.8*z)+.14*ridge;
    const groove=.74+.26*ridge, glint=40*Math.pow(ridge,8)*z;
    const n=4*(y*20+x);tile.data[n]=206*light*groove+glint;tile.data[n+1]=153*light*groove+glint;tile.data[n+2]=87*light*groove+glint;tile.data[n+3]=255*Math.min(1,(1-Math.abs(u))*9);
  }
  for(let y=0;y<ropeStrip.height;y+=40)g.putImageData(tile,0,y);
}
// The metal head turns about the shaft. Project its actual 3D facets in
// depth order and light each normal. Bake one revolution outside the loop.
const arrowFrames=Array.from({length:24},(_,i)=>{
  const c=surface(56,112),g=c.getContext('2d'),yaw=i*Math.PI/12;
  g.scale(4,4);g.translate(7,10);
  const rim=Array.from({length:4},(_,k)=>{const a=yaw+k*Math.PI/2;return [4.2*Math.cos(a),1,2.4*Math.sin(a)];});
  const faces=[];
  for(let k=0;k<4;k++){
    const a=rim[k],b=rim[(k+1)%4],tip=[0,-8,0];const nx=9*(b[2]-a[2]),nz=9*(a[0]-b[0]);
    const light=.5+.48*Math.abs((.7*nx+.68*nz)/(Math.hypot(nx,nz)||1));
    faces.push({v:[a,b,tip],z:(a[2]+b[2])/3,fill:`rgb(${246*light},${210*light},${125*light})`});
  }
  const shaft=g.createLinearGradient(-1.3,0,1.3,0);shaft.addColorStop(0,'#413649');shaft.addColorStop(.55,'#9bafba');shaft.addColorStop(.78,'#deebdf');shaft.addColorStop(1,'#5d7180');g.fillStyle=shaft;g.fillRect(-1.3,-1,2.6,16);
  g.fillStyle='#ae773f';g.fillRect(-1.7,2,3.4,1.8);
  for(const f of faces.sort((a,b)=>a.z-b.z)){
    g.fillStyle=f.fill;g.beginPath();f.v.forEach(([x,y,z],n)=>n?g.lineTo(x,y-z*.13):g.moveTo(x,y-z*.13));g.closePath();g.fill();
  }return c;
});
function cable(x,top,age,alpha=1){
  const length=ground-1-top;if(length<=0)return;
  ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(ropeStrip,0,Math.floor(age*170)%40,20,length*4,x-2.5,top,5,length);ctx.restore();
}
function drawHarpoon(s){
  cable(s.x,Math.max(0,s.tip+11),s.age);
  if(s.tip>=-18)ctx.drawImage(arrowFrames[Math.floor(s.age*26)%24],s.x-7,s.tip-10,14,28);
}
function drawReel(r){const f=Math.min(1,r.age/reelTime);cable(r.x,r.top+(ground-1-r.top)*f*f,r.age,1-f);}
