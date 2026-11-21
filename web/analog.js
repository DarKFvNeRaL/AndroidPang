'use strict';
// A contact keeps its starting role: left for steering, right for a tap shot.
// Crossing the divider never converts a drag into an attack.
const analog={x:0,y:0,owner:null,touches:new Map()},stick=document.getElementById('stick');
const stickDeadZone=8; // CSS pixels; distinguishes a tap from a direction.
// Float the indicators, not the input zones. A field touch is projected
// into its half of the black strip; CSS clamps the entire 32px circle.
const pads=[document.querySelector('.stick-base'),document.querySelector('.fire-symbol')];
function floatPad(p,x,y){const el=pads[p.left?0:1],r=p.zone;
 el.style.setProperty('--pad-x',`${x-r.left}px`);el.style.setProperty('--pad-y',`${y-r.top}px`);el.classList.add('floating');}
function clearAnalog(){for(const el of pads)el.classList.remove('floating');document.getElementById('cabinet').classList.remove('fire-held');analog.touches.clear();analog.owner=null;analog.x=analog.y=0;stick.hidden=true;}
function bindAnalog(area){
 const leftSide=x=>{const box=area.getBoundingClientRect();return x<box.left+box.width/2;};
 area.addEventListener('pointerdown',e=>{
   if(mode!=='playing'||e.button!==0||e.target.closest('button,dialog,input'))return;
   e.preventDefault();analog.touches.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp,left:leftSide(e.clientX),drag:false});
   const p=analog.touches.get(e.pointerId),el=pads[p.left?0:1];p.zone=el.parentElement.getBoundingClientRect();
   if(![...analog.touches.values()].some(q=>q!==p&&q.left===p.left))floatPad(p,p.x,p.y);
   fireIndicator();if(area.hasPointerCapture(e.pointerId)||e.isTrusted)area.setPointerCapture(e.pointerId);
 });
 function move(e){const p=analog.touches.get(e.pointerId);if(!p)return;
   const dx=e.clientX-p.x,dy=e.clientY-p.y,r=Math.hypot(dx,dy);if(r>=stickDeadZone)p.drag=true;
   if(!p.left){floatPad(p,e.clientX,e.clientY);fireIndicator();return;}if(!p.drag||(analog.owner!==null&&analog.owner!==e.pointerId))return;
   analog.owner=e.pointerId;
   // Digital directions: displacement selects an axis, never a speed.
   const vertical=Math.abs(dy)>Math.abs(dx)*1.2,engaged=r>=stickDeadZone&&leftSide(e.clientX);
   analog.x=engaged&&!vertical?Math.sign(dx):0;
   analog.y=engaged&&vertical?Math.sign(dy):0;
   floatPad(p,e.clientX-analog.x*6,e.clientY-analog.y*6);stick.hidden=false;
   stick.firstElementChild.style.transform=`translate(${analog.x*6}px,${analog.y*6}px)`;
 }
 area.addEventListener('pointermove',move);
 function fireIndicator(){area.classList.toggle('fire-held',[...analog.touches.values()].some(p=>!p.left&&!p.drag));}
 function end(e){const p=analog.touches.get(e.pointerId);if(!p)return;
   if(e.type==='pointerup'&&mode==='playing'&&!p.left&&!leftSide(e.clientX)&&!p.drag&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<stickDeadZone&&e.timeStamp-p.t<400)fire();
   analog.touches.delete(e.pointerId);const next=[...analog.touches.values()].find(q=>q.left===p.left);
   if(next)floatPad(next,next.x,next.y);else pads[p.left?0:1].classList.remove('floating');fireIndicator();if(analog.owner===e.pointerId){analog.owner=null;analog.x=analog.y=0;stick.hidden=true;}
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(event,end);
}
