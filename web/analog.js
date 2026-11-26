'use strict';
// Latch each finger's role on contact. Only the steering pointer may write
// the axes; fire fingers have no motion, duration or release gesture.
const analog={x:0,y:0,owner:null,startX:0,startY:0},firePointers=new Set(),stick=document.getElementById('stick');
const stickDeadZone=8; // CSS pixels
function releaseStick(){analog.owner=null;analog.x=analog.y=0;stick.hidden=true;}
function clearAnalog(){releaseStick();firePointers.clear();document.getElementById('cabinet').classList.remove('fire-held');}
function bindAnalog(area){
 area.addEventListener('contextmenu',e=>{if(mode==='playing')e.preventDefault();});
 area.addEventListener('pointerdown',e=>{
   if(mode!=='playing'||e.button!==0||e.target.closest('button,dialog,input'))return;
   const id=e.pointerId,box=area.getBoundingClientRect();e.preventDefault();
   if((e.clientX<box.left+box.width/2)!==reverseControls){
     if(analog.owner!==null)return;
     analog.owner=id;analog.startX=e.clientX;analog.startY=e.clientY;
   }else{
     if(firePointers.has(id))return;
     firePointers.add(id);area.classList.add('fire-held');fire();
   }
   if(e.isTrusted)area.setPointerCapture(id);
 });
 area.addEventListener('pointermove',e=>{
   if(e.pointerId!==analog.owner)return;
   const dx=e.clientX-analog.startX,dy=e.clientY-analog.startY;
   // Eight sectors, not four. The old code decided `vertical` first and then
   // made x and y mutually exclusive, so a drag at 45 degrees snapped to a pure
   // up/down or a pure left/right and the stick could never report a diagonal.
   // Each axis is compared against half of the other: below that the smaller
   // one is noise (a nearly horizontal drag must not climb), above it the drag
   // is genuinely diagonal and both axes fire -- a 20-degree lean stays a pure
   // walk, 45 degrees climbs while it walks. That yields the eight arms of
   // the reference: up, up-right, right, down-right, down, down-left, left,
   // up-left. Consumers already take both at once -- the walk axis adds
   // analog.x clamped to +/-1, the climb axis adds analog.y, and the rung
   // shuffle reads the sign of analog.x.
   const engaged=Math.hypot(dx,dy)>=stickDeadZone,ax=Math.abs(dx),ay=Math.abs(dy),diag=.5;
   analog.x=engaged&&ax>=ay*diag?Math.sign(dx):0;
   analog.y=engaged&&ay>=ax*diag?Math.sign(dy):0;
   if(engaged)stick.hidden=false;
   stick.firstElementChild.style.transform=`translate(${analog.x*4.2}px,${analog.y*4.2}px)`;
 });
 function end(e){
   // A child can lose implicit touch capture *to* the cabinet. Its bubbling
   // event is not a release of our capture, nor of the other finger.
   if(e.type==='lostpointercapture'&&e.target!==area)return;
   if(e.pointerId===analog.owner)releaseStick();
   if(firePointers.delete(e.pointerId)&&!firePointers.size)area.classList.remove('fire-held');
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(type,end);
}
