'use strict';
// The same sky illuminates the clear-coated bubbles and the hero's gear.
// The tinted sphere strip alone is a quarter of the fully lit sheet, so the
// title and menu never decode the 1024x1280 atlas. Normal play swaps in the
// ray-lit one-shot atlas during the countdown, replacing the flat strip.
const ballTint=document.getElementById('ball-art'),ballLit=document.getElementById('ball-art-lit');
let ballReady=false; // set once every palette tile exists for this stage
let ballArt=ballTint,ballArtLit=false;
function requestBallLit(){
 if(ballArtLit||lowGraphics||!ballLit)return;ballArtLit=true;
 ballLit.src=ballLit.dataset.src;
 // Schedule the decode explicitly at request time instead of letting the
 // first promoteBallLit poll completion: the countdown owns this upload.
 if(typeof ballLit.decode==='function')ballLit.decode().catch(()=>{}).finally(()=>ballLitSettled=true);
 else ballLitSettled=true;
}
// tweak2 round 11 (user): balls were invisible from stage 2 on a slow
// connection. naturalWidth is known as soon as the header arrives, so tiles
// were cut from a half-downloaded sheet (transparent) and, since round 10,
// kept. A sheet is used only once it has fully arrived (complete), and the
// lit one only after its decode settled as well.
let ballLitSettled=false;
function sheetReady(img){return !!img&&img.complete&&img.naturalWidth>0;}
function ballSheetReady(){return sheetReady(ballArt);}
// A freshly cut tile whose centre is transparent came from pixels that were
// not there (an incomplete or lost image): never keep it, retry shortly.
let ballRetryAt=0;
function tileBlank(c){try{return c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1).data[3]===0;}catch{return false;}}
// Promote the lit sheet and rebuild every palette tile in the same countdown
// pass, so no stage ever pays for seven 256px uploads on its first split.
function promoteBallLit(){
 if(!ballArtLit||ballArt===ballLit||!ballLitSettled||!sheetReady(ballLit)||!sheetReady(ballTint))return;
 // Wipe every per-stage palette (current and any pre-built next one) so no
 // tile cut from the tinted strip survives; drawBall never reads a hole because
 // ballArt only switches once every colour of this stage exists again.
 ballTileSets.clear();ballReady=false;
 for(let c=0;c<colors.length;c++)ballTile(c);
 // Only switch sheets once every palette tile really exists, so no frame can
 // ask for a colour that has not been built yet.
 if(ballReady){ballArt=ballLit;keepBallRows();}
}
// Round 10: the browser drops the lit sheet's decoded pixels during play (only
// the cut tiles are drawn), so cutting each later stage's palette from it cost a
// ~200 ms synchronous re-decode at 4x CPU, once per stage. The sheet is decoded
// once, during the first countdown that promotes it, and every stage's
// row is copied into its own 1024x128 strip (about 5 MB in all, kept).
const ballRows=new Map();
function keepBallRows(){
 const px=cellOf(ballLit),rows=Math.min(stages.length,Math.floor(ballLit.naturalHeight/px));
 for(let r=0;r<rows;r++)if(!ballRows.has(r))ballRows.set(r,cutTile(ballLit,0,r*px,ballLit.naturalWidth,px));
}
function surface(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function channels(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}
// Only upload the square cells actually used. Some Canvas2D backends rescale
// the whole multi-megabyte source even when drawing a tiny atlas subrect.
function cutTile(img,x,y,w,h){const c=surface(w,h);c.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h);return c;}
// Both sheets use the same square cells, so the cell size always comes from
// the image: since the 720p art pass the half-size preview is 64 px and the
// lit atlas 128 px per sphere.
const cellOf=img=>img.naturalWidth/8;
// One ball palette + brick face is built per countdown frame, so a stage never
// pays 150-200 ms for its tiles on its first drawn frame (that read as a stall
// whenever the player happened to be moving). Only ever filled during the
// countdown, and never by a draw, so play can still fetch on demand.
function warmBallTiles(){
 if(!ballSheetReady())return;
 const set=ballTileSet(stage);
 for(let c=0;c<colors.length;c++)if(!set[c]){ballTile(c);return;}
}
// tweak2 (user): one palette per stage row, kept for the current stage and the
// next one, so the 5 s stage-clear freeze can build stage N+1's palette
// (stage-warm.js) and its first countdown frame finds it ready. Older rows
// are dropped as soon as they are neither current nor next.
const ballTileSets=new Map();
function ballTileSet(s){
 let set=ballTileSets.get(s);if(!set){set=[];ballTileSets.set(s,set);}
 for(const k of ballTileSets.keys())if(k!==s&&k!==stage&&k!==stage+1)ballTileSets.delete(k);
 return set;
}
// A ball tile costs a 1 MB upload plus a four-step mip chain. Build one per
// call during the countdown (or the previous stage's clear) so a split never
// pays for a missing colour.
function ballTile(c,tier=3,s=stage){
 const set=ballTileSet(s);
 if(!set[c]||!set[c][tier]){
   if(!ballSheetReady()||performance.now()<ballRetryAt)return null;
   const px=cellOf(ballArt);
   // Filter once per stage/color rather than resampling a 256px sphere into
   // a ~25px tiny sprite on every paint. Ready/countdown warms these chains.
   // V6-tweak1: Mercury/Venus stages borrow the Earth row closest to their light.
   const lit=stages[s].ballRow??s,row=ballArt===ballLit&&ballRows.get(lit);
   const mips=[];mips[3]=row?cutTile(row,c*px,0,px,px):cutTile(ballArt,c*px,lit*px,px,px);
   for(let k=2;k>=0;k--){const n=32<<k,t=surface(n,n),g=t.getContext('2d');
     g.imageSmoothingQuality='high';g.drawImage(mips[k+1],0,0,n,n);mips[k]=t;}
   if(tileBlank(mips[0])){ballRetryAt=performance.now()+400;if(row)ballRows.delete(lit);return null;}
   set[c]=mips;if(s===stage&&colors.every((_,i)=>set[i]))ballReady=true;
 }return set[c]&&set[c][tier];
}
// Venus uses the same four physical radii and colour indices, but replaces
// only their painted surface with the corroded toxic sphere. Cached mipmaps
// keep the source atlas out of the animation loop.
const venusToxicArt=document.getElementById('venus-toxic-ball-art'),venusToxicTiles=[];
function venusToxicTile(color,tier=3){
 if(!sheetReady(venusToxicArt))return null;
 if(!venusToxicTiles[color]){
   const px=venusToxicArt.naturalHeight,mips=[];
   const big=surface(256,256),g=big.getContext('2d');g.imageSmoothingQuality='high';
   g.drawImage(venusToxicArt,color*px,0,px,px,0,0,256,256);mips[3]=big;
   for(let k=2;k>=0;k--){const n=32<<k,t=surface(n,n),q=t.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(mips[k+1],0,0,n,n);mips[k]=t;}
   venusToxicTiles[color]=mips;
 }
 return venusToxicTiles[color][tier];
}
function warmVenusToxic(){if(world!==1||!sheetReady(venusToxicArt))return;for(let i=0;i<colors.length;i++)if(!venusToxicTiles[i]){venusToxicTile(i);return;}}
// Moon artwork fits within the same circular bounds as the original balls;
// its irregular painted silhouette is visual only. Highlights are baked into
// the alpha-masked rock so the exterior retains its uneven shape.
const moonRockArt=document.getElementById('moon-rock-ball-art'),moonRockTiles=[],moonWarningTiles=[];
function moonRockTile(color,tier=3){
 if(!sheetReady(moonRockArt))return null;
 if(!moonRockTiles[color]){
   const px=moonRockArt.naturalHeight,mips=[],big=surface(256,256),g=big.getContext('2d');
   g.imageSmoothingQuality='high';g.drawImage(moonRockArt,color*px,0,px,px,0,0,256,256);
   g.globalCompositeOperation='source-atop';const shine=g.createRadialGradient(78,60,2,100,85,93);
   shine.addColorStop(0,'#f5ffffa0');shine.addColorStop(.3,'#d8eaff42');shine.addColorStop(1,'#b9d6ff00');
   g.fillStyle=shine;g.fillRect(0,0,256,256);g.globalCompositeOperation='source-over';mips[3]=big;
   for(let k=2;k>=0;k--){const n=32<<k,t=surface(n,n),q=t.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(mips[k+1],0,0,n,n);mips[k]=t;}
   moonRockTiles[color]=mips;
 }
 return moonRockTiles[color][tier];
}
function moonWarningTile(tier){if(!moonWarningTiles[tier]){const src=moonRockTile(auraBallColor,tier);if(!src)return null;const c=surface(src.width,src.height),g=c.getContext('2d');g.drawImage(src,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#ccffcd';g.fillRect(0,0,c.width,c.height);moonWarningTiles[tier]=c;}return moonWarningTiles[tier];}
function warmMoonRock(){if(world!==4||!sheetReady(moonRockArt))return;for(let i=0;i<colors.length;i++)if(!moonRockTiles[i]){moonRockTile(i);return;}}
// Earth gum and Mars ember art reuse the existing color indices and ball
// radii. The two 8-color atlases load only in their own worlds.
const earthGumArt=document.getElementById('earth-gum-ball-art'),marsSmokeArt=document.getElementById('mars-smoke-ball-art');
const earthGumTiles=[],marsSmokeTiles=[];
function themedBallTile(image,cache,color,tier=3){
 if(!sheetReady(image))return null;
 if(!cache[color]){const px=image.naturalHeight,mips=[],big=surface(256,256),g=big.getContext('2d');
   g.imageSmoothingQuality='high';g.drawImage(image,color*px,0,px,px,0,0,256,256);mips[3]=big;
   for(let k=2;k>=0;k--){const n=32<<k,t=surface(n,n),q=t.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(mips[k+1],0,0,n,n);mips[k]=t;}cache[color]=mips;
 }return cache[color][tier];
}
function earthGumTile(c,k=3){return themedBallTile(earthGumArt,earthGumTiles,c,k);}
function marsSmokeTile(c,k=3){return themedBallTile(marsSmokeArt,marsSmokeTiles,c,k);}
function warmEarthMars(){const spec=world===2?[earthGumArt,earthGumTiles]:world===3?[marsSmokeArt,marsSmokeTiles]:null;if(!spec||!sheetReady(spec[0]))return;for(let i=0;i<colors.length;i++)if(!spec[1][i]){themedBallTile(spec[0],spec[1],i);return;}}
// Cached, continuously moving smoke is decoration only: it has no hitbox,
// cannot affect shots or pickups and never extends beneath the sphere.
const marsBallSmoke=surface(64,64),marsSmokeCtx=marsBallSmoke.getContext('2d');
const marsSmokeGradient=marsSmokeCtx.createRadialGradient(32,32,1,32,32,32);
marsSmokeGradient.addColorStop(0,'#b04b32ad');marsSmokeGradient.addColorStop(.45,'#8f3d2a70');marsSmokeGradient.addColorStop(1,'#57281b00');
marsSmokeCtx.fillStyle=marsSmokeGradient;marsSmokeCtx.fillRect(0,0,64,64);
function drawMarsBallSmoke(b){
 const t=gullTime*.65+b.x*.013,n=lowGraphics?1:3;ctx.save();
 for(let i=0;i<n;i++){const phase=((t+i/n)%1+1)%1,size=b.r*(.35+.4*phase),x=b.x+Math.sin(t*4+i*2.3)*b.r*.23,y=b.y-b.r-b.r*(.08+.62*phase);
   ctx.globalAlpha=.72*(1-phase*.75);ctx.drawImage(marsBallSmoke,x-size*.58,y-size*1.12,size*1.16,size*2.24);}
 ctx.restore();
}
// Project the painted harbor sun onto a convex surface. The half-vector
// between the sun and camera slides across the glass as the object moves.
// Reused result pair: this runs for every ball every frame; callers
// destructure it immediately, so the scratch array never escapes.
const sunNormalScratch=[0,0];
function sunNormal(x,y) {
  const light=stages[stage].light,lx=light[0],ly=light[1]; // tweak4: no destructuring iterator per call
  const dx=lx-x/W, dy=ly-y/H, len=Math.hypot(dx,dy,.32);
  const scale=1/Math.sqrt(2*len*(len+.32));
  sunNormalScratch[0]=dx*scale;sunNormalScratch[1]=dy*scale;
  return sunNormalScratch;
}
const sunSpots = new Map();
function sunSpot(s=stage) {
  if (sunSpots.has(s)) return sunSpots.get(s);
  const c=surface(64,64), g=c.getContext('2d'), halo=g.createRadialGradient(32,32,0,32,32,32);
  halo.addColorStop(0,'#fffcef'); halo.addColorStop(.23,stages[s].sky);
  halo.addColorStop(.48,'#ffe6ac66'); halo.addColorStop(1,'#fff0bd00');
  g.fillStyle=halo;g.fillRect(0,0,64,64);sunSpots.set(s,c);return c;
}
// A display-only override: children still inherit the original palette.
const ballOpacity=.98;
function visibleBallColor(b){return greenLeft>0?auraBallColor:!b.k||bombIn>0?0:b.c;}
// Two synchronized soft flashes; balls stay visible and green throughout.
function auraWarning(left){return left>0&&left<=1?Math.sin(2*Math.PI*left)**2:0;}
function drawBall(b,warning) {
  if(world===0){drawMercuryStone(b,warning);return;}
  const color=visibleBallColor(b);
  // Lighting and reflection were baked at the higher 256px sampling size.
  ctx.globalAlpha=ballOpacity;
  // Draw the sphere whenever there is art OR a fallback to fill, and never let
  // a failed tile leave the shadow alone on the quay with nothing above it.
  // A split creates a child the instant its parent pops, which can be one frame
  // before the rebuilt atlas holds that colour/tier. Drawing nothing left the
  // shadow sitting alone on the quay, so fall through to the flat sphere.
  if(world===3)drawMarsBallSmoke(b);
  const art=(world===1&&venusToxicTile(color,b.k))||(world===2&&earthGumTile(color,b.k))||(world===3&&marsSmokeTile(color,b.k))||(world===4&&moonRockTile(color,b.k))||(ballSheetReady()?ballTile(color,b.k):null);
  const worldArt=world===1&&art===venusToxicTiles[color]?.[b.k]||world===4&&art===moonRockTiles[color]?.[b.k];
  if(art&&art.width){ctx.globalAlpha=worldArt ? .95 : ballOpacity;ctx.drawImage(art,b.x-b.r,b.y-b.r,2*b.r,2*b.r);}
  else{ctx.fillStyle=colors[color];ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,2*Math.PI);ctx.fill();}
  ctx.globalAlpha=1;
  if(warning>0){ctx.save();ctx.globalAlpha=.55*.85*warning;
    const flash=world===4&&worldArt?moonWarningTile(b.k):null;
    if(flash)ctx.drawImage(flash,b.x-b.r,b.y-b.r,2*b.r,2*b.r);
    else{ctx.fillStyle='#ccffcd';ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();}ctx.restore();}
  if(lowGraphics)return; // Static sphere texture; no moving glints or light spill.
  const normal=sunNormal(b.x,b.y),nx=normal[0],ny=normal[1], r=b.r*.19;
  ctx.drawImage(sunSpot(),b.x+nx*b.r-r,b.y+ny*b.r-r,2*r,2*r);
  // A little colored spill pools on the quay just before contact.
  const near = 1 - Math.min(1, Math.max(0,ground-b.y-b.r)/(2*b.r));
  if (near > 0) {
    ctx.save(); ctx.globalAlpha = .28*near; ctx.fillStyle = colors[color];
    ctx.beginPath(); ctx.ellipse(b.x, ground+1,b.r*(.25+.5*near),2*near,0,0,Math.PI*2); ctx.fill(); ctx.restore();
  }
}

// Cache the penumbra texture; changing altitude only changes its projection.
const penumbra=surface(96,96), pg=penumbra.getContext('2d');
const fade=pg.createRadialGradient(48,48,0,48,48,48);
fade.addColorStop(0,'#252137');fade.addColorStop(.47,'#29243cce');fade.addColorStop(1,'#31294700');
pg.fillStyle=fade;pg.fillRect(0,0,96,96);
// Flat quay receiver. Both coordinates of the current sun/moon matter:
// a low dusk light gives a longer cast, directed away from its screen X.
function groundSlope(x){
 const light=stages[stage].light,u=light[0],v=light[1], lightX=narrowHarbor.matches?u*1.16-.09:u;
 return (x/W-lightX)*.38/(.90-v);
}
function shadowFraction(height){return Math.min(1,Math.max(0,height)/ground);}
// Mix adjacent mip resolutions to avoid steps as an object rises or falls.
function shadowLevels(f,draw){
 const lod=4*f,lo=Math.floor(lod),t=lod-lo;draw(lo,1-t);if(t)draw(lo+1,t);
}
const shadeMips=[penumbra];
for(let n=48;n>=6;n/=2){const tile=surface(n,n);tile.getContext('2d').drawImage(shadeMips[shadeMips.length-1],0,0,n,n);shadeMips.push(tile);}
// Blit each penumbra mip into a throwaway surface once. The tiles are built at
// load, but the first real blit is what uploads them to the compositor.
let shadeWarmed=false;
function warmShadeMips(){
 if(shadeWarmed)return;shadeWarmed=true;
 const c=surface(96,96),g=c.getContext('2d');
 for(const t of shadeMips)g.drawImage(t,0,0,16,16);
}
// tweak3 (user): Marcos and Kika each cast one sharp silhouette plus a small
// blob under every boot/paw, all 80% opaque. Silhouette and blobs are painted
// together at full strength into one small layer that is then laid down once
// at 80%, so where a blob overlaps the silhouette it is not darker than 80%.
// tweak7 (user): Marcos's and Kika's shadows match the balls' ground-contact
// shadow strength (drawBallShadow: .68 at h=0) instead of 80%.
const SHADOW_OPACITY=.68,SHADOW_COLOR='#111523';
const shadowLayer=document.createElement('canvas'),shadowLayerContext=shadowLayer.getContext('2d');
function drawCastShadow(x0,y0,w,h,strength,paint){
 if(!(strength>0))return;
 const sx=canvas.width/W,sy=canvas.height/H;
 // Align the layer to the device-pixel grid so it is copied 1:1, unblurred.
 x0=Math.floor(x0*sx)/sx;y0=Math.floor(y0*sy)/sy;
 const pw=Math.ceil(w*sx)+1,ph=Math.ceil(h*sy)+1,g=shadowLayerContext;
 if(shadowLayer.width<pw||shadowLayer.height<ph){shadowLayer.width=Math.max(shadowLayer.width,pw);shadowLayer.height=Math.max(shadowLayer.height,ph);}
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);
 g.setTransform(sx,0,0,sy,-x0*sx,-y0*sy);g.globalAlpha=1;paint(g);
 ctx.save();ctx.globalAlpha=SHADOW_OPACITY*Math.min(1,strength);
 ctx.drawImage(shadowLayer,0,0,pw,ph,x0,y0,pw/sx,ph/sy);ctx.restore();
}
// A contact blob: solid core with a short soft rim. `k` (0..1) fades and
// shrinks it as the boot or paw lifts off the floor; `alpha` scales its
// strength inside the shadow layer (tweak4: Kika's paws).
function paintFootBlob(g,x,y,rx,ry,k,alpha=1){
 if(!(k>0))return;const s=.6+.4*k;
 g.save();g.globalAlpha=k*alpha;g.translate(x,y);g.scale(rx*s,ry*s);
 const r=g.createRadialGradient(0,0,0,0,0,1);r.addColorStop(0,SHADOW_COLOR);r.addColorStop(.72,SHADOW_COLOR);r.addColorStop(1,'rgba(17,21,35,0)');
 g.fillStyle=r;g.beginPath();g.arc(0,0,1,0,2*Math.PI);g.fill();g.restore();
}
function drawGroundShade(x,height,rx,ry,opacity,floor=ground){if(lowGraphics)return;
 const f=shadowFraction(height),cx=x+groundSlope(x)*height,cy=floor+1+4*f;
 ctx.save();shadowLevels(f,(i,weight)=>{ctx.globalAlpha=opacity*weight;ctx.drawImage(shadeMips[i],cx-rx,cy-ry,2*rx,2*ry);});ctx.restore();
}
function drawBallShadow(b){
 if(world===0){const bottom=Math.max(...hexVertices(b).map(v=>v[1])),h=Math.max(0,ground-bottom),f=shadowFraction(h);drawGroundShade(b.x,h,b.r*(.9+.65*f),b.r*(.14+.13*f),.68-.41*f);return;}
 // A shadow is a lie when nothing is drawn above it. If this ball has no
 // drawable tile yet (a split one frame before its colour is rebuilt), skip the
 // shadow too and let drawBall paint the flat fallback sphere instead.
 if(!(world===1&&venusToxicTile(visibleBallColor(b),b.k))&&!(world===2&&earthGumTile(visibleBallColor(b),b.k))&&!(world===3&&marsSmokeTile(visibleBallColor(b),b.k))&&!(world===4&&moonRockTile(visibleBallColor(b),b.k))&&!(ballSheetReady()&&ballTile(visibleBallColor(b),b.k)))return;
 const h=Math.max(0,ground-b.r-b.y),f=shadowFraction(h);
 drawGroundShade(b.x,h,b.r*(.9+.65*f),b.r*(.14+.13*f),.68-.41*f);
}
// floor: the deck top an item will land on (crates), else the quay.
function drawItemShadow(p,r,floor=ground){
 const h=Math.max(0,floor-p.y-r),f=shadowFraction(h);
 drawGroundShade(p.x,h,r*(.95+.5*f),r*(.19+.14*f),.62-.44*f,floor);
}
