'use strict';
const popDuration=.42;
const popArt=document.getElementById('pop-art');
// Let the stage countdown prepare these atlases. The title uses neither.
const sheets=[];
function popSheet(c){return sheets[c]??=cutTile(popArt,0,792*c,792,792);}
// Spend at most one small upload per intro frame, not on a split during play.
function warmMaterials(){warmBallArt();
 // Only prepare work that could coincide with a split in this stage. Use the
 // existing unlocked bus, never play a silent cue or allocate a second mixer.
 if(mode==='countdown'){
   // One-time WebGL warm-up for the sculpted actors; a no-op once compiled.
   prepareKika();
   if(mixer&&busLevel('fx')&&!sampleCache.has('balloon')){sampleBuffer(mixer.ac,'balloon');return;}
   if(mixer&&busLevel('fx')&&!sampleCache.has('gokika')){sampleBuffer(mixer.ac,'gokika');return;}
   for(const kind of dropPlan.values())if(!crates.has(kind)&&crateTile(kind))return;
 }
 // The tinted strip is already decoded, so every palette tile can be built in
 // this one pass; the pop sheets stay one per frame because each is 2.5 MB.
 if(!ballReady&&ballArt.naturalWidth)for(let c=0;c<colors.length;c++)ballTile(c);
 if(popArt.naturalWidth){for(let c=0;c<colors.length;c++)if(!sheets[c]){popSheet(c);return;}}
}
function drawBubblePop(f){
 if(!popArt.naturalWidth)return;
 const i=Math.min(15,Math.floor(f.age/popDuration*16)),size=132*f.r/32;
 const sheet=popSheet(f.c);
 ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.angle);ctx.drawImage(sheet,(i%4)*198,(i>>2)*198,198,198,-size/2,-size/2,size,size);ctx.restore();
}

// A stage is the last moment a multi-megabyte image can decode without
// landing on a split: start the lit ball atlas (Normal only) once, never
// during play. The tinted strip is already in place, so the swap is invisible.
let litRequested=false;
function warmBallArt(){
 if(mode!=='countdown')return;
 if(!litRequested){litRequested=true;requestBallLit();return;}
 promoteBallLit();
}
