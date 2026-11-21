'use strict';
const popArt=document.getElementById('pop-art');
// Decode once before play instead of building sixteen frames on the first hit.
for(const image of [ballArt,popArt])if(image.decode)image.decode().catch(()=>{});
const sheets=[];
function popSheet(c){return sheets[c]??=cutTile(popArt,0,528*c,528,528);}
// Spend at most one small upload per intro frame, not on a split during play.
const warmCrates=['arrows','shield','green','clock','speed','bomb','life'];let warmCrateIndex=0;
function warmMaterials(){
 if(ballArt.naturalWidth){for(let c=0;c<5;c++)if(tileStage!==stage||!ballTiles[c]){ballTile(c);return;}}
 if(!lowGraphics&&popArt.naturalWidth){for(let c=0;c<5;c++)if(!sheets[c]){popSheet(c);return;}}
 if(warmSound())return;
 if(warmCrateIndex<warmCrates.length&&crateTile(warmCrates[warmCrateIndex]))warmCrateIndex++;
}
function drawBubblePop(f){
 if(!popArt.naturalWidth)return;
 const i=Math.min(15,Math.floor(f.age/.42*16)),size=132*f.r/32;
 const sheet=popSheet(f.c);
 ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.angle);ctx.drawImage(sheet,(i%4)*132,(i>>2)*132,132,132,-size/2,-size/2,size,size);ctx.restore();
}
