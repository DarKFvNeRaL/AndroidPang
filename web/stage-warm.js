'use strict';
// tweak2 (user): render the next stage during the 5 s stage-clear freeze.
// While the celebration plays (mode 'clear', input locked), stage N+1's
// one-off art is prepared in small slices, so pressing "Next stage" no longer
// stalls its first frames (150-230 ms at 4x CPU before this):
//   item crates, the harbor picture decode, the 8-colour ball palette, the sun
//   glint, the bricks with their faces, structure shadow and static layer,
//   and the backdrop with its sky tint, painted off-screen.
// Nothing here touches play state or the game's Math.random stream: the
// pre-built bricks roll their wood shades from a private generator, and
// adoptNextBricks() burns the same Math.random calls buildBricks() would
// have made. Anything not finished (pause, slow device, resize) is simply
// built as before, by the countdown warm-up or on first use.
const stageWarmBudget=4;            // ms of work per frame, after the first slice
const stageWarmDelay=.4;            // s into the clear before the first slice
let nextWarm=null,nextBricks=null;
let cosmeticSeed=(Date.now()>>>0)||1;
function cosmeticRandom(){            // mulberry32
 cosmeticSeed=(cosmeticSeed+0x6D2B79F5)>>>0;let t=cosmeticSeed;
 t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;
}
// Run fn with the brick globals pointing at the pre-built next stage, then
// restore the current stage's, whatever happens.
function withNextStage(n,fn){
 const saved={stage,bricks,rubble,stairDecks,structureShade,brickLayer};
 stage=n.stage;bricks=n.bricks;rubble=[];stairDecks=n.stairDecks;structureShade=n.shade;brickLayer=n.layer;
 try{return fn();}
 finally{n.bricks=bricks;n.stairDecks=stairDecks;n.shade=structureShade;n.layer=brickLayer;
   ({stage,bricks,rubble,stairDecks,structureShade,brickLayer}=saved);}
}
function nextStageSteps(s){
 const steps=[];
 for(let $i61=0,$a61=lootKinds,kind;$i61<$a61.length&&((kind=$a61[$i61]),true);$i61++)steps.push(()=>{if(!crates.has(kind))crateTile(kind);});
 steps.push(()=>{requestPlayArt();prefetchStageArt(s);});
 for(let c=0;c<colors.length;c++)steps.push(()=>{if(ballSheetReady())ballTile(c,3,s);});
 steps.push(()=>{if(!lowGraphics)sunSpot(s);});
 steps.push(()=>{
   const n={stage:s,bricks:[],stairDecks:[],shade:null,layer:null,W,H,ground};
   withNextStage(n,()=>buildBricks(cosmeticRandom));nextBricks=n;
   for(let i=0;i<n.bricks.length;i++)steps.splice(nextWarm.i+1+i,0,()=>{
     const p=n.bricks[i];if(!p||nextBricks!==n)return;
     withNextStage(n,()=>{const w=brickWidth(p);p.face=prism(p,w);p.faceStage=s;p.faceWidth=w;});});
 });
 steps.push(()=>{const n=nextBricks;if(n&&!lowGraphics)withNextStage(n,()=>drawStructureShadows(briefScratch));});
 steps.push(()=>{const n=nextBricks;if(n)withNextStage(n,()=>{if(brickLayerActive())ensureBrickLayer();});});
 // The picture decodes off-thread; wait for it, then paint the backdrop over
 // three frames: the canvas draw pays the decode, each gradient a full fill.
 let pre=null;
 steps.push(()=>{const img=stageArtCache.get(s);
   if(img&&!img.complete)return false;
   if(img&&img.naturalWidth){const c=surface(backdrop.width,backdrop.height);
     paintBackdropArt(c.getContext('2d'),c.width,c.height,img,stages[s],1);pre={stage:s,canvas:c,img};}
 });
 for(const part of [2,4])steps.push(()=>{if(!pre)return;const c=pre.canvas;
   paintBackdropArt(c.getContext('2d'),c.width,c.height,pre.img,stages[s],part);
   if(part===4)preBackdrop={stage:s,canvas:c};});
 return steps;
}
function warmNextStage(){
 if(mode!=='clear'||stage>=stages.length-1)return;
 // Leave the clear's own first frames (banner, music change) alone.
 if(cheerTime<stageWarmDelay)return;
 if(!nextWarm||nextWarm.from!==stage){nextWarm={from:stage,i:0,steps:null,start:performance.now(),done:0};nextWarm.steps=nextStageSteps(stage+1);}
 const w=nextWarm;if(w.done)return;
 const t0=performance.now();
 while(w.i<w.steps.length){
   let r;try{r=w.steps[w.i]();}catch(error){console.warn('stage warm step',w.i,error);r=true;}
   if(r===false)return;            // waiting on an async decode
   w.i++;if(performance.now()-t0>stageWarmBudget)return;
 }
 w.done=performance.now();
}
// Called by loadStage(): take the pre-built bricks when they still fit.
function adoptNextBricks(){
 const n=nextBricks;nextBricks=null;nextWarm=null;
 if(!n||n.stage!==stage||n.W!==W||n.H!==H||n.ground!==ground)return false;
 bricks=n.bricks;rubble=[];stairDecks=n.stairDecks;
 if(n.shade)structureShade=n.shade;
 if(n.layer&&n.layer.cw===canvas.width&&n.layer.ch===canvas.height&&n.layer.low===lowGraphics)brickLayer=n.layer;
 // Keep the game's random stream exactly where buildBricks() would leave it.
 for(let i=0;i<bricks.length;i++)Math.random();
 return true;
}
