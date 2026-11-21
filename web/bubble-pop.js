'use strict';
const popDuration=.42;
const popArt=document.getElementById('pop-art');
// Decode once before play instead of building sixteen frames on the first hit.
for(const image of [ballArt,popArt])if(image.decode)image.decode().catch(()=>{});
const sheets=[];
function popSheet(c){return sheets[c]??=cutTile(popArt,0,792*c,792,792);}
// Spend at most one small upload per intro frame, not on a split during play.
function warmMaterials(){
 // Only prepare work that could coincide with a split in this stage. Use the
 // existing unlocked bus, never play a silent cue or allocate a second mixer.
 if(mode==='countdown'){
   if(mixer&&busLevel('fx')&&!sampleCache.has('balloon')){sampleBuffer(mixer.ac,'balloon');return;}
   if(mixer&&busLevel('fx')&&!sampleCache.has('gokika')){sampleBuffer(mixer.ac,'gokika');return;}
   for(const kind of dropPlan.values())if(!crates.has(kind)&&crateTile(kind))return;
 }
 if(ballArt.naturalWidth){for(let c=0;c<colors.length;c++)if(tileStage!==stage||!ballTiles[c]){ballTile(c);return;}}
 if(popArt.naturalWidth){for(let c=0;c<colors.length;c++)if(!sheets[c]){popSheet(c);return;}}
}
function drawBubblePop(f){
 if(!popArt.naturalWidth)return;
 const i=Math.min(15,Math.floor(f.age/popDuration*16)),size=132*f.r/32;
 const sheet=popSheet(f.c);
 ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.angle);ctx.drawImage(sheet,(i%4)*198,(i>>2)*198,198,198,-size/2,-size/2,size,size);ctx.restore();
}
