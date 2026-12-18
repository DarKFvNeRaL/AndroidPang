'use strict';
const popDuration=.42;
const popArt=document.getElementById('pop-art');
// The atlas is already one flat sheet per colour, so the pop frames are read
// straight from it. Copying each full-width row into its own canvas cost ~20 MB of
// backing store and the first pop that touched it stalled for ~100 ms.
// Spend at most one small upload per intro frame, not on a split during play.
function warmMaterials(){warmBallArt();warmBeamSprites();warmVenusToxic();warmMoonRock();warmEarthMars();
 // Use the existing unlocked bus, never play a silent cue or allocate a
 // second mixer. Ball loot is planned, but a brick or gull can still drop any
 // kind, so prime all seven crate tiles one per countdown frame after the
 // planned ones instead of building an unplanned crate on its first drop.
 if(mode==='countdown'){
   // tweak4: the Opus effects decode off-thread once; just make sure it started.
   if(mixer&&busLevel('fx')&&!sampleCache.has('balloon'))decodeSamples();
   for(const kind of dropPlan.values())if(!crates.has(kind)&&crateTile(kind))return;
   for(let $i60=0,$a60=lootKinds,kind;$i60<$a60.length&&((kind=$a60[$i60]),true);$i60++)if(!crates.has(kind)&&crateTile(kind))return;
 }
 // The tinted strip is already decoded, so every palette tile can be built in
 // this one pass.
 if(!ballReady&&ballSheetReady())for(let c=0;c<colors.length;c++)ballTile(c);
 // Spread the rest of the stage's lazy art across the countdown's frames: the
 // brick faces were the 18-63 ms hitch on a stage's first drawn frame, and the
 // ball palette rebuild after the lit-sheet promotion is 2-26 ms. One item per
 // frame keeps every countdown frame cheap and leaves play nothing to build.
 warmBrickFaces();
 if(ballSheetReady())warmBallTiles();
 // Shadow mips are shared by balls, items and gull shadows. Touch them into a
 // scratch surface so the first shadowed frame of play is not the one that pays
 // -- drawing them here with drawGroundShade would paint on the countdown.
 if(!lowGraphics)warmShadeMips();
}
function drawBubblePop(f){
 if(!popArt.naturalWidth)return;
 // Cell size comes from the sheet (4 frames per row, 4 rows per colour), so
 // the art density can change without touching this draw.
 const i=Math.min(15,Math.floor(f.age/popDuration*16)),size=132*f.r/32,n=popArt.naturalWidth/4;
 ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.angle);ctx.drawImage(popArt,(i%4)*n,4*n*f.c+(i>>2)*n,n,n,-size/2,-size/2,size,size);ctx.restore();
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
