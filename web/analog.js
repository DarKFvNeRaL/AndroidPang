'use strict';
// Each contact starts as a possible tap. Only the first contact to leave
// its dead zone owns the stick; other fingers can still tap to shoot.
const analog={x:0,y:0,owner:null,touches:new Map()},stick=document.getElementById('stick');
function clearAnalog(){analog.touches.clear();analog.owner=null;analog.x=analog.y=0;stick.hidden=true;}
function bindAnalog(area){
 area.addEventListener('pointerdown',e=>{
   if(mode!=='playing'||e.button!==0||e.target.closest('button,dialog,input'))return;
   e.preventDefault();analog.touches.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp,drag:false});
   if(area.hasPointerCapture(e.pointerId)||e.isTrusted)area.setPointerCapture(e.pointerId);
 });
 function move(e){const p=analog.touches.get(e.pointerId);if(!p)return;
   const dx=e.clientX-p.x,dy=e.clientY-p.y,r=Math.hypot(dx,dy);if(r>=8)p.drag=true;
   if(!p.drag||(analog.owner!==null&&analog.owner!==e.pointerId))return;
   analog.owner=e.pointerId;const strength=clamp((r-8)/40,0,1);analog.x=r?strength*dx/r:0;analog.y=r?strength*dy/r:0;
   if(Math.abs(analog.y)>Math.abs(analog.x)*1.2)analog.x=0;else analog.y=0;
   const box=area.getBoundingClientRect();stick.hidden=false;stick.style.left=(p.x-box.left)+'px';stick.style.top=(p.y-box.top)+'px';
   stick.firstElementChild.style.transform=`translate(${dx/Math.max(1,r)*strength*28}px,${dy/Math.max(1,r)*strength*28}px)`;
 }
 area.addEventListener('pointermove',move);
 function end(e){const p=analog.touches.get(e.pointerId);if(!p)return;
   if(e.type==='pointerup'&&mode==='playing'&&!p.drag&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<8&&e.timeStamp-p.t<400)fire();
   analog.touches.delete(e.pointerId);if(analog.owner===e.pointerId){analog.owner=null;analog.x=analog.y=0;stick.hidden=true;}
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(event,end);
}
