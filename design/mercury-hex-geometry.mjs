// Prototype geometry for a stationary-orientation regular hexagon. Coordinates
// are game units, x right, y down. r is the centre-to-vertex radius.
const h=Math.sqrt(3)/2;
const axes=[[1,0],[0,1],[h,.5],[h,-.5]];
export function hexVertices(x,y,r){return [[x+r,y],[x+r/2,y+h*r],[x-r/2,y+h*r],[x-r,y],[x-r/2,y-h*r],[x+r/2,y-h*r]];}
function support(r,nx,ny){return Math.max(...hexVertices(0,0,r).map(([x,y])=>x*nx+y*ny));}
// Intersection of the true hex with an axis-aligned box, including tangency.
export function hexIntersectsBox(x,y,r,box){
 return axes.every(([nx,ny])=>{
  const c=x*nx+y*ny, radius=support(r,nx,ny);
  const bc=(box.left+box.right)/2*nx+(box.top+box.bottom)/2*ny;
  const br=(box.right-box.left)/2*Math.abs(nx)+(box.bottom-box.top)/2*Math.abs(ny);
  return Math.abs(c-bc)<=radius+br+1e-10;
 });
}
// Continuous swept SAT against an axis-aligned rectangle. dx,dy are the full
// displacement, not velocity; returned t is in [0,1], and n is outward.
export function sweepHexBox(x,y,r,dx,dy,box){
 let enter=-Infinity,exit=Infinity,normal=null;
 for(const [nx,ny] of axes){
  const c=x*nx+y*ny, velocity=dx*nx+dy*ny, radius=support(r,nx,ny);
  const bc=(box.left+box.right)/2*nx+(box.top+box.bottom)/2*ny;
  const br=(box.right-box.left)/2*Math.abs(nx)+(box.bottom-box.top)/2*Math.abs(ny);
  const lo=bc-br-radius,hi=bc+br+radius;
  if(Math.abs(velocity)<1e-12){if(c<lo||c>hi)return null;continue;}
  let a=(lo-c)/velocity,b=(hi-c)/velocity;
  let sign=-1;if(a>b){[a,b]=[b,a];sign=1;}
  if(a>enter){enter=a;normal=[sign*nx,sign*ny];}
  exit=Math.min(exit,b);if(enter>exit)return null;
 }
 // Initial overlaps need a separate depenetration strategy; do not reflect an
 // object already exiting a surface. Callers must spawn in non-overlap space.
 if(!normal||enter < -1e-9||enter>1||exit<0)return null;
 return {t:Math.max(0,enter),nx:normal[0],ny:normal[1]};
}
// Exact finite ray against the six edges, including a start inside the hex.
export function rayHexDistance(path,x,y,r){
 const vs=hexVertices(x,y,r);let enter=0,exit=path.length;
 for(let i=0;i<6;i++){
  const a=vs[i],b=vs[(i+1)%6],ex=b[0]-a[0],ey=b[1]-a[1];
  // For clockwise screen-space vertices, interior lies to the left of edges.
  const p=ex*(path.y-a[1])-ey*(path.x-a[0]);
  const v=ex*path.dy-ey*path.dx;
  if(Math.abs(v)<1e-12){if(p<0)return null;continue;}
  const t=-p/v;
  if(v>0)enter=Math.max(enter,t);else exit=Math.min(exit,t);
  if(enter>exit)return null;
 }
 return enter<=path.length&&exit>=0?Math.max(0,enter):null;
}
export function reflect(dx,dy,nx,ny){const dot=dx*nx+dy*ny;return [dx-2*dot*nx,dy-2*dot*ny];}
