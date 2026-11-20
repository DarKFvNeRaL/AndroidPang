'use strict';
// Each contact starts as a possible tap. Only the first contact to leave
// its dead zone owns the stick; other fingers can still tap to shoot.
const analog={x:0,y:0,owner:null,touches:new Map()},stick=document.getElementById('stick');
const stickDeadZone=8; // CSS pixels; distinguishes a tap from a direction.
function clearAnalog(){analog.touches.clear();analog.owner=null;analog.x=analog.y=0;stick.hidden=true;}
function bindAnalog(area){
 area.addEventListener('pointerdown',e=>{
   if(mode!=='playing'||e.button!==0||e.target.closest('button,dialog,input'))return;
   e.preventDefault();analog.touches.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp,drag:false});
   if(area.hasPointerCapture(e.pointerId)||e.isTrusted)area.setPointerCapture(e.pointerId);
 });
 function move(e){const p=analog.touches.get(e.pointerId);if(!p)return;
   const dx=e.clientX-p.x,dy=e.clientY-p.y,r=Math.hypot(dx,dy);if(r>=stickDeadZone)p.drag=true;
   if(!p.drag||(analog.owner!==null&&analog.owner!==e.pointerId))return;
   analog.owner=e.pointerId;
   // Digital directions: displacement selects an axis, never a speed.
   const vertical=Math.abs(dy)>Math.abs(dx)*1.2;
   analog.x=r>=stickDeadZone&&!vertical?Math.sign(dx):0;
   analog.y=r>=stickDeadZone&&vertical?Math.sign(dy):0;
   const box=area.getBoundingClientRect();stick.hidden=false;stick.style.left=(p.x-box.left)+'px';stick.style.top=(p.y-box.top)+'px';
   stick.firstElementChild.style.transform=`translate(${analog.x*28}px,${analog.y*28}px)`;
 }
 area.addEventListener('pointermove',move);
 function end(e){const p=analog.touches.get(e.pointerId);if(!p)return;
   if(e.type==='pointerup'&&mode==='playing'&&!p.drag&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<stickDeadZone&&e.timeStamp-p.t<400)fire();
   analog.touches.delete(e.pointerId);if(analog.owner===e.pointerId){analog.owner=null;analog.x=analog.y=0;stick.hidden=true;}
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(event,end);
}
