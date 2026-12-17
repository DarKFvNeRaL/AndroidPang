'use strict';
let bricks=[],rubble=[],stairDecks=[];
// V4-tweak1: authored stage maps. Nothing is rolled any more (no mirror, no
// ladder-side coin flip), so a stage is built exactly the same way every time.
// Every piece has a job:
//   deck   unbreakable walkway. With a ladder it is a perch to shoot from.
//   glass  breakable: doors, roofs, bridges, steps and balconies.
// Heights follow the ball arcs. From the quay (368) the top edge of a ball
// peaks at: big 45, medium 157, small 239, tiny 293. A slab at y stops every
// tier whose peak is above it, so a perch at 150 is out of reach of all but
// the big balls, and a roof at 255 shelters you from everything but tiny ones.
// A ladder hatch is NOT a hole for balls (round 15, user): every ball bounces
// off the whole deck, hatch included. Only Marcos and his beam use the hatch.
// x anchors are [fraction of the playfield width, offset in px]. Offsets are
// full-size pixels (deck 85, glass 21.25), so pieces that touch keep touching
// on any screen shape; below 536 units of width (portrait) offsets and widths
// scale down together.
//   deck  {l:[f,px], r:[f,px], y, ladder:'L'|'R'|'LR'}  core edges; decks with
//         the same l/r form one stack with one shared ladder shaft.
//   glass {l|r|c:[f,px], n, y}  n bricks butted edge to edge, running right
//         from l, left from r, or centred on c.
const deckUnit=85,glassUnit=21.25,mapFull=536;
const mapScale=()=>Math.min(1,W/mapFull);
const mapX=([f,px])=>f*W+px*mapScale();
const ladderSides={L:[-1],R:[1],LR:[-1,1]};
const earthStageMaps=(()=>{const C=px=>[.5,px],Lw=px=>[0,px],Rw=px=>[1,px];return [
 // 1 Sunrise Harbor - the pier. One deck with a ladder at each end and glass
 //   railings either side. Big and medium balls bounce off its underside.
 {decks:[{l:C(-42.5),r:C(42.5),y:240,ladder:'LR'}],
  glass:[{r:C(-58.5),n:4,y:240},{l:C(58.5),n:4,y:240}]},
 // 2 Coral Steps - one tall ladder to a wide top step with a glass balcony,
 //   a glass step below it and a glass shelf low under the top step.
 {decks:[{l:C(-40),r:C(215),y:160,ladder:'R'}],
  glass:[{r:C(-48),n:5,y:160},{r:C(-154.25),n:5,y:210},{c:C(87.5),n:5,y:290}]},
 // 3 Rosewater Bay - a two-storey jetty on the left wall (step off the shared
 //   ladder halfway up for the lower deck), a jetty with a glass end on the
 //   right, a glass raft between.
 {decks:[{l:Lw(8),r:Lw(263),y:135,ladder:'R'},{l:Lw(8),r:Lw(263),y:225},{l:Rw(-220.5),r:Rw(-135.5),y:215,ladder:'L'}],
  glass:[{r:Rw(0),n:6,y:215},{l:C(22.375),n:8,y:115}]},
 // 4 Violet Quay - a gatehouse deck on one ladder, glass doors from both
 //   walls, and a ladderless quay below: walk off the gatehouse's inner end
 //   to drop onto it.
 {decks:[{l:C(-20),r:C(150),y:175,ladder:'R'},{l:C(-255),r:C(0),y:285}],
  glass:[{l:Lw(0),n:7,y:175},{r:Rw(0),n:4,y:175},{r:Rw(0),n:4,y:285}]},
 // 5 Jade Coast - a lookout with a glass balcony, a ledge with a glass
 //   railing and a ladderless garden below. LOCK (drop): the gold brick hangs
 //   over the garden and can only be shot from it; climb to the lookout and
 //   drop from its inner end (or via the ledge). The gold brick always drops
 //   an extra life, which lands on the garden.
 {decks:[{l:C(40),r:C(210),y:150,ladder:'R'},{l:C(-30),r:C(55),y:220},{l:C(-255),r:C(0),y:285}],
  glass:[{r:C(32),n:4,y:150},{r:Rw(0),n:2,y:150},{l:C(55),n:6,y:220},{l:C(50),n:7,y:290},{c:C(-127.5),n:1,y:214,gold:true}]},
 // 6 Glasswater Cove - a triple-glazed roof between two end decks with a gap
 //   in the middle; drop through the gap onto the island below.
 {decks:[{l:C(-220),r:C(-135),y:175,ladder:'L'},{l:C(135),r:C(220),y:175,ladder:'R'},{l:C(-127.5),r:C(127.5),y:285}],
  glass:[{l:C(-127),n:5,y:175},{r:C(127),n:5,y:175},{l:C(-127),n:4,y:181},{r:C(127),n:3,y:181},
         {l:C(-127),n:3,y:187},{r:C(127),n:3,y:187}]},
 // 7 Ember Pier - a tower, a short glass bridge and a ladderless high pier
 //   (break the bridge and the pier is lost); a long low pier beneath.
 {decks:[{l:C(-237),r:C(-152),y:175,ladder:'L'},{l:C(-80.25),r:C(174.75),y:175},{l:C(150),r:C(235),y:275,ladder:'R'}],
  glass:[{l:C(-144),n:3,y:175},{r:C(142),n:12,y:275}]},
 // 8 Amber Strait - a tower with a long glass bridge reaching over the strait
 //   and a ladderless landing below its end.
 {decks:[{l:C(150),r:C(235),y:140,ladder:'R'},{l:C(-245),r:C(10),y:250}],
  glass:[{r:C(142),n:10,y:140},{l:C(15),n:9,y:290}]},
 // 9 Moonrise Inlet - a terrace on one ladder with a double-glazed walkway
 //   to the left wall; a ladderless terrace under the walkway (shoot a hole
 //   through the walkway and drop through it).
 {decks:[{l:C(-26.25),r:C(228.75),y:205,ladder:'R'},{l:C(-218),r:C(37),y:290}],
  glass:[{r:C(-34.25),n:11,y:205},{r:C(-34.25),n:10,y:211},{r:Rw(0),n:1,y:205}]},
 // 10 Midnight Marina - the fortress: a small tower, a glass bridge, a
 //   ladderless keep and a thick glass hatch to the left wall over a
 //   ladderless pen; a glass shelf under the bridge.
 {decks:[{l:C(190.25),r:C(238),y:200,ladder:'R'},{l:C(-157.75),r:C(97.25),y:200},{l:C(-209.5),r:C(45.5),y:290}],
  glass:[{r:C(-157.75),n:5,y:200},{r:C(-157.75),n:4,y:206},{r:C(-157.75),n:4,y:212},{r:C(-157.75),n:3,y:218},{l:C(97.25),n:4,y:200},
         {l:C(100),n:6,y:242}]}
];})();
// V6-tweak1: the current world's maps (worlds.js setWorld); Earth by default.
let stageMaps=earthStageMaps;
const brickHalf=2.55;
const ladderHalf=8,transferRise=29,transferTime=.6;
// Rung heights above the quay, from one rule shared by the ladder art and the
// climb. The art used to bolt a tread every 10px for h+4px, so a stray tread
// poked out under the quay and the rails ran 9px through the floor; and the
// climb ran on its own clock, so a boot could sit anywhere between two rungs.
// Both read rungsFor() now, so a boot always comes down on a drawn tread.
const rungPitch=10,rungFirst=10;
const rungsFor=h=>{const out=[];for(let H=rungFirst;H<h-4;H+=rungPitch)out.push(H);return out;};
// Map decks carry their own core width (coreW, set by placeFromMap for the
// current W); a deck built by hand (tests) gets the standard 85px.
function coreWidth(b){const k=mapScale();return b.large?(b.coreW??deckUnit*k):glassUnit*k;}
// Extend only ladder decks, keeping the climb lines at the old beam ends.
// Landings and ball bounces retain their original extents; shot collision on a
// lower deck uses the same shaft-side trim as its visible timber.
function brickWidth(b){return (b.large?coreWidth(b):(b.rowWidth??coreWidth(b)))+(b.hasLadders?2*ladderHalf:0);}
// rand: the wood-shade roll. Play uses Math.random; the stage-clear pre-build
// of the next stage (stage-warm.js) passes its own generator.
function buildBricks(rand=Math.random){
 bricks=[];rubble=[];const map=stageMaps[Math.min(stageMaps.length-1,stage)];
 for(const d of map.decks)for(const part of splitDeck(d))bricks.push({spec:part,y:part.y,large:true,wantLadder:!!part.ladder,
   railSides:ladderSides[part.ladder],columns:1,wood:Math.floor(rand()*woodShades.length)});
 for(const g of map.glass)for(let cell=0;cell<g.n;cell++)bricks.push({spec:g,cell,y:g.y,large:false,gold:!!g.gold||world<2&&g.spot&&stage===worldGold[world],
   columns:1,wood:Math.floor(rand()*woodShades.length)});
 planStairs();
}
// A wall-to-wall deck (split:true) is laid as a run of beams of about the
// standard length, so its timber and steel bands keep the usual scale instead
// of stretching one 300px texture across the screen. The ladders stay on the
// two end beams. The beam count is fixed when the stage loads.
function splitDeck(d){
 if(!d.split)return [d];
 const n=Math.max(1,Math.round((mapX(d.r)-mapX(d.l))/(deckUnit*mapScale()))),at=t=>[d.l[0]+(d.r[0]-d.l[0])*t,d.l[1]+(d.r[1]-d.l[1])*t];
 // A laddered beam is drawn ladderHalf wider at both ends, so its inner edge
 // is pulled in by that much: the drawn beams butt exactly.
 const pull=([f,px],dx)=>[f,px+dx];
 return Array.from({length:n},(_,i)=>{
   const ladder=n===1?d.ladder:i===0&&(d.ladder||'').includes('L')?'L':i===n-1&&(d.ladder||'').includes('R')?'R':'';
   let l=at(i/n),r=at((i+1)/n);
   if(n>1&&ladder&&i===0)r=pull(r,-ladderHalf);if(n>1&&ladder&&i===n-1)l=pull(l,ladderHalf);
   return {l,r,y:d.y,ladder};});
}
// Position one map piece for the current W. Called on every planStairs(), so
// a resize reflows the same pieces (broken glass stays broken).
function placeFromMap(p){
 const s=p.spec,k=mapScale();
 if(p.large){const l=mapX(s.l),r=mapX(s.r);p.coreW=r-l;p.u=(l+r)/2/W;p.center=s.l.join()+'|'+s.r.join();return;}
 const bw=glassUnit*k,left=s.l?mapX(s.l):s.r?mapX(s.r)-s.n*bw:mapX(s.c)-s.n*bw/2;
 p.u=clamp((left+(p.cell+.5)*bw)/W,bw/2/W,1-bw/2/W);
}
// Ladders come from the stage map; nothing here is rolled.
function planStairs(){
 // Reflow from the map coordinates on resize, not from a previous correction.
 for(let $i17=0,$a17=bricks,p;$i17<$a17.length&&((p=$a17[$i17]),true);$i17++){p.mapY??=p.y;p.y=p.mapY;delete p.rowWidth;if(p.spec)placeFromMap(p);}
 // Align stacked decks to one continuous shaft. Only the top has a latch,
 // draws rails and casts their shadow.
 const columns=new Map();for(let $i18=0,$a18=bricks,p;$i18<$a18.length&&((p=$a18[$i18]),true);$i18++)if(p.large){const key=p.center??p.u;if(!columns.has(key))columns.set(key,[]);columns.get(key).push(p);}
 for(const decks of columns.values()){
   decks.sort((a,b)=>a.y-b.y);const top=decks[0],sides=decks.find(p=>p.railSides)?.railSides??[1];
   // The stage map says which stacks are climbable and on which side.
   const active=decks.some(p=>p.wantLadder);
   // Only the top deck carries the ladder ends. Every deck in a stack used to
   // get them, so the shaft was capped at each landing and the lower beams ran
   // through it -- read as a second latch. The lower decks now butt up against
   // the shaft edge instead, so the shaft is capped once, at the top.
   for(const p of decks){p.railSides=sides;p.hasLadders=active;p.railTop=active&&p===top;p.ladderFlare=active&&p===top;p.shaftY=top.y;}
 }
 stairDecks=bricks.filter(p=>p.hasLadders);
 // Keep each authored glass row together. If a deck overlaps an end pane,
 // slide the entire row to the nearest free span at the same height rather
 // than lifting individual panes and leaving a broken-looking step. Reflow
 // derives from the full authored row, even if some panes have been broken.
 const solids=bricks.filter(b=>b.large),groups=new Map();
 for(const b of bricks)if(!b.large&&b.spec){if(!groups.has(b.spec))groups.set(b.spec,[]);groups.get(b.spec).push(b);}
 for(const [spec,row] of groups){
   const bw=glassUnit*mapScale(),length=spec.n*bw;
   const left=spec.l?mapX(spec.l):spec.r?mapX(spec.r)-length:mapX(spec.c)-length/2;
   // Inspect the complete authored row, including any panes already broken,
   // so resizing cannot make the surviving panes jump back into a deck.
   const overlaps=Array.from({length:spec.n},(_,i)=>clamp(left+(i+.5)*bw,bw/2,W-bw/2))
     .some(x=>solids.some(p=>Math.abs(p.y-spec.y)<8&&Math.abs(p.u*W-x)<(bw+brickWidth(p))/2-1));
   if(!overlaps)continue;
   const intended=Math.max(0,Math.min(W-length,left));
   function freeAt(y){
     const blocked=solids.filter(p=>Math.abs(p.y-y)<8).map(p=>[Math.max(0,p.u*W-brickWidth(p)/2),Math.min(W,p.u*W+brickWidth(p)/2)]);
     // Do not create a new obstruction across a previously clear ladder.
     for(const deck of stairDecks)if(deck.railTop&&y>deck.y+8)for(const side of deck.railSides){
       const shaft=edgeOf(deck,side),pad=12;
       if(!(intended<shaft+pad&&intended+length>shaft-pad))blocked.push([Math.max(0,shaft-pad),Math.min(W,shaft+pad)]);
     }
     // Avoid relocating a row on top of a separate glass row.
     for(const other of bricks)if(!other.large&&other.spec!==spec&&Math.abs(other.y-y)<5){
       const l=other.u*W-brickWidth(other)/2,r=other.u*W+brickWidth(other)/2;
       if(!(intended<r-1&&intended+length>l+1))blocked.push([Math.max(0,l),Math.min(W,r)]);
     }
     blocked.sort((a,b)=>a[0]-b[0]);
     let spaces=[],edge=0;
     for(const [l,r] of blocked){if(l>edge)spaces.push([edge,l]);edge=Math.max(edge,r);}if(edge<W)spaces.push([edge,W]);
     return spaces.filter(([l,r])=>r-l>=length-1e-6).map(([l,r])=>Math.max(l,Math.min(r-length,intended)));
   }
   let y=spec.y,choices=freeAt(y);
   // If a narrow screen cannot fit the complete row between beams, keep the
   // row intact on the nearest clear course rather than scattering panes.
   for(let i=0;!choices.length&&i<20;i++){y-=10;choices=freeAt(y);}
   const x=choices.length?choices.reduce((a,b)=>Math.abs(a-intended)<=Math.abs(b-intended)?a:b):intended;
   for(const b of row){b.u=(x+(b.cell+.5)*bw)/W;b.y=y;}
 }
 // Close small same-height seams between an intact authored glass run and
 // a deck, including seams caused by ladder flare. Position the full run,
 // not just the surviving panes, so breaking glass cannot close a hole.
 for(const [spec,row] of groups){
   const bw=glassUnit*mapScale(),first=row[0],l=first.u*W-(first.cell+.5)*bw,r=l+spec.n*bw,y=first.y;
   let left=null,right=null;
   for(const d of solids)if(Math.abs(d.y-y)<.01){
     const dl=d.u*W-brickWidth(d)/2,dr=d.u*W+brickWidth(d)/2;
     if(dr<=l+.01&&l-dr<=20.01&&(!left||dr>left.edge))left={edge:dr,gap:l-dr};
     if(dl>=r-.01&&dl-r<=20.01&&(!right||dl<right.edge))right={edge:dl,gap:dl-r};
   }
   if(!left&&!right)continue;
   let nl=left?left.edge:l,nr=right?right.edge:r;
   if(!left)nl=nr-(r-l);if(!right)nr=nl+(r-l);
   // A row between two decks may stretch slightly so both joins stay flush.
   const unit=(nr-nl)/spec.n;
   if(unit<=0||nl<-.01||nr>W+.01)continue;
   const conflicts=bricks.some(o=>!o.large&&o.spec!==spec&&Math.abs(o.y-y)<5&&
     o.u*W+brickWidth(o)/2>nl+1&&o.u*W-brickWidth(o)/2<nr-1&&
     !(o.u*W+brickWidth(o)/2>l+1&&o.u*W-brickWidth(o)/2<r-1));
   if(conflicts)continue;
   for(const b of row){b.rowWidth=unit;b.u=(nl+(b.cell+.5)*unit)/W;}
 }


}
function edgeOf(p,side){return clamp(p.u*W+side*coreWidth(p)/2,15,W-15);}
// A stack shares one continuous ladder: only its highest deck has a hatch.
const shaftKey=p=>p.center??p.u;
function shaftTop(deck){return stairDecks.find(p=>p.railTop&&shaftKey(p)===shaftKey(deck))||deck;}
// Keep the forgiving, unsnapped entry region, but do not confuse the 36-unit
// texture tile (much of which is transparent) with the painted rails. Their
// center, taper and projected sidewalls are also used by ladderMaterial().
const climbReach=()=>18; // entry grace, not the shuffling range
const ladderDepth=3.3;
const ladderRailCenter=(side,t)=>side*(1.3+4*t);
const ladderRailHalf=t=>5.6+2.4*t;
const ladderFront=(side,t,s)=>ladderRailCenter(side,t)+s*ladderRailHalf(t);
function ladderOffsets(deck,side,feet=player.feet){
 const origin=deck.shaftY??deck.y,t=clamp((feet-origin)/Math.max(1,ground-origin),0,1);
 // Include the projecting tread lip on the inside and the receding rail
 // sidewall on the outside, clipped to the tile. These are the outermost
 // painted pixels at this height; the rails lean and taper with t.
 const left=Math.max(-18,ladderFront(side,t,-1)-.35-ladderDepth),
       right=Math.min(18,ladderFront(side,t,1)+1.9+ladderDepth),
       // Strafe range trimmed 5% at each end (10% in total), so the hero stays
       // inside the painted rails instead of riding their outer edge.
       inset=(right-left)*.05;
 return {left:left+inset,right:right-inset};
}
// A forgiving entry may attach up to the 18-unit tile edge, but an attached
// character belongs on the painted rails: glide at shuffle speed instead of
// snapping, and never let a sideways push move further off the paint.
function easeOntoRails(c,controlDt){
 const b=ladderOffsets(c.deck,c.side),was=c.off||0,target=clamp(was,b.left,b.right);
 if(target!==was)c.off=was+clamp(target-was,-46*controlDt,46*controlDt);
 return b;
}
// Glass crosses a shaft when its footprint overlaps the actual tapered rails
// at that height. The top deck is the end of the shaft, not an obstruction.
function stairGlass(c,from,to,down){
 const x=edgeOf(c.deck,c.side),top=c.deck.y-brickHalf;
 let hit=null,limit=to;
 for(let $i20=0,$a20=bricks,b;$i20<$a20.length&&((b=$a20[$i20]),true);$i20++){if(b.large||b.y<=top||b.y>ground)continue;
   const origin=c.deck.shaftY??c.deck.y,t=clamp((b.y-origin)/(ground-origin),0,1),mid=x+c.side*(1.3+4*t);
   if(Math.abs(b.u*W-mid)>brickWidth(b)/2+5.6+2.4*t)continue;
   const edge=down?b.y-brickHalf:b.y-brickHalf+5.95;
   if(down?from>edge||to<edge:from<edge||to>edge+heroHeight)continue;
   const y=down?edge:Math.min(from,edge+heroHeight);
   if(!hit||(down?y<limit:y>limit)){hit=b;limit=y;}
 }return hit&&{brick:hit,y:limit};
}
function useStairs(down=false,controlAllowed=false){
 // A climb button may call this directly between ticks. Defer attachment
 // until the successful-shot control lock ends; the held input is retained.
 if(mode!=='playing'||player.climb||(!controlAllowed&&typeof heroControlLockRemaining==='function'&&heroControlLockRemaining()>0))return;
 let best=null,distance=climbReach();
 for(let $i21=0,$a21=stairDecks,deck;$i21<$a21.length&&((deck=$a21[$i21]),true);$i21++){if(down?deck!==player.deck:deck.y-brickHalf>=player.feet-1)continue;
   for(let $i22=0,$a22=deck.railSides,side;$i22<$a22.length&&((side=$a22[$i22]),true);$i22++){const d=Math.abs(edgeOf(deck,side)-player.x);
     if(d<distance||d===distance&&(!best||deck.y>best.deck.y)){best={deck,side};distance=d;}}
 }
 if(best){
   const landing=best.deck,top=shaftTop(landing),atHatch=down&&landing===top;
   best.deck=top;
   if(atHatch&&stairGlass(best,player.feet,player.feet+transferRise,true))return;
   if(atHatch)best.transfer={down:true,t:0,deckX:player.x,rise:transferRise};
   // Ground and lower-deck entries join the open shaft directly. Keep the
   // exact initial x, including either edge of the painted ladder frame.
   // The top hatch also interpolates from/to this same attachment offset.
   const off=clamp(player.x-edgeOf(top,best.side),-climbReach(top),climbReach(top));
   player.climb={...best,off,moving:0};
   player.falling=false;player.deck=null;player.dy=0;}
}
// Both directions share the same hand-over-lip path. The last rung is
// below the surface; the leading boot lands slightly inboard of the shaft.
function moveTransfer(c,dt){
 const a=c.transfer;a.t=Math.min(1,a.t+dt/transferTime);
 const p=a.down?1-a.t:a.t,e=p*p*(3-2*p),shaftX=edgeOf(c.deck,c.side)+(c.off||0);
 player.x=shaftX+(a.deckX-shaftX)*e;
 player.feet=c.deck.y-brickHalf+a.rise*(1-e);player.face=-c.side;player.moving=true;
 if(a.t>=1){if(a.down){delete c.transfer;}else{player.deck=c.deck;player.climb=null;}}
}
// Reaching inward at the level of an intermediate deck steps onto it without
// opening a nonexistent latch. Elsewhere, pushing off a rung still drops.
function leaveRung(c,side){
 const railX=edgeOf(c.deck,c.side),reach=climbReach(c.deck);
 const landing=side===-c.side?stairDecks.find(p=>p!==c.deck&&p.y>c.deck.y&&
   shaftKey(p)===shaftKey(c.deck)&&p.railSides.includes(c.side)&&
   Math.abs(player.feet-(p.y-brickHalf))<=5):null;
 // A deck landing stays at the inner edge of the painted frame so Up can
 // immediately reattach without a snap; a true drop clears the frame instead.
 player.climb=null;player.x=railX+side*(landing?reach:reach+2);player.dy=0;
 if(landing){player.deck=landing;player.feet=landing.y-brickHalf;player.falling=false;}
 else{player.deck=null;player.falling=true;player.dropStart=player.feet+1e-3;}
}
// New Marcos test build: climbing 15% slower (was 98 units/s).
const ladderClimbSpeed=83.3;
const ladderAnalogEntryAngle=20*Math.PI/180;
function ladderAnalogUpIntent(){
 // Holding fire (touch or keyboard) never starts a climb, so diagonal shots
 // beside a ladder keep their aim.
 if(firePointers.size||held.fire.size)return false;
 // The snapped axes are a unit vector, so entry is purely angular: within
 // 20 degrees of straight up -- the 70-110 band on a protractor. Pushes at
 // or below 70 degrees (shallow diagonals) aim or walk instead of climbing.
 return analog.y<0&&Math.atan2(Math.abs(analog.x),-analog.y)<=ladderAnalogEntryAngle;
}
function moveOnStairs(dt,controlDt=dt){
 // Ladder speed is constant too: same 25% dead-zone direction switch as
 // ground movement, so partial stick tilt never crawls the climb.
 const vertical=controlDt?clamp(Number(held.descend.size>0)-Number(held.climb.size>0)+(Math.abs(analog.y)>=.25?Math.sign(analog.y):0),-1,1):0;
 // Entry is intentionally stricter than movement after attachment: a touch
 // stick must point within 20 degrees of straight up (70-110 on a
 // protractor) to latch. Keyboard up remains an explicit command; descending
 // from a deck remains available through the existing down control.
 if(!player.climb&&controlDt){
   if(held.climb.size&&!held.descend.size)useStairs(false,true);
   else if(held.descend.size&&!held.climb.size)useStairs(true,true);
   else if(ladderAnalogUpIntent())useStairs(false,true);
   else if(analog.y>=.25)useStairs(true,true);
 }
 if(player.climb?.transfer){if(controlDt)moveTransfer(player.climb,controlDt);else player.moving=false;return;}
 // A held rung is a stable support. Do not resnap its offset or consume
 // sideways/up/down controls during a shot, but keep the falling path below
 // active for players who were already airborne.
 if(player.climb&&!controlDt){player.moving=false;return;}
 if(player.climb){if(!vertical){
     // No up/down: he holds his height on the rungs instead of dropping off.
     // That is the stop-anywhere behaviour -- the climb is a position, not a
     // committed animation. The only ways off are the ground, a deck, or a
     // sideways shuffle to the edge of the shaft.
     // A clear sideways push shuffles; a slight diagonal lean does not.
     const side=held.left.size>0? -1 : held.right.size>0? 1 : Math.abs(analog.x)>=.25?Math.sign(analog.x):0;
     const c=player.climb;
     // The offset lives on the climb state because every branch below re-snaps
     // x to the rail; a bare x nudge would be overwritten each frame.
     // The range is the painted rail span at this height, not the padded
     // 36-unit tile: the tile's transparent margin left him hanging in air.
     const b=easeOntoRails(c,controlDt);
     if(side){
       const was=c.off||0,
         want=clamp(was+side*46*controlDt,Math.min(b.left,was),Math.max(b.right,was));
       // Hold the limit, then let go. Inside the painted span he shuffles;
       // keep pushing past the visible rail and he steps off the rung and
       // drops from wherever he is, instead of hitting an invisible wall.
       if(want===was&&(side<0?was<=b.left+1e-6:was>=b.right-1e-6)){leaveRung(c,side);return;}
       c.off=want;
     }
     player.x=edgeOf(c.deck,c.side)+c.off;
     // One footfall per rung: only a real change of height advances the stride.
     const stepped=Math.abs((c.moving||0)-(player.feet||0))>.01;
     c.moving=player.feet;player.moving=stepped||!!side;
     return;}
   const {deck,side:rail}=player.climb;const speed=ladderClimbSpeed*(overtime?.25:1)*(gullSlow>0?.5:1);
   // A held left/right shifts across the rung even mid-climb, so he can line a
   // foot up with a rung instead of being locked to the rail centre.
   const shuffle=held.left.size>0?-1:held.right.size>0?1:Math.abs(analog.x)>=.25?Math.sign(analog.x):0;
   // Same painted-rail span while moving: he stays on the rails he climbs.
   const b=easeOntoRails(player.climb,controlDt);
   // Same rule while moving: a shuffle that keeps pressing past the visible
   // rail steps off the ladder and falls from that height.
   if(shuffle){
     const was=player.climb.off||0,
       want=clamp(was+shuffle*46*controlDt,Math.min(b.left,was),Math.max(b.right,was));
     if(want===was&&(shuffle<0?was<=b.left+1e-6:was>=b.right-1e-6)){leaveRung(player.climb,shuffle);return;}
     player.climb.off=want;
   }
   player.x=edgeOf(deck,rail)+(player.climb.off||0);
   const glass=stairGlass(player.climb,player.feet,player.feet+vertical*speed*controlDt,vertical>0);
   player.climb.block=glass?.brick;if(glass){player.feet=glass.y;player.moving=false;
     // Shift across the rung to brace under the near corner. The launcher
     // still fires straight up from the hero, even for an edge overlap.
     const cx=glass.brick.u*W,half=brickWidth(glass.brick)/2;player.x=clamp(player.x,cx-half,cx+half);return;
   }
   const rung=deck.y-brickHalf+transferRise;
   if(vertical<0&&player.feet+vertical*speed*controlDt<=rung){const remaining=controlDt-Math.max(0,player.feet-rung)/(-vertical*speed);
     const landingX=clamp(player.x-rail*Math.min(8,coreWidth(deck)/4),
       deck.u*W-brickWidth(deck)/2+2,deck.u*W+brickWidth(deck)/2-2);
     player.climb.transfer={down:false,t:0,deckX:landingX,rise:Math.min(rung,player.feet)-(deck.y-brickHalf)};
     moveTransfer(player.climb,Math.max(0,remaining));return;}
   const wasFeet=player.feet;
   player.feet=clamp(player.feet+vertical*speed*controlDt,deck.y-brickHalf,ground);
   const moved=Math.abs(player.feet-wasFeet)>.01;player.moving=moved;
   // Arriving at the top deck must plant him on it, not at the rail: standing
   // on the rail end is outside the walk-off test, so he used to step over the
   // lip and fall the moment he finished a climb. Same inboard shift the
   // mid-shaft deck stop uses.
   if(player.feet===deck.y-brickHalf){player.feet=deck.y-brickHalf;
     player.x=edgeOf(deck,rail)-rail*Math.min(8,coreWidth(deck)/4)+(player.climb.off||0);
     player.deck=deck;player.climb=null;}else if(player.feet===ground)player.climb=null;return;}
 if(player.deck&&Math.abs(player.x-player.deck.u*W)<=brickWidth(player.deck)/2+2){
   // He may walk off the end of a course like a ledge, but a breakable brick
   // under him is solid ground while he is on it.
   player.feet=Math.min(player.feet,player.deck.y-brickHalf);return;}
 player.deck=null;if(player.feet>=ground){player.falling=false;player.dy=0;return;}
 if(!player.falling){player.dropStart=player.feet;player.dy=0;player.falling=true;}
 const from=player.feet,drop=Math.max(0,from-(player.dropStart??from));
 player.dy+=Math.min(1250,470+4*drop)*dt;
 let to=from+player.dy*dt,land=null;
 // Land on anything solid he passes through: the beams and the clay courses.
 // Standing on clay is stable -- it only breaks when an arrow hits it.
 for(let $i23=0,$a23=bricks,p;$i23<$a23.length&&((p=$a23[$i23]),true);$i23++){const top=p.y-brickHalf;
   if(from<=top&&top<=to&&Math.abs(player.x-p.u*W)<=brickWidth(p)/2+2){to=top;land=p;}}
 player.feet=Math.min(ground,to);
 if(land||player.feet===ground){player.deck=land;player.falling=false;player.dy=0;}

}
// A tapered pair of channel rails projects forward from the mounting bolts.
// Draw back brackets, rails, then front-mounted treads in depth order. Cache the
// finished projection at 3x resolution. The shaft/collision center is unchanged.
let ladderKey='',ladderTiles=new Map();
function ladderMaterial(h,side){
 const key=h+':'+side,light=stages[stage];if(ladderKey!==stage){ladderKey=stage;ladderTiles.clear();}
 if(ladderTiles.has(key))return ladderTiles.get(key);
 const tile=surface(36*3,Math.ceil(h+17)*3),g=tile.getContext('2d');g.scale(3,3);g.translate(18,0);
 const quad=(color,a,b,c,d)=>{g.fillStyle=color;g.beginPath();g.moveTo(...a);for(const p of [b,c,d])g.lineTo(...p);g.closePath();g.fill();};
 // The tile is painted at p.y-1, so tile row y(1)=h+1 lands exactly on the quay
 // line: the rails stand on the floor instead of running through it, which is
 // what happened while y(1) was h+9.
 const front=(t,s)=>side*(1.3+4*t)+s*(5.6+2.4*t),y=t=>1+t*h,dx=3.3,dy=-3.2;
 // Standoffs bridge the visible gap to the platform. Feet project beyond its plane.
 for(const s of [-1,1]){const x=front(0,s);quad('#516079',[x-1,-1],[x+3,-2],[x+1,7],[x-2,7]);
   const foot=front(1,s);quad('#303740',[foot-2,y(1)+1],[foot+1,y(1)-3],[foot+5,y(1)-3],[foot+2,y(1)+1]);}
 const gleam=light.sky;
 for(const s of [-1,1]){const a=front(0,s),b=front(1,s),yt=y(0),yb=y(1),w=1.9;
   quad('#465a6e',[a+w,yt],[a+w+dx,yt+dy],[b+w+dx,yb+dy],[b+w,yb]);
   const steel=g.createLinearGradient(0,yt,0,yb);for(const [at,c] of [[0,'#99aab8'],[.22,'#ebf9ff'],[.37,'#7791a3'],[.43,'#cedee6'],[.7,'#8098ac'],[1,'#d5e5f0']])steel.addColorStop(at,c);
   quad(steel,[a,yt],[a+w,yt],[b+w,yb],[b,yb]);
   // Curved polished edge: strips with different normals reflect the sky,
   // quay and sun in separate bands along the tapered channel.
   for(let i=0;i<8;i++){const t=(i+.5)/8,n=2*t-1,z=Math.sqrt(1-n*n),rx=2*n*z;
     const hot=Math.exp(-((rx-(light.light[0]-.5)*1.6)**2)/.037),f=.12+.68*(1-z)**3;
     const band=g.createLinearGradient(0,yt,0,yb);
     for(const [v,c] of [[0,gleam],[.30,'#dcf3ff'],[.49,'#506d84'],[.53,'#272f42'],[.59,gleam],[1,'#7d8d9f']])band.addColorStop(v,c);
     const l=w*i/8,r=w*(i+1)/8+.07;g.globalAlpha=.7;quad(band,[a+l,yt],[a+r,yt],[b+r,yb],[b+l,yb]);
     g.globalAlpha=Math.min(.9,f+hot*.63);quad('#f7fbff',[a+l,yt],[a+r,yt],[b+r,yb],[b+l,yb]);
   }g.globalAlpha=1;quad(gleam,[a,yt],[a+.55,yt],[b+.75,yb],[b,yb]);
   quad('#edf7ff',[a,yt],[a+dx,yt+dy],[a+w+dx,yt+dy],[a+w,yt]);
   for(let v=11;v<h;v+=40){const t=v/h,x=front(t,s);g.fillStyle='#333f50';g.fillRect(x-.3,y(t),w+.6,2.6);g.fillStyle='#d8f4ff';g.fillRect(x+.3,y(t)+.3,.8,.8);}}
 // Steps bolt onto the near faces, then project towards the player's boots
 // (opposite the receding dx/dy used for the rail sidewalls).
 // A rung at height H above the quay sits v px down from the deck; y() maps
 // that back to the tile, so the treads land on the grid the climb reads.
 for(const H of rungsFor(h)){const v=h-H,t=v/h,a=front(t,-1)-.35,b=front(t,1)+1.95,yy=y(t),lipY=yy-dy;
   const top=g.createLinearGradient(a,yy,b,lipY);top.addColorStop(0,'#778c9b');top.addColorStop(.28,'#edfaff');top.addColorStop(.76,gleam);top.addColorStop(1,'#97acb9');
   quad(top,[a,yy],[b,yy],[b-dx,lipY],[a-dx,lipY]);
   quad('#485b69',[a-dx,lipY],[b-dx,lipY],[b-dx,lipY+1.65],[a-dx,lipY+1.65]);
   for(let x=a+2;x<b-1;x+=2.5){g.fillStyle='#506475';g.fillRect(x-dx*.52,yy+1.35,1,.52);}
   g.fillStyle='#f3fbff';g.fillRect(a-dx,lipY,b-a,.48);
 }
 worldLadderTint(tile);ladderTiles.set(key,tile);return tile;
}
function drawStairs(g=ctx){for(let $i24=0,$a24=stairDecks,p;$i24<$a24.length&&((p=$a24[$i24]),true);$i24++){if(!p.railTop)continue;const h=ground-p.y;for(let $i25=0,$a25=p.railSides,side;$i25<$a25.length&&((side=$a25[$i25]),true);$i25++){const tile=ladderMaterial(h,side);g.drawImage(tile,edgeOf(p,side)-18,p.y-1,tile.width/3,tile.height/3);}}}
// Static geometry projects onto a narrow strip of quay. Rebuild only when
// the stage, viewport, or surviving brick set changes, never per actor.
let structureShade=null;
function drawStructureShadows(g=ctx){if(!bricks.length)return;
 // tweak4: while the static layer is in use the shade is painted into it.
 if(g===ctx&&brickLayerActive())return;
 if(!structureShade||structureShade.map!==bricks||structureShade.n!==bricks.length||structureShade.decks!==stairDecks||structureShade.w!==W||structureShade.stage!==stage){
   // Never bake a larger-than-Full-HD backing surface. This cache is a wide,
   // horizontal strip even when the playfield itself is in portrait.
   const k=Math.min(3,maxRenderLong/W,maxRenderShort/36),
         tile=surface(Math.min(maxRenderLong,Math.ceil(W*k)),Math.min(maxRenderShort,Math.ceil(36*k))),g=tile.getContext('2d');g.scale(k,k);
   for(let $i26=0,$a26=bricks,p;$i26<$a26.length&&((p=$a26[$i26]),true);$i26++){const h=ground-p.y,x=p.u*W,w=brickWidth(p),dx=h*groundSlope(x),dy=2+h*.081;
     if(p.railTop)for(let $i27=0,$a27=p.railSides,side;$i27<$a27.length&&((side=$a27[$i27]),true);$i27++){const rail=edgeOf(p,side);g.save();g.transform(1,0,groundSlope(rail)-side*4/h,.081-9/h,rail+side*5.3,11);
       g.fillStyle='#1c162b6b';g.fillRect(-7,0,2.8,h);g.fillRect(4.2,0,2.8,h);
       for(let z=h-4;z>0;z-=9.5)g.fillRect(-5,z-1.7,10,1.7);g.restore();}
     // tweak1: breakable bricks cast no shadow; only the unbreakable decks
     // (and the ladder rails above) do.
     if(!p.large)continue;
     g.fillStyle='#211a303f';g.fillRect(x+dx-w*.53,dy-1.4,w*1.06,3.8);g.fillStyle='#20192840';g.fillRect(x+dx-w*.5,dy-.65,w,2);
   }structureShade={map:bricks,n:bricks.length,decks:stairDecks,w:W,stage,tile};
 }g.drawImage(structureShade.tile,0,ground-1,W,36);
}
// Preserve the map on narrow screens: if an opening bubble overlaps a ledge,
// find the closest safe starting point rather than deleting a brick.
function clearSpawn(b){
 const open=(x,y)=>bricks.every(p=>Math.hypot(Math.max(0,Math.abs(x-p.u*W)-brickWidth(p)/2),Math.max(0,Math.abs(y-p.y)-3))>=b.r+1);
 if(open(b.x,b.y))return;
 let best=Infinity,point=null;for(let y=b.r+1;y<=ground-b.r-heroHeight;y+=6)for(let x=b.r;x<=W-b.r;x+=6){
   const d=(x-b.x)**2+(y-b.y)**2;if(d<best&&open(x,y)){point={x,y};best=d;}
 }if(point)Object.assign(b,point);
}
// True inside a drawn ladder's lane. The art is 36px wide on each side of the
// deck centre, and the rails lean 1.3..5.3px further out at the bottom.
function inLadderLane(x){
 // tweak4: indexed loops (same order and result, no iterators on this hot path).
 for(let i=0;i<stairDecks.length;i++){const p=stairDecks[i];if(!p.railTop)continue;const sides=p.railSides;
   for(let j=0;j<sides.length;j++)if(Math.abs(x-edgeOf(p,sides[j]))<24)return true;}
 return false;
}
function bounceOnBricks(b){
 // The rungs are a ladder to climb, not an obstacle to bounce off: a ball that
 // ricocheted off the rails turned the shaft into a trap that lobbed balls
 // into the player from below. The rails and rungs are not bricks, so they
 // never stop a ball; only the solid beams and the glass do.
 // tweak2 round 15 (user): "the hatch should not work for balls!". This used to
 // skip EVERY brick while the ball's centre was within 24 of a rail, whatever
 // its size, so a big ball (75 across) sank through the solid deck beside the
 // 36-unit hatch and through nearby glass (2,019 of 7,520 test launches). Now
 // nothing is skipped: the deck, hatch included, is solid for every ball.
 for(let $i28=0,$a28=bricks,p;$i28<$a28.length&&((p=$a28[$i28]),true);$i28++){
   const dy=b.y-p.y;if(Math.abs(dy)>=brickHalf+b.r)continue;
   const x=p.u*W,w=brickWidth(p)/2,dx=b.x-x;
   const ox=w+b.r-Math.abs(dx),oy=brickHalf+b.r-Math.abs(dy);if(ox<=0||oy<=0)continue;
   // Round 15: a gap narrower than the ball (e.g. two glass rows 36.9 apart
   // and a 37.4 medium ball) is closed. If the vertical push would put the
   // ball into another brick on that side, it does not fit: bounce it off
   // this brick sideways, as off a wall, instead of pinching it in the slot.
   // Only at the brick's end (overlap under one radius) and only while the ball
   // is moving towards this brick: elsewhere a sideways push would drop it into
   // another brick or run it along a row of panes.
   const vSign=Math.sign(dy)||-1,vy=p.y+vSign*(brickHalf+b.r);
   if(ox<oy||ox<=b.r&&b.dx*dx<0&&ballPinched(b,p,vy,vSign)){const sign=Math.sign(dx)||1;b.x=x+sign*(w+b.r);if(b.dx*sign<0)b.dx*=-1;}
   else{b.y=vy;if(b.dy*vSign<0)b.dy=vSign*Math.max(80,Math.abs(b.dy));}
 }
}
// Would the ball, moved to height y off brick p, overlap another brick on that
// side? Measured with the real circle, so grazing a corner does not count.
function ballPinched(b,p,y,sign){
 for(let $i29=0,$a29=bricks,q;$i29<$a29.length&&((q=$a29[$i29]),true);$i29++){if(q===p||sign*(q.y-p.y)<=0)continue;
   const hw=brickWidth(q)/2,cx=clamp(b.x,q.u*W-hw,q.u*W+hw),cy=clamp(y,q.y-brickHalf,q.y+brickHalf);
   if((b.x-cx)**2+(y-cy)**2<(b.r-.01)**2)return true;}
 return false;
}
// Triangulate the pane around the harpoon impact. Adjacent shards start at
// shared edges, then separate, spin edge-on and catch the harbor light.
function hitBrick(i,shotX){const p=bricks[i];if(p.large)return;
 const cx=p.u*W,w=brickWidth(p),origin=clamp((shotX??cx)-cx,-w*.43,w*.43),impact=[origin,1.5];
 bricks.splice(i,1);points(50);labels.push({x:cx,y:p.y,t:.65,text:'+50'});
 const rim=[];for(const side of [-1,1])for(let j=0;j<=6;j++){
   const t=(j+(j===0||j===6?0:(Math.random()-.5)*.55))/6;
   rim.push([side*w*(.5-t),side*3.6]);}
 for(let j=0;j<rim.length;j++){
   const a=rim[j],b=rim[(j+1)%rim.length],x=(a[0]+b[0]+origin)/3,y=(a[1]+b[1]+impact[1])/3;
   const shape=new Path2D();shape.moveTo(origin-x,impact[1]-y);shape.lineTo(a[0]-x,a[1]-y);shape.lineTo(b[0]-x,b[1]-y);shape.closePath();
   rubble.push({shape,x:cx+x,y:p.y+y,t:0,dx:(x-origin)*5+(Math.random()-.5)*25,dy:-28-48*Math.random()+y*6,
     spin:(Math.random()-.5)*19,roll:5+Math.random()*11,life:.48+Math.random()*.32,gold:!!p.gold});
 }sfx('glass');
 // The stage-5 lock brick always pays an extra life; it lands on a deck below.
 if(p.gold)dropBoost('life',cx,p.y);else dropSourceLoot('brick',cx,p.y);
}
// Maple, pine, oak, cedar, cherry and walnut. Material is chosen at spawn,
// never per draw; long decks keep their steel bands across all species.
const woodShades=[['#f4ca8d','#c38e52','#815133'],['#edb474','#c07d3d','#7c4829'],['#d9a464','#9f6b3c','#694328'],['#ce8958','#a45b36','#683b28'],['#c47c56','#924a36','#5c3027'],['#aa7c58','#75513a','#483024']];
// Software surface shader. A rounded bevel bends the reflected sky/horizon
// around an blue-glass core; thickness controls transmission and edge color.
// Small material swatches are cached, not evaluated in the gameplay loop.
const glassTiles=new Map();
function glassFace(k,sky,sun){
 const key=k+sky+sun+'/'+world;if(glassTiles.has(key))return glassTiles.get(key);
 const c=surface(128,36),g=c.getContext('2d'),im=g.createImageData(128,36),light=channels(sky);
 for(let j=0;j<36;j++)for(let i=0;i<128;i++){
   const u=(i+.5)/128,v=(j+.5)/36,edge=(d,b)=>Math.max(0,1-d/b)**1.5;
   const nx=.82*(edge(1-u,.10)-edge(u,.10)),ny=.88*(edge(v,.28)-edge(1-v,.29)),nz=Math.sqrt(Math.max(.02,1-nx*nx-ny*ny));
   const rx=2*nz*nx,ry=2*nz*ny,fr=.06+.68*(1-nz)**3;
   const h=v*.85-.30*ry+.10*Math.sin(u*5+k)-.14*u;
   const skyBand=h<.30?.68:h<.43?.10:.31+.11*Math.cos(25*h),caustic=Math.exp(-((h-.69)**2)/.003);
   const streak=u+.21*v+.32*rx-sun*.33-k*.019,reflection=Math.exp(-((streak-.20)**2)/.0007)+.47*Math.exp(-((streak-.28)**2)/.00010);
   const glint=Math.min(1,fr+reflection*.67+skyBand*.25+caustic*.28),o=(j*128+i)*4;
   const dye=[38-19*h,164-68*h,227-47*h];
   for(let ch=0;ch<3;ch++)im.data[o+ch]=dye[ch]*(1-glint)+(.55*light[ch]+.45*255)*glint;
   im.data[o+3]=255;
 }g.putImageData(im,0,0);worldGlassTint(c);glassTiles.set(key,c);return c;
}
const earthMasonry=woodShades.map(([light,mid,dark],k)=>[false,true].map(large=>{
 if(!large)return null;
 light=['#514033','#49392c','#463427','#50392a','#443228','#403027'][k];mid='#2a201b';dark='#180f0d';
 const c=surface(large?300:75,24),g=c.getContext('2d'),w=c.width;
 g.fillStyle=dark;g.fillRect(0,1,w,23);const grad=g.createLinearGradient(0,1,0,22);
 grad.addColorStop(0,light);grad.addColorStop(.27,mid);grad.addColorStop(.84,mid);grad.addColorStop(1,dark);g.fillStyle=grad;g.fillRect(1,1,w-2,20);
 g.lineWidth=.85;for(let j=0;j<7;j++){g.beginPath();g.strokeStyle=large?(j%2?'#80644346':'#19110f66'):(j%2?'#ffeac788':'#824f2f85');for(let x=1;x<w;x+=2){const y=2+j*2.8+Math.sin(x*.062+k+j)*1.15+Math.sin(x*.17+j)*.45;x===1?g.moveTo(x,y):g.lineTo(x,y);}g.stroke();}
 for(let x=18+k*3;x<w-8;x+=74){g.strokeStyle=dark;g.beginPath();g.ellipse(x,11,6,1.7,-.11,0,Math.PI*2);g.stroke();}
 if(large)for(const x of [5,w/2,w-11]){g.fillStyle='#394752';g.fillRect(x,1,7,21);g.fillStyle='#d1c9b8';g.fillRect(x+2,4,2,2);g.fillRect(x+2,15,2,2);}
 return c;
}));
let masonry=earthMasonry; // V6-tweak1: worlds.js swaps in the Mercury/Venus decks
// Orthographic material shader: the front, top and end grain have distinct
// normals. Bake once per material/width/segment; hatch pieces rotate with
// their own top and end faces instead of opening a hole in the collision box.
let prismStage=-1,prismWidth=0;const prisms=new Map();
// A ladder transfer slides a cut through the pane, so its start/end sweep
// continuously. Quantise to 1/24 so the same few slices are reused instead of
// supersampling a fresh tile every frame, and keep the map bounded.
function prism(p,w,start=0,end=1){
 if(stage!==prismStage||W!==prismWidth){prisms.clear();prismStage=stage;prismWidth=W;}
 start=Math.round(start*24)/24;end=Math.round(end*24)/24;
 const key=[+p.large,p.wood,w,start,end,+!!p.gold].join('/');
 const hit=prisms.get(key);if(hit){prisms.delete(key);prisms.set(key,hit);return hit;}
 const light=stages[stage],sun=light.light[0],front=p.large?masonry[p.wood??0][1]:glassFace(p.wood??0,light.sky,sun);
 const h=5.95,d=3,r=2.7,k=4;
 const tile=surface(Math.ceil((w+d)*k),Math.ceil((h+r)*k)),g=tile.getContext('2d');g.scale(k,k);g.translate(0,r);
 const srcX=front.width*start,srcW=front.width*(end-start);
 // Reproject the front texture across the top: reflections and steel bands
 // follow the bevel rather than ending at the silhouette.
 g.save();g.transform(1,0,-d/r,1,0,0);g.drawImage(front,srcX,0,srcW,front.height,0,-r,w,r);
 g.fillStyle=p.large?light.sky+'65':'#bdeeff70';g.fillRect(0,-r,w,r);g.restore();
 const side=g.createLinearGradient(w,0,w+d,0);side.addColorStop(0,p.large?'#191821':'#18517d');side.addColorStop(1,p.large?'#4c3b33':'#9deeff');
 g.fillStyle=side;g.beginPath();g.moveTo(w,0);g.lineTo(w+d,-r);g.lineTo(w+d,h-r);g.lineTo(w,h);g.fill();
 g.drawImage(front,srcX,0,srcW,front.height,0,0,w,h);
 const band=g.createLinearGradient(0,0,w,0);band.addColorStop(0,'#150f2425');band.addColorStop(sun,light.sky+'27');band.addColorStop(1,'#21132135');g.fillStyle=band;g.fillRect(0,0,w,h);
 g.fillStyle=light.sky+'c9';g.fillRect(0,0,w,.38);g.fillStyle='#1914228a';g.fillRect(0,h-.55,w,.55);
 if(!p.large){
   // Back bevel seen through the blue body, bright waterline caustic and
   // a split reflection carried from the crown onto the front face.
   g.strokeStyle='#dcf9ffc4';g.lineWidth=.34;g.strokeRect(.75,.72,w-1.5,h-1.5);
   const refract=g.createLinearGradient(0,0,w,0);refract.addColorStop(0,'#22baff00');refract.addColorStop(.4,'#65d7fff0');refract.addColorStop(.77,'#bcf3ffde');refract.addColorStop(1,'#78c8eb33');
   g.fillStyle=refract;g.fillRect(1,h-1.35,w-2,.62);
   const x=w*(.2+.33*sun+.019*(p.wood??0));g.fillStyle='#effeffca';g.beginPath();g.moveTo(x+d,-r);g.lineTo(x+d+w*.064,-r);g.lineTo(x+w*.064,0);g.lineTo(x-w*.12,h-.8);g.lineTo(x-w*.135,h-.8);g.lineTo(x,0);g.fill();
 }
 if(p.gold)goldTint(tile);
 const mat={tile,w:tile.width/k,h:tile.height/k,r};
 // Insertion order stands in for recency: an entry used again is re-inserted,
 // so the oldest key is always the first one in the map.
 if(prisms.size>=48)prisms.delete(prisms.keys().next().value);
 prisms.set(key,mat);return mat;
}
// V4-tweak2: a locked brick (gold:true in the map) is the same glass, tinted
// gold so it reads as special: it can only be hit from one place, reached by
// one route. Recolour keeps the glass's own shading (hue/saturation from the
// gold, luminance from the glass), clipped back to the pane's alpha, then a
// light warm wash. Baked once into the prism tile, so it costs nothing per frame.
// tweak2 round 14 (user): "the golden brick is not very clean, make it 80%
// opaque". Only the gold pane; the blue glass keeps its .98.
const goldPaneAlpha=.8;
function goldTint(tile){
 const g=tile.getContext('2d'),mask=surface(tile.width,tile.height);mask.getContext('2d').drawImage(tile,0,0);
 g.save();g.setTransform(1,0,0,1,0,0);
 g.globalCompositeOperation='color';g.fillStyle='#ffb21c';g.fillRect(0,0,tile.width,tile.height);
 g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);
 g.globalCompositeOperation='source-atop';g.fillStyle='#ffd86a38';g.fillRect(0,0,tile.width,tile.height);
 g.restore();
}
// Build the stage's brick faces one at a time during the countdown instead of
// letting the first drawn frame pay 18-63 ms for all of them at once.
let brickWarmStage=-1,brickWarmAt=0,brickWarmShadows=false,brickWarmComposited=false;
// The first drawBricks and the first structure-shadow bake also pay a one-off
// canvas/compositor setup (~7 ms each). Run those two real builders here, in the
// countdown, rather than inventing a separate warm-up path that could drift from
// what play actually does.
function warmBrickPaint(){
 if(!brickWarmShadows){drawStructureShadows(briefScratch);brickWarmShadows=true;}
 if(!brickWarmComposited){for(let $i30=0,$a30=bricks,p;$i30<$a30.length&&((p=$a30[$i30]),true);$i30++){const w=brickWidth(p);
   if(!p.face){p.face=prism(p,w);p.faceStage=stage;p.faceWidth=w;}}
   // tweak4: bake the static layer here too, so play starts with it ready.
   if(brickLayerActive())ensureBrickLayer();brickWarmComposited=true;}
}
function warmBrickFaces(){
 if(stage!==brickWarmStage){brickWarmStage=stage;brickWarmAt=0;brickWarmShadows=brickWarmComposited=false;}
 while(brickWarmAt<bricks.length){const p=bricks[brickWarmAt++];
   const w=brickWidth(p);
   if(!p.face||p.faceStage!==stage||p.faceWidth!==w){p.face=prism(p,w);p.faceStage=stage;p.faceWidth=w;}
   return;
 }
 // faces are done; pay the two remaining one-off costs
 warmBrickPaint();
}
function paintPrism(p,x,y,w,a,b){const m=prism(p,w,a,b);ctx.drawImage(m.tile,x,y-m.r,m.w,m.h);}
// A lower deck of a laddered stack is trimmed at its rail side. Shots use this
// same solid span; player landings and ball physics retain the original width.
// prism() stretches the sampled span across the width it is given, so a trim
// has to hand it both a narrower width AND the matching source fraction --
// passing fractions alone just squashes the beam. This mirrors what the hatch
// animation already does with paintPrism().
const shaftHalf=18;
// Falling items rest on the first surface under them, else the quay.
// bottom is the item's lowest point; a surface whose top is up to 6px above
// it (inside the timber) still catches it, so nothing sinks in.
// tweak2 round 12 (user): "items are still passing through bricks ... at
// junctions between breakable bricks and solid ones". Intact glass now holds
// items exactly like wood (balls already bounce off it); shooting the glass
// removes the support and the item falls on. Two surfaces side by side at the
// same height are one floor: the seam between wood and glass (0 px in
// landscape, 8 px beside a ladder, 2.8-5.8 px in portrait) is bridged. Only a
// wood-glass seam, and only one narrower than 90% of a pane: the hole a shot
// pane leaves is a full pane wide (7.9 px in portrait, 21 px in landscape), so
// the item above it always falls. An open deck end, wood next to air or a
// ladder shaft, still needs the item's centre over the timber, as before.
const itemSeamLevel=3;
function itemSurfaceSpan(q){const w=brickWidth(q);
 if(!q.large)return {glass:true,l:q.u*W-w/2,r:q.u*W+w/2,t:q.y-brickHalf};
 const cut=deckTrim(q),l=q.u*W-w/2+(cut?.dx||0);return {glass:false,l,r:l+(cut?.width??w),t:q.y-brickHalf};}
function deckFloorUnder(x,bottom){
 let top=ground;const near=[],itemSeamBridge=.9*glassUnit*mapScale();
 for(let $i31=0,$a31=bricks,q;$i31<$a31.length&&((q=$a31[$i31]),true);$i31++){const t=q.y-brickHalf;if(t<bottom-6||t>=ground)continue;near.push(itemSurfaceSpan(q));}
 for(let $i32=0,$a32=near,a;$i32<$a32.length&&((a=$a32[$i32]),true);$i32++){if(a.t>=top)continue;
   if(x>=a.l&&x<=a.r){top=a.t;continue;}
   // x is in a narrow seam between a and a neighbour at the same height
   for(let $i33=0,$a33=near,o;$i33<$a33.length&&((o=$a33[$i33]),true);$i33++)if(o.glass!==a.glass&&Math.abs(o.t-a.t)<=itemSeamLevel&&
     (a.r<=o.l&&o.l-a.r<=itemSeamBridge&&x>=a.r&&x<=o.l||o.r<=a.l&&a.l-o.r<=itemSeamBridge&&x>=o.r&&x<=a.l)){top=a.t;break;}}
 return top;
}
function deckTrim(p){
 if(!p.hasLadders||p.ladderFlare)return null;
 if(!p.railSides?.length)return null;
 // The shaft is capped once, at the top deck. A lower deck keeps its core beam
 // and loses the mount flare at the rail end, so the timber butts against the
 // shaft edge instead of running behind it.
 // The ladder art is a 36px-wide tile centred on the rail, so 18px of shaft
 // sits either side of it. Cutting exactly that puts the beam's end flush
 // against the shaft's outer edge: touching, never overlapping.
 const full=brickWidth(p),cut=shaftHalf,left=p.railSides.includes(-1),right=p.railSides.includes(1);
 const width=full-(left?cut:0)-(right?cut:0);
 return {width,start:left?cut/full:0,end:right?1-cut/full:1,dx:left?cut:0};
}
// tweak4 (user): the static structure (deck faces, ladders, breakable bricks
// and, outside Low graphics, the structure shadow) is painted once into one
// layer with the main canvas's own pixel grid and transform, then blitted
// 1:1 each frame: one drawImage instead of one per brick, ladder and shade.
// It is rebuilt only when the surviving brick set, stage, size, resolution or
// graphics mode changes; while the hatch lid animates, it all draws live.
let brickLayer=null;
function brickLayerActive(){return !!bricks.length&&!player?.climb?.transfer;}
function drawBricks(){
 if(!brickLayerActive()){drawBrickSet(ctx);return;}
 ensureBrickLayer();
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(brickLayer.tile,0,brickLayer.r0);ctx.restore();
}
function ensureBrickLayer(){
 const cw=canvas.width,ch=canvas.height;
 if(!brickLayer||brickLayer.map!==bricks||brickLayer.n!==bricks.length||brickLayer.decks!==stairDecks||brickLayer.stage!==stage||
    brickLayer.W!==W||brickLayer.H!==H||brickLayer.ground!==ground||brickLayer.cw!==cw||brickLayer.ch!==ch||brickLayer.low!==lowGraphics){
   const sx=cw/W,sy=ch/H;let top=ground;for(let $i34=0,$a34=bricks,p;$i34<$a34.length&&((p=$a34[$i34]),true);$i34++)top=Math.min(top,p.y-brickHalf);
   const r0=Math.max(0,Math.floor((top-20)*sy)),rows=Math.max(1,ch-r0);
   const tile=brickLayer&&brickLayer.tile.width===cw&&brickLayer.tile.height===rows?brickLayer.tile:surface(cw,rows),g=tile.getContext('2d');
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cw,rows);g.setTransform(sx,0,0,sy,0,-r0);
   if(!lowGraphics)drawStructureShadows(g);
   drawBrickSet(g);g.setTransform(1,0,0,1,0,0);
   brickLayer={map:bricks,n:bricks.length,decks:stairDecks,stage,W,H,ground,cw,ch,low:lowGraphics,tile,r0};
 }
 return brickLayer;
}
function drawBrickSet(g){for(const large of [true,false]){if(!large)drawStairs(g);for(let $i35=0,$a35=bricks,p;$i35<$a35.length&&((p=$a35[$i35]),true);$i35++){if(p.large!==large)continue;
 const w=brickWidth(p),x=p.u*W-w/2,y=p.y-brickHalf,climb=player?.climb,transfer=climb?.deck===p&&climb.transfer;
 if(!transfer){const trim=deckTrim(p);
   if(trim){const m=prism(p,trim.width,trim.start,trim.end);g.save();if(!large)g.globalAlpha*=p.gold?goldPaneAlpha:.98;
     // Keep the surviving end where it was: the cut is taken off the ladder end,
     // so the rest of the beam does not shift.
     g.drawImage(m.tile,x+trim.dx,y-m.r,m.w,m.h);g.restore();continue;}
   if(!p.face||p.faceStage!==stage||p.faceWidth!==w){p.face=prism(p,w);p.faceStage=stage;p.faceWidth=w;}
   const m=p.face;g.save();if(!large)g.globalAlpha*=p.gold?goldPaneAlpha:.98;g.drawImage(m.tile,x,y-m.r,m.w,m.h);g.restore();continue;}
 // The latch lid is the full 36-unit shaft width and swings on an
 // asymmetric profile: thrown wide open in the first third, held open
 // while the character climbs through, then slammed shut at the end. The
 // old 16-unit flap on a brief symmetric sine blip read as nothing
 // happening. A shade in the opening and a lit free edge on the swinging
 // board keep it visible even with the character sprite in front.
 const right=climb.side>0,span=2*shaftHalf,f=span/Math.max(w,span+1);
 paintPrism(p,x+(right?0:span),y,Math.max(w-span,1),right?0:f,right?1-f:1);
 const tt=transfer.t,
       open=tt<.3?(s=>s*s*(3-2*s))(tt/.3):tt<.72?1:(s=>1-s*s)((tt-.72)/.28);
 if(open>0){ctx.save();ctx.globalAlpha*=.4*open;ctx.fillStyle='#120d1a';
   ctx.fillRect(x+(right?w-span:0),y+1.1,span,3.6);ctx.restore();}
 ctx.save();ctx.translate(x+(right?w:0),y);ctx.rotate(climb.side*1.95*open);
 paintPrism(p,right?-span:0,0,span,right?1-f:0,right?1:f);
 if(open>0){ctx.globalAlpha*=.6*open;ctx.strokeStyle='#ffe9b8';ctx.lineWidth=.9;
   ctx.beginPath();ctx.moveTo(right?-span:span,.4);ctx.lineTo(right?-span:span,5.6);ctx.stroke();}
 ctx.restore();
}}}
function advanceRubble(dt){for(let $i36=0,$a36=rubble,f;$i36<$a36.length&&((f=$a36[$i36]),true);$i36++)f.t+=dt;if(rubble.length)retain(rubble,f=>f.t<f.life);}
function drawRubble(){for(let $i37=0,$a37=rubble,f;$i37<$a37.length&&((f=$a37[$i37]),true);$i37++){const t=f.t,face=Math.cos(t*f.roll),light=Math.abs(face);
 ctx.save();ctx.translate(f.x+f.dx*t,f.y+f.dy*t+155*t*t);ctx.rotate(f.spin*t);ctx.scale(Math.max(.12,light),1);
 ctx.globalAlpha=Math.min(1,(f.life-t)*6);ctx.fillStyle=f.gold?(face<0?'#b87a10':'#ffd45c'):(face<0?'#2b83bb':'#88d7f1');ctx.fill(f.shape);
 ctx.strokeStyle=f.gold?'#fff4cf':light<.7?'#fffcdf':'#d9faff';ctx.lineWidth=.48;ctx.stroke(f.shape);
 if(light<.26){ctx.beginPath();ctx.moveTo(-2,0);ctx.lineTo(2,0);ctx.moveTo(0,-2.2);ctx.lineTo(0,2.2);ctx.stroke();}ctx.restore();}}
// Resolve the first obstruction measured from the shot's fixed launch point.
// A vertical feet-line shot from a deck starts tangent to its support surface;
// ignore that one launch deck, but keep every obstruction farther up the ray.
// Round 17 (FPS): the same checks in the same order (balls, gulls, snacks,
// bricks) with plain loops and one shared checker, instead of four forEach
// closures and a nested closure per call on every physics step.
let contactBest=null,contactPath=null;
function contactCheck(kind,i,distance,reinforced=false){
 if(distance===null)return;
 const best=contactBest;
 if(best && (distance>best.distance+1e-9 ||
    Math.abs(distance-best.distance)<=1e-9&&!reinforced))return;
 const path=contactPath;
 contactBest={kind,i,distance,stop:path.y+path.dy*distance,stopX:path.x+path.dx*distance};
}
function arrowContact(s){
 const path=energyPath(s);contactPath=path;contactBest=null;const check=contactCheck;
 // A brick's box spans top..top+5.95; skip it when that band is entirely
 // above or below the ray (extended by the largest `extra`, 8). Such a box
 // can never be entered, so beamBoxDistance would return null anyway.
 const reachY=path.y+path.dy*(path.length+8),rayMinY=Math.min(path.y,reachY)-1e-6,rayMaxY=Math.max(path.y,reachY)+1e-6;
 for(let i=0;i<balls.length;i++){const b=balls[i];check('ball',i,world===0?hexBeamDistance(path,b):beamEllipseDistance(path,b.x,b.y,b.r+2,b.r+2));}
 for(let i=0;i<gulls.length;i++){const g=gulls[i];check('gull',i,beamEllipseDistance(path,g.x,g.y,12,4.5));}
 for(let i=0;i<snacks.length;i++){const p=snacks[i];
   if(p.y<ground-snackRadius)check('snack',i,beamBoxDistance(path,p.x-snackRadius-1,p.y-snackRadius,
                                                            p.x+snackRadius+1,p.y+snackRadius));
 }
 for(let i=0;i<bricks.length;i++){const p=bricks[i];
   if(s.dir===0&&Number.isFinite(s.originY)&&p===player.deck&&
      Math.abs(s.originY-player.feet)<1e-6)continue;
   // tweak2: a vertical beam rises from the feet line, so nothing whose top is
   // at or below that line (the glass Marcos stands on, its neighbours at a
   // seam) can be in its way. Glass above him still breaks as before.
   if(s.dir===0&&Number.isFinite(s.originY)&&p.y-brickHalf>=s.originY-.5)continue;
   if(p.y-brickHalf>rayMaxY||p.y-brickHalf+5.95<rayMinY)continue;
   const width=brickWidth(p),trim=p.large?deckTrim(p):null,edge=p.u*W-width/2;
   const left=edge+(trim?.dx||0),right=left+(trim?.width??width),margin=p.large?4.2:1,top=p.y-brickHalf;
   // Only an intermediate deck has a trimmed opening. The untrimmed top
   // latch and every other solid or breakable target retain their collision,
   // except (round 11) for a beam fired from this shaft's ladder: its hatch
   // opening is left out and only the deck on either side of it stops it.
   const hatch=s.hatch&&s.hatch.deck===p?s.hatch:null;
   if(hatch){
     if(hatch.x0>left-margin)check('brick',i,beamBoxDistance(path,left-margin,top,hatch.x0,top+5.95,8),true);
     if(hatch.x1<right+margin)check('brick',i,beamBoxDistance(path,hatch.x1,top,right+margin,top+5.95,8),true);
     continue;}
   check('brick',i,beamBoxDistance(path,left-margin,top,right+margin,top+5.95,p.large?8:0),p.large);
 }
 const best=contactBest;contactBest=contactPath=null;
 return best;
}
