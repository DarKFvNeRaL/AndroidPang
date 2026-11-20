'use strict';
const reelTime=.14;
// Render a cylindrical rope, not a dashed line. The front surface normal
// and the three helices' pitch determine shading. Cache a periodic strip so
// deploying or retracting even a full-height tether takes one drawImage.
const wireWidth=40, wirePeriod=72;
const ropeStrip=surface(wireWidth,4*402+wirePeriod);
{
  // Tile a twisted pair around the depth axis. Draw the far strand first,
  // then its near neighbour; alternating hooks break the wire silhouette.
  const tile=surface(wireWidth,wirePeriod),g=tile.getContext('2d');
  g.lineCap='round';
  for(let y=0;y<wirePeriod;y++){
    const a=4*Math.PI*y/wirePeriod;
    for(const sign of Math.cos(a)>0?[-1,1]:[1,-1]){
      const x=20+sign*4*Math.sin(a), z=sign*Math.cos(a);
      const shine=Math.round(150+50*z);
      g.fillStyle='#283144';g.fillRect(x-3.2,y,6.4,1);
      g.fillStyle=`rgb(${shine-20},${shine},${shine+13})`;g.fillRect(x-1.5,y,3.2,1);
    }
  }
  for(const [y,dir] of [[17,-1],[51,1]]){
    const tip=20+dir*16;
    g.fillStyle='#27323e';g.beginPath();g.moveTo(17,y+4);g.lineTo(tip,y-10);g.lineTo(23,y-1);g.closePath();g.fill();
    g.strokeStyle='#d3e4ea';g.lineWidth=1.6;g.beginPath();g.moveTo(20,y);g.lineTo(tip,y-10);g.stroke();
    g.strokeStyle='#79919f';g.lineWidth=3;g.beginPath();g.moveTo(15,y+4);g.lineTo(25,y-2);g.stroke();
  }
  const rg=ropeStrip.getContext('2d');for(let y=0;y<ropeStrip.height;y+=wirePeriod)rg.drawImage(tile,0,y);
}
// Keep a second baked finish so gold and silver can deploy/reel independently.
const goldStrip=surface(wireWidth,ropeStrip.height);
{
 const g=goldStrip.getContext('2d');g.drawImage(ropeStrip,0,0);const img=g.getImageData(0,0,wireWidth,ropeStrip.height);
 for(let i=0;i<img.data.length;i+=4){const v=img.data[i+1];img.data[i]=Math.min(255,v*1.28+22);img.data[i+1]=v*.92+10;img.data[i+2]=v*.29;}
 g.putImageData(img,0,0);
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
function cable(x,top,age,alpha,base,gold){
  const length=base-top;if(length<=0)return;
  ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(gold?goldStrip:ropeStrip,0,Math.floor(age*170)%wirePeriod,wireWidth,length*4,x-5,top,10,length);ctx.restore();
}
function drawHarpoon(s){
  const age=lowGraphics?0:s.age;
  cable(s.x,Math.max(0,s.tip+11),age,1,s.base,s.gold);
  if(s.tip>=-18)ctx.drawImage(arrowFrames[Math.floor(age*26)%24],s.x-7,s.tip-10,14,28);
}
function drawReel(r){if(lowGraphics){cable(r.x,r.top,0,.55,r.base,r.gold);return;}const f=Math.min(1,r.age/reelTime);cable(r.x,r.top+(r.base-r.top)*f*f,r.age,1-f,r.base,r.gold);}
