/* The visible energy beam and its gameplay collision share one finite ray.
   Screen Y points down. A shot's origin and direction are fixed at launch;
   its tip advances along that ray at arrowSpeed, independently of the hero. */
'use strict';
const beamDiagonalUnit=Math.SQRT1_2;
// Legacy fallback for records without an explicit launch origin.
function energyBeamBottom(base){return base-(590-111)*heroUnit;}
function energyPath(shot){
 // dir 0 = vertical, +-1 = 45-degree diagonal, +-2 = shoulder horizontal.
 const d=shot.dir===-1||shot.dir===1?shot.dir:0;
 const level=shot.dir===2||shot.dir===-2;
 const unit=d?beamDiagonalUnit:1;
 const dx=level?Math.sign(shot.dir):d*unit,dy=level?0:-unit;
 const x=shot.x,y=Number.isFinite(shot.originY)?shot.originY:energyBeamBottom(shot.base??ground);
 // New shots and reels carry their ray distance directly; legacy records
 // (and tests) may still describe a vertical/diagonal tip by its y.
 let length;
 if(Number.isFinite(shot.travel))length=Math.max(0,shot.travel);
 else{
  const tip=Number.isFinite(shot.tip)?shot.tip:Number.isFinite(shot.top)?shot.top:y;
  length=level?0:Math.max(0,(y-tip)/unit);
 }
 return {x,y,dx,dy,length,endX:x+dx*length,endY:y+dy*length};
}
function beamPoint(path,distance){
 return {x:path.x+path.dx*distance,y:path.y+path.dy*distance};
}
function beamNearest(path,x,y){
 const distance=Math.max(0,Math.min(path.length,(x-path.x)*path.dx+(y-path.y)*path.dy));
 // Round 17: one object (same x, y, distance as {...beamPoint(),distance}).
 return {x:path.x+path.dx*distance,y:path.y+path.dy*distance,distance};
}
// First ray/ellipse contact in world units, or null. The finite ray includes
// its round lower cap: a ball entirely below that cap does not hit the beam.
function beamEllipseDistance(path,x,y,rx,ry){
 const px=(path.x-x)/rx,py=(path.y-y)/ry,vx=path.dx/rx,vy=path.dy/ry;
 const c=px*px+py*py-1;if(c<=0)return 0;
 const a=vx*vx+vy*vy,b=px*vx+py*vy,disc=b*b-a*c;
 if(disc<0)return null;
 const distance=(-b-Math.sqrt(disc))/a;
 return distance>=0&&distance<=path.length?distance:null;
}
// First intersection with an axis-aligned box. `extra` lets the visible head
// glow reach a reinforced deck before the shaft penetrates it.
// Round 17 (FPS): the x slab then the y slab, with the same arithmetic in the
// same order, but no per-call arrays. The old form built three arrays and an
// iterator for every brick on every physics step while a beam was out, which
// was 40% of all the garbage the game made (about 1 MB/s while shooting).
function beamBoxDistance(path,left,top,right,bottom,extra=0){
 let enter=0,exit=path.length+extra;
 for(let axis=0;axis<2;axis++){
   const origin=axis?path.y:path.x,velocity=axis?path.dy:path.dx,lo=axis?top:left,hi=axis?bottom:right;
   if(Math.abs(velocity)<1e-12){if(origin<lo||origin>hi)return null;continue;}
   let a=(lo-origin)/velocity,b=(hi-origin)/velocity;if(a>b){const t=a;a=b;b=t;}
   enter=Math.max(enter,a);exit=Math.min(exit,b);if(enter>exit)return null;
 }
 return enter<=path.length+extra?enter:null;
}
// Retraction after a shot leaves the playfield stops at the first visible edge.
function beamVisibleDistance(path){
 let distance=path.length;
 if(path.dy<0)distance=Math.min(distance,Math.max(0,(0-path.y)/path.dy));
 if(path.dx<0)distance=Math.min(distance,Math.max(0,(0-path.x)/path.dx));
 else if(path.dx>0)distance=Math.min(distance,Math.max(0,(W-path.x)/path.dx));
 return distance;
}
