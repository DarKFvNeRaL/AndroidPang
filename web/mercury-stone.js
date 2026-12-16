/* Mercury's solid, rotating regular hexagonal hazards. No ball gravity is used.
   Continuous translation against each solid rectangle is solved by swept SAT;
   angular motion is sub-stepped, using the actual rotated polygon at each step. */
'use strict';
const mercuryStoneArt=document.getElementById('mercury-stone-art');
const HEX_OMEGA=.55,HEX_EPS=.0001;
function hexVertices(b,angle=b.hexAngle||0){
 const pts=[];for(let i=0;i<6;i++){const a=angle-Math.PI/2+i*Math.PI/3;pts.push([b.x+b.r*Math.cos(a),b.y+b.r*Math.sin(a)]);}return pts;
}
function hexAxes(angle){return [[1,0],[0,1],...[0,1,2].map(i=>{const a=angle+i*Math.PI/3;return [Math.cos(a),Math.sin(a)];})];}
function hexProjection(b,nx,ny,angle){let lo=Infinity,hi=-Infinity;for(const [x,y] of hexVertices(b,angle)){const v=x*nx+y*ny;lo=Math.min(lo,v);hi=Math.max(hi,v);}return [lo,hi];}
function boxProjection(q,nx,ny){const cx=(q.left+q.right)/2,cy=(q.top+q.bottom)/2,hw=(q.right-q.left)/2,hh=(q.bottom-q.top)/2,c=cx*nx+cy*ny,r=hw*Math.abs(nx)+hh*Math.abs(ny);return [c-r,c+r];}
function hexBoxOverlap(b,q){
 for(const [nx,ny] of hexAxes(b.hexAngle||0)){const [a,z]=hexProjection(b,nx,ny,b.hexAngle||0),[l,r]=boxProjection(q,nx,ny);if(z<l||r<a)return false;}return true;
}
// Resolve rotation/spawn penetration with a minimum translation vector.
function hexPushOut(b,q){
 let best=Infinity,normal=null;
 for(const [nx,ny] of hexAxes(b.hexAngle||0)){
  const [a,z]=hexProjection(b,nx,ny,b.hexAngle||0),[l,r]=boxProjection(q,nx,ny);
  if(z<=l+1e-8||r<=a+1e-8)return false;
  const forward=r-a,back=z-l;
  if(forward<best){best=forward;normal=[nx,ny];}if(back<best){best=back;normal=[-nx,-ny];}
 }
 if(normal){b.x+=normal[0]*(best+HEX_EPS);b.y+=normal[1]*(best+HEX_EPS);
  const dot=b.dx*normal[0]+b.dy*normal[1];if(dot<0){b.dx-=2*dot*normal[0];b.dy-=2*dot*normal[1];}return true;}
 return false;
}
function hexSweepBox(b,dx,dy,q){
 let enter=-Infinity,exit=Infinity,normal=null;const angle=b.hexAngle||0;
 for(const [nx,ny] of hexAxes(angle)){
  const [a,z]=hexProjection(b,nx,ny,angle),[l,r]=boxProjection(q,nx,ny),v=dx*nx+dy*ny;
  if(Math.abs(v)<1e-12){if(z<l||r<a)return null;continue;}
  let t0=(l-z)/v,t1=(r-a)/v,sign=-1;if(t0>t1){[t0,t1]=[t1,t0];sign=1;}
  if(t0>enter){enter=t0;normal=[sign*nx,sign*ny];}exit=Math.min(exit,t1);if(enter>exit)return null;
 }
 if(!normal||enter< -1e-8||enter>1||exit<0)return null;
 return {t:Math.max(0,enter),nx:normal[0],ny:normal[1]};
}
function hexBeamDistance(path,b){
 let lo=0,hi=path.length;const pts=hexVertices(b);
 for(let i=0;i<6;i++){
  const a=pts[i],c=pts[(i+1)%6],ex=c[0]-a[0],ey=c[1]-a[1];
  const p=ex*(path.y-a[1])-ey*(path.x-a[0]),v=ex*path.dy-ey*path.dx;
  if(Math.abs(v)<1e-12){if(p<0)return null;continue;}
  const t=-p/v;if(v>0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return null;
 }return lo<=path.length&&hi>=0?Math.max(0,lo):null;
}
function mercurySolids(){
 const m=10000, list=[{left:-m,right:0,top:-m,bottom:m},{left:W,right:m,top:-m,bottom:m},
 {left:-m,right:m,top:-m,bottom:0},{left:-m,right:m,top:ground,bottom:m}];
 for(const p of bricks){const w=brickWidth(p)/2,x=p.u*W;list.push({left:x-w,right:x+w,top:p.y-brickHalf,bottom:p.y+brickHalf});}return list;
}
function moveMercuryStone(b,dt,solids){
 dt*=b.rate;const pieces=Math.max(1,Math.ceil(dt*120)),step=dt/pieces;
 for(let i=0;i<pieces;i++){
  b.hexAngle=(b.hexAngle+(b.hexSpin||HEX_OMEGA)*step)%(Math.PI*2);
  // Rotation can bring a corner into a nearby surface, so resolve it before
  // the continuous translational sweep. Repeat for corners/adjacent panes.
  for(let n=0;n<4;n++){let pushed=false;for(const q of solids){if(b.x+b.r<q.left||b.x-b.r>q.right||b.y+b.r<q.top||b.y-b.r>q.bottom)continue;if(hexPushOut(b,q))pushed=true;}if(!pushed)break;}
  let left=step;
  for(let k=0;k<8&&left>1e-8;k++){
   const dx=b.dx*left,dy=b.dy*left;let best=null;
   for(const q of solids){if(Math.max(b.x,b.x+dx)+b.r<q.left||Math.min(b.x,b.x+dx)-b.r>q.right||Math.max(b.y,b.y+dy)+b.r<q.top||Math.min(b.y,b.y+dy)-b.r>q.bottom)continue;
    const hit=hexSweepBox(b,dx,dy,q);if(hit&&(!best||hit.t<best.t))best=hit;}
   if(!best){b.x+=dx;b.y+=dy;break;}
   b.x+=dx*best.t+best.nx*HEX_EPS;b.y+=dy*best.t+best.ny*HEX_EPS;
   const dot=b.dx*best.nx+b.dy*best.ny;if(dot<0){b.dx-=2*dot*best.nx;b.dy-=2*dot*best.ny;}
   left*=1-best.t;
  }
 }
}
function drawMercuryStone(b,warning){
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.hexAngle||0);
 ctx.beginPath();for(let i=0;i<6;i++){const a=-Math.PI/2+i*Math.PI/3,x=b.r*Math.cos(a),y=b.r*Math.sin(a);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();ctx.clip();
 if(mercuryStoneArt.complete&&mercuryStoneArt.naturalWidth)ctx.drawImage(mercuryStoneArt,-b.r,-b.r,2*b.r,2*b.r);
 else{const g=ctx.createLinearGradient(-b.r,-b.r,b.r,b.r);g.addColorStop(0,'#f1f1ec');g.addColorStop(.42,'#6c7885');g.addColorStop(.72,'#d7d9d4');g.addColorStop(1,'#30363e');ctx.fillStyle=g;ctx.fillRect(-b.r,-b.r,2*b.r,2*b.r);}
 if(greenLeft>0){ctx.fillStyle=`rgba(32,235,99,${.38+warning*.2})`;ctx.fillRect(-b.r,-b.r,2*b.r,2*b.r);}ctx.restore();
}
