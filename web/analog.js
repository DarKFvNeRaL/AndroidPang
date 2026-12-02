'use strict';
// Latch each finger's role on contact. Only the steering pointer may write
// the axes; fire fingers have no motion, duration or release gesture.
const analog={x:0,y:0,owner:null,startX:0,startY:0},firePointers=new Set(),stick=document.getElementById('stick');
const stickDeadZone=8,stickTravel=34; // CSS pixels
function releaseStick(){
 analog.owner=null;analog.x=analog.y=0;
 // Clear the visible thumb as well as the input vector so the next touch and
 // a release-then-fire sequence both start from a true neutral position.
 if(stick.firstElementChild)stick.firstElementChild.style.transform='translate(0px, 0px)';
 stick.hidden=true;
}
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
   // Full 360-degree analog control. The former eight snapped sectors are
   // replaced by a continuous radial response: beyond the dead zone the
   // deflection direction is preserved exactly and its magnitude ramps to
   // full strength over stickTravel CSS pixels. Consumers receive fractional
   // axes; movement applies its own direction dead zone, while aiming and
   // deliberate ladder entry use stricter thresholds.
   const length=Math.hypot(dx,dy),engaged=length>=stickDeadZone;
   const strength=engaged?Math.min(1,(length-stickDeadZone)/stickTravel):0;
   analog.x=engaged?dx/length*strength:0;
   analog.y=engaged?dy/length*strength:0;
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
