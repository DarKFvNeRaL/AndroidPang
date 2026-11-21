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
   const engaged=Math.hypot(dx,dy)>=stickDeadZone,vertical=Math.abs(dy)>Math.abs(dx)*1.2;
   analog.x=engaged&&!vertical?Math.sign(dx):0;analog.y=engaged&&vertical?Math.sign(dy):0;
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
