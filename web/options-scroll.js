'use strict';
// WebView's overlay scrollbar can vanish entirely on touch devices. Provide
// a dedicated gutter rather than letting swipes over switches move the list.
const optionsBox=document.getElementById('options-modal'),optionList=document.getElementById('option-list'),optionRail=document.getElementById('option-rail'),optionThumb=optionRail.firstElementChild;
function syncOptionRail(){if(!optionsBox.open)return;
 const max=optionList.scrollHeight-optionList.clientHeight;optionRail.hidden=max<=1;if(optionRail.hidden)return;
 const h=optionRail.clientHeight,size=Math.min(h,Math.max(36,h*optionList.clientHeight/optionList.scrollHeight)),fraction=optionList.scrollTop/max;
 optionThumb.style.height=size+'px';optionThumb.style.top=fraction*(h-size)+'px';optionRail.setAttribute('aria-valuenow',Math.round(100*fraction));
}
let railDrag=null;
function seekRail(y){const room=optionRail.clientHeight-optionThumb.offsetHeight;if(room>0)optionList.scrollTop=(y-optionRail.getBoundingClientRect().top-railDrag.offset)/room*(optionList.scrollHeight-optionList.clientHeight);}
optionRail.onpointerdown=e=>{if(e.button||railDrag)return;e.preventDefault();optionRail.focus();railDrag={id:e.pointerId,offset:e.target===optionThumb?e.clientY-optionThumb.getBoundingClientRect().top:optionThumb.offsetHeight/2};optionRail.setPointerCapture(e.pointerId);seekRail(e.clientY);};
optionRail.onpointermove=e=>{if(railDrag?.id===e.pointerId)seekRail(e.clientY);};optionRail.onlostpointercapture=()=>{railDrag=null;};
optionsBox.addEventListener('wheel',e=>{e.preventDefault();if(optionRail.contains(e.target))optionList.scrollTop+=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?optionList.clientHeight:1);},{passive:false});
optionRail.onkeydown=e=>{const page=optionList.clientHeight,delta={ArrowDown:35,ArrowUp:-35,PageDown:page,PageUp:-page,Home:-Infinity,End:Infinity}[e.key];if(delta===undefined)return;e.preventDefault();optionList.scrollTop=Math.max(0,Math.min(optionList.scrollHeight,optionList.scrollTop+delta));};
optionList.onscroll=syncOptionRail;window.addEventListener('resize',syncOptionRail);if(window.ResizeObserver)new ResizeObserver(syncOptionRail).observe(optionList);
