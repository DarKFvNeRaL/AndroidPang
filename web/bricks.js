'use strict';
let bricks=[],rubble=[],stairDecks=[];
// Six pieces per motif. The first is reinforced; its five companions break.
const motifs={
 peak:[[0,-1],[-.55,0],[.55,0],[-1.1,1],[0,1],[1.1,1]],
 cup:[[0,1],[-.55,0],[.55,0],[-1.1,-1],[0,-1],[1.1,-1]],
 square:[[0,1],[-1,0],[1,0],[-1,-1],[0,-1],[1,-1]],
 rectangle:[[0,-.7],[-1.5,-.7],[1.5,-.7],[-1.5,.7],[0,.7],[1.5,.7]],
 diamond:[[0,0],[-1,0],[1,0],[0,-1.4],[-.45,1],[.45,1]]
};
const brickMaps=[['peak'],['cup'],['square'],['rectangle','diamond'],['cup','peak'],['diamond','square'],['peak','rectangle','cup'],['square','diamond','square'],['rectangle','peak','cup'],['cup','square','diamond','rectangle']];
const brickHalf=2.55;
const ladderHalf=8,transferRise=29,transferTime=.46;
function coreWidth(b){return .85*Math.min(b.large?100:25,W*(b.large?.15:.055)/Math.max(1,(b.columns||1)*.57));}
// Extend only ladder decks, keeping the climb lines at the old beam ends.
function brickWidth(b){return coreWidth(b)+(b.hasLadders?2*ladderHalf:0);}
function buildBricks(){
 bricks=[];rubble=[];const names=brickMaps[stage],cols=Math.min(2,names.length);
 names.forEach((name,i)=>{const row=Math.floor(i/cols),lastSingle=row&&names.length%2===1;
   const center=cols===1||lastSingle?.5:(i%2?.72:.28),y=names.length>2?94+row*109:143;
   motifs[name].forEach(([x,dy],j)=>bricks.push({center,slot:x,u:center+x*Math.min(.14/cols,39/W),y:y+dy*23,large:j===0,columns:cols,wood:Math.floor(Math.random()*woodShades.length)}));
 });
 planStairs();
}
// Only add stairs where a reinforced piece intersects an upward firing lane.
// Their positions are derived from the fixed map, not from loot or randomness.
function planStairs(){
 // Reflow from the map coordinates on resize, not from a previous correction.
 for(const p of bricks){p.mapY??=p.y;p.y=p.mapY;if(p.center!=null)p.u=p.center+p.slot*Math.min(.14/p.columns,39/W);}
 for(const p of bricks)if(p.large){
   p.hasLadders=bricks.some(q=>!q.large&&q.y<=p.y&&Math.abs(q.u-p.u)*W<=(coreWidth(p)+coreWidth(q))/2+2);
 }
 stairDecks=bricks.filter(p=>p.hasLadders);
 // Keep the clay and its loot. Lift any coincident face one course above
 // the solid beam (including its rail caps), clear of other clay courses.
 const occupied=bricks.filter(b=>b.large);
 for(const b of bricks)if(!b.large){while(occupied.some(p=>Math.abs(p.y-b.y)<8&&Math.abs(p.u-b.u)*W<(brickWidth(b)+brickWidth(p))/2+1))b.y-=10;occupied.push(b);}

}
function edgeOf(p,side){return clamp(p.u*W+side*coreWidth(p)/2,15,W-15);}
function useStairs(down=false){
 if(mode!=='playing'||player.climb)return;
 let best=null,distance=15;
 for(const deck of stairDecks){if(down?deck!==player.deck:deck.y-brickHalf>=player.feet-1)continue;
   for(const side of [-1,1]){const d=Math.abs(edgeOf(deck,side)-player.x);
     if(d<distance||d===distance&&best&&deck.y>best.deck.y){best={deck,side};distance=d;}}
 }
 if(best){if(down)best.transfer={down:true,t:0,deckX:player.x,rise:transferRise};
   player.climb=best;player.falling=false;player.deck=null;player.dy=0;}
}
// Both directions share the same hand-over-lip path. The last rung is
// below the surface; the leading boot lands slightly inboard of the shaft.
function moveTransfer(c,dt){
 const a=c.transfer;a.t=Math.min(1,a.t+dt/transferTime);
 const p=a.down?1-a.t:a.t,e=p*p*(3-2*p),railX=edgeOf(c.deck,c.side);
 player.x=railX+(a.deckX-railX)*e;
 player.feet=c.deck.y-brickHalf+a.rise*(1-e);player.face=-c.side;player.moving=true;
 if(a.t>=1){if(a.down){delete c.transfer;}else{player.deck=c.deck;player.climb=null;}}
}
function moveOnStairs(dt){
 const vertical=clamp(Number(held.descend.size>0)-Number(held.climb.size>0)+analog.y,-1,1);
 if(vertical&&!player.climb)useStairs(vertical>0);
 if(player.climb?.transfer){moveTransfer(player.climb,dt);return;}
 if(player.climb){if(!vertical){player.moving=false;if(!held.left.size&&!held.right.size&&!analog.x)return;player.climb=null;player.falling=player.feet<ground;player.dropStart=player.feet;player.dy=0;return;}
   const {deck,side}=player.climb;player.x=edgeOf(deck,side);const speed=98*(overtime?.25:1)*(gullSlow>0?.5:1);
   const rung=deck.y-brickHalf+transferRise;
   if(vertical<0&&player.feet+vertical*speed*dt<=rung){const remaining=dt-Math.max(0,player.feet-rung)/(-vertical*speed);
     player.climb.transfer={down:false,t:0,deckX:player.x-side*Math.min(8,coreWidth(deck)/4),rise:Math.min(rung,player.feet)-(deck.y-brickHalf)};
     moveTransfer(player.climb,Math.max(0,remaining));return;}
   player.feet=clamp(player.feet+vertical*speed*dt,deck.y-brickHalf,ground);player.phase=(player.phase+8-vertical*12*dt)%8;player.moving=true;
   if(player.feet===deck.y-brickHalf){player.deck=deck;player.climb=null;}else if(player.feet===ground)player.climb=null;return;}
 if(player.deck&&Math.abs(player.x-player.deck.u*W)<=brickWidth(player.deck)/2+2)return;
 player.deck=null;if(player.feet>=ground){player.falling=false;player.dy=0;return;}
 if(!player.falling){player.dropStart=player.feet;player.dy=0;player.falling=true;}
 const from=player.feet,drop=Math.max(0,from-(player.dropStart??from));
 player.dy+=Math.min(1250,470+4*drop)*dt;
 let to=from+player.dy*dt,land=null;
 for(const p of bricks){const top=p.y-brickHalf;
   if(p.large&&from<=top&&top<=to&&Math.abs(player.x-p.u*W)<=brickWidth(p)/2+2){to=top;land=p;}}
 player.feet=Math.min(ground,to);
 if(land||player.feet===ground){player.landing=Math.min(1,player.dy/520);player.deck=land;player.falling=false;player.dy=0;}

}
// Baked yellow-enamel rescue ladder. The parallel rails straddle the same
// vertical climb line as before; no new collision geometry or per-frame paint.
const stairRail=surface(96,1600);
{
 const g=stairRail.getContext('2d'),h=stairRail.height;
 function finish(x,y,w,v,across,stops){const grad=g.createLinearGradient(x,y,x+(across?w:0),y+(across?0:v));
   for(const [t,c] of stops)grad.addColorStop(t,c);g.fillStyle=grad;g.fillRect(x,y,w,v);}
 const enamel=[[0,'#493717'],[.12,'#b07712'],[.26,'#ffd135'],[.42,'#fff6ab'],[.52,'#f5c327'],[.76,'#eaa714'],[.88,'#ab761a'],[.95,'#c2c8a6'],[1,'#433d35']];
 for(let y=16;y<h;y+=38){
   g.fillStyle='#473e29';g.fillRect(10,y+2,76,9);
   finish(11,y,74,9,false,[[0,'#dddfcb'],[.16,'#fff0a1'],[.35,'#edbd3b'],[.65,'#ad7e22'],[.84,'#827957'],[1,'#353b38']]);
   // Dark serrations with a sunlit edge grip each rung.
   for(let x=23;x<76;x+=5){g.fillStyle='#594b2c';g.fillRect(x,y+2,2,4);g.fillStyle='#ffe5a0';g.fillRect(x+2,y+1,1,3);}
 }
 let seed=97;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(const x of [4,77]){
   finish(x,0,15,h,true,enamel);
   for(let i=0;i<450;i++){g.fillStyle=i%3?'#664b282e':'#fffcce75';g.fillRect(x+2+rand()*11,rand()*h,1+rand()*3,1+rand()*3);}
   for(let y=55;y<h;y+=152){finish(x-1,y,17,11,false,[[0,'#fff0ab'],[.2,'#b1aa82'],[.55,'#5c605c'],[1,'#333b36']]);
     g.fillStyle='#daf0e8';g.fillRect(x+5,y+2,4,3);g.fillStyle='#484b41';g.fillRect(x+5,y+5,5,2);}
 }
}
// Bake the rear edges, round rung highlights, and stage skylight into one
// sprite. The transparent space between the rails stays transparent.
let railStage=-1,litRail;
function ladderMaterial(){if(railStage===stage)return litRail;railStage=stage;
 litRail=surface(96,1600);const g=litRail.getContext('2d');
 for(let z=5;z>0;z--)g.drawImage(stairRail,z,z*1.45,90,1600);
 g.globalCompositeOperation='source-atop';g.fillStyle='#332220bd';g.fillRect(0,0,96,1600);
 g.globalCompositeOperation='source-over';g.drawImage(stairRail,0,0,90,1600);
 g.globalCompositeOperation='source-atop';const lamp=g.createLinearGradient(0,0,96,0),u=stages[stage].light[0];
 lamp.addColorStop(0,'#281b3599');lamp.addColorStop(u,stages[stage].sky+'82');lamp.addColorStop(1,'#47312255');g.fillStyle=lamp;g.fillRect(0,0,96,1600);
 for(let y=16;y<1600;y+=38){g.fillStyle='#32243899';g.fillRect(17,y,4,9);g.fillRect(68,y,5,9);g.fillStyle='#fff1ab';g.fillRect(26,y+1,36,1.7);}
 return litRail;
}
function drawStairs(){for(const p of stairDecks){const h=ground-p.y;for(const s of [-1,1])ctx.drawImage(ladderMaterial(),0,0,96,h*4,edgeOf(p,s)-8,p.y,16,h);}}
// Static geometry projects onto a narrow strip of quay. Rebuild only when
// the stage, viewport, or surviving brick set changes, never per actor.
let structureShade=null;
function drawStructureShadows(){if(!bricks.length)return;
 if(!structureShade||structureShade.map!==bricks||structureShade.n!==bricks.length||structureShade.decks!==stairDecks||structureShade.w!==W||structureShade.stage!==stage){
   const k=Math.min(3,4096/W),tile=surface(Math.ceil(W*k),Math.ceil(36*k)),g=tile.getContext('2d');g.scale(k,k);
   for(const p of bricks){const h=ground-p.y,x=p.u*W,w=brickWidth(p),dx=h*groundSlope(x),dy=2+h*.081;
     if(p.hasLadders)for(const side of [-1,1]){const rail=edgeOf(p,side);g.save();g.transform(1,0,groundSlope(rail),.081,rail,2);
       g.fillStyle='#1c162b6b';g.fillRect(-7,0,2.8,h);g.fillRect(4.2,0,2.8,h);
       for(let z=h-4;z>0;z-=9.5)g.fillRect(-5,z-1.7,10,1.7);g.restore();}
     g.fillStyle='#211a303f';g.fillRect(x+dx-w*.53,dy-1.4,w*1.06,3.8);g.fillStyle='#20192840';g.fillRect(x+dx-w*.5,dy-.65,w,2);
   }structureShade={map:bricks,n:bricks.length,decks:stairDecks,w:W,stage,tile};
 }ctx.drawImage(structureShade.tile,0,ground-1,W,36);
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
function bounceOnBricks(b){
 for(const p of bricks){
   const dy=b.y-p.y;if(Math.abs(dy)>=brickHalf+b.r)continue;
   const x=p.u*W,w=brickWidth(p)/2,dx=b.x-x;
   const ox=w+b.r-Math.abs(dx),oy=brickHalf+b.r-Math.abs(dy);if(ox<=0||oy<=0)continue;
   if(ox<oy){const sign=Math.sign(dx)||1;b.x=x+sign*(w+b.r);if(b.dx*sign<0)b.dx*=-1;}
   else{const sign=Math.sign(dy)||-1;b.y=p.y+sign*(brickHalf+b.r);if(b.dy*sign<0)b.dy=sign*Math.max(80,Math.abs(b.dy));}
 }
}
function hitBrick(i){const p=bricks[i];if(p.large)return;
 bricks.splice(i,1);points(50);{labels.push({x:p.u*W,y:p.y,t:.65,text:'+50'});
   // Shatter the actual brick face into two courses of tumbling masonry.
   const w=brickWidth(p);for(let n=0;n<8;n++){const col=n%4,row=n>>2;
     rubble.push({x:p.u*W+(col-1.5)*w/4,y:p.y+(row-.5)*3,t:0,col,row,wood:p.wood,w:w/4,dx:(col-1.5)*(17+Math.random()*12),dy:-30-Math.random()*50,spin:(col-1.4)*6});}
   burst(p.u*W,p.y,'#dfb692',5);
 }sfx('wood');
 dropSourceLoot('brick',p.u*W,p.y);
}
// Maple, pine, oak, cedar, cherry and walnut. Material is chosen at spawn,
// never per draw; long decks keep their steel bands across all species.
const woodShades=[['#f4ca8d','#c38e52','#815133'],['#edb474','#c07d3d','#7c4829'],['#d9a464','#9f6b3c','#694328'],['#ce8958','#a45b36','#683b28'],['#c47c56','#924a36','#5c3027'],['#aa7c58','#75513a','#483024']];
const masonry=woodShades.map(([light,mid,dark],k)=>[false,true].map(large=>{
 if(!large){
   // Two staggered courses of fired clay. Bake chips and pores once; debris
   // samples this same tile so broken faces retain their orange grain.
   const tile=surface(75,24),g=tile.getContext('2d');g.fillStyle='#85492e';g.fillRect(0,1,75,23);
   let seed=913+k;const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   for(let row=0;row<2;row++)for(let x=1-row*13;x<75;x+=26){
     const y=1+11*row,grad=g.createLinearGradient(0,y,0,y+10);
     grad.addColorStop(0,'#ffb26c');grad.addColorStop(.26,`hsl(${18+k},80%,${52+noise()*7}%)`);grad.addColorStop(1,'#b74d24');
     g.fillStyle=grad;g.fillRect(x,y,24,10);
     for(let i=0;i<24;i++){g.fillStyle=i%3?'#8a381b69':'#ffcd909c';g.fillRect(x+noise()*22,y+1+noise()*7,1+noise()*2,1.2);}
   }
   g.strokeStyle='#74341e';g.lineWidth=1.6;g.beginPath();g.moveTo(9+k,2);g.lineTo(14+k,6);g.lineTo(12+k,8);g.lineTo(17+k,12);g.stroke();return tile;
 }
 light=['#514033','#49392c','#463427','#50392a','#443228','#403027'][k];mid='#2a201b';dark='#180f0d';
 const c=surface(large?300:75,24),g=c.getContext('2d'),w=c.width;
 g.fillStyle=dark;g.fillRect(0,1,w,23);const grad=g.createLinearGradient(0,1,0,22);
 grad.addColorStop(0,light);grad.addColorStop(.27,mid);grad.addColorStop(.84,mid);grad.addColorStop(1,dark);g.fillStyle=grad;g.fillRect(1,1,w-2,20);
 g.lineWidth=.85;for(let j=0;j<7;j++){g.beginPath();g.strokeStyle=large?(j%2?'#80644346':'#19110f66'):(j%2?'#ffeac788':'#824f2f85');for(let x=1;x<w;x+=2){const y=2+j*2.8+Math.sin(x*.062+k+j)*1.15+Math.sin(x*.17+j)*.45;x===1?g.moveTo(x,y):g.lineTo(x,y);}g.stroke();}
 for(let x=18+k*3;x<w-8;x+=74){g.strokeStyle=dark;g.beginPath();g.ellipse(x,11,6,1.7,-.11,0,Math.PI*2);g.stroke();}
 if(large)for(const x of [5,w/2,w-11]){g.fillStyle='#394752';g.fillRect(x,1,7,21);g.fillStyle='#d1c9b8';g.fillRect(x+2,4,2,2);g.fillRect(x+2,15,2,2);}
 return c;
}));
// Orthographic material shader: the front, top and end grain have distinct
// normals. Bake once per material/width/segment; hatch pieces rotate with
// their own top and end faces instead of opening a hole in the collision box.
let prismStage=-1,prismWidth=0;const prisms=new Map();
function prism(p,w,start=0,end=1){
 if(stage!==prismStage||W!==prismWidth){prisms.clear();prismStage=stage;prismWidth=W;}
 const key=[+p.large,p.wood,w,start,end].join('/');if(prisms.has(key))return prisms.get(key);
 const front=masonry[p.wood??0][+p.large],h=5.95,d=p.large?3.0:2.25,r=p.large?2.7:2.1,k=4;
 const tile=surface(Math.ceil((w+d)*k),Math.ceil((h+r)*k)),g=tile.getContext('2d');g.scale(k,k);g.translate(0,r);
 const srcX=front.width*start,srcW=front.width*(end-start),light=stages[stage],sun=light.light[0];
 // Reproject the front texture across the top: mortar lines and steel bands
 // follow the bevel rather than ending at the silhouette.
 g.save();g.transform(1,0,-d/r,1,0,0);g.drawImage(front,srcX,0,srcW,front.height,0,-r,w,r);
 g.fillStyle=light.sky+(p.large?'65':'70');g.fillRect(0,-r,w,r);g.restore();
 const side=g.createLinearGradient(w,0,w+d,0);side.addColorStop(0,p.large?'#191821':'#713527');side.addColorStop(1,p.large?'#4c3b33':'#be6744');
 g.fillStyle=side;g.beginPath();g.moveTo(w,0);g.lineTo(w+d,-r);g.lineTo(w+d,h-r);g.lineTo(w,h);g.fill();
 g.drawImage(front,srcX,0,srcW,front.height,0,0,w,h);
 const band=g.createLinearGradient(0,0,w,0);band.addColorStop(0,'#150f2425');band.addColorStop(sun,light.sky+'27');band.addColorStop(1,'#21132135');g.fillStyle=band;g.fillRect(0,0,w,h);
 g.fillStyle=light.sky+'c9';g.fillRect(0,0,w,.38);g.fillStyle='#1914228a';g.fillRect(0,h-.55,w,.55);
 const mat={tile,w:tile.width/k,h:tile.height/k,r};prisms.set(key,mat);return mat;
}
function paintPrism(p,x,y,w,a,b){const m=prism(p,w,a,b);ctx.drawImage(m.tile,x,y-m.r,m.w,m.h);}
function drawBricks(){drawStairs();for(const p of bricks){
 const w=brickWidth(p),x=p.u*W-w/2,y=p.y-brickHalf,climb=player?.climb,transfer=climb?.deck===p&&climb.transfer;
 if(!transfer){if(!p.face||p.faceStage!==stage||p.faceWidth!==w){p.face=prism(p,w);p.faceStage=stage;p.faceWidth=w;}
   const m=p.face;ctx.drawImage(m.tile,x,y-m.r,m.w,m.h);continue;}
 const right=climb.side>0,span=2*ladderHalf,f=span/w;
 paintPrism(p,x+(right?0:span),y,w-span,right?0:f,right?1-f:1);
 ctx.save();ctx.translate(x+(right?w:0),y);ctx.rotate(climb.side*1.22*Math.sin(Math.PI*transfer.t));
 paintPrism(p,right?-span:0,0,span,right?1-f:0,right?1:f);ctx.restore();
}}
function advanceRubble(dt){for(const f of rubble)f.t+=dt;if(rubble.length)retain(rubble,f=>f.t<.55);}
function drawRubble(){for(const f of rubble){const t=f.t;ctx.save();ctx.translate(f.x+f.dx*t,f.y+f.dy*t+145*t*t);ctx.rotate(f.spin*t);ctx.globalAlpha=Math.min(1,(.55-t)*5);
 ctx.drawImage(masonry[f.wood??0][0],f.col*18,f.row*11,18,11,-f.w/2,-1.8,f.w,3.6);ctx.restore();}}
// A tether extends up from the floor. Resolve its lowest obstruction first so
// it cannot destroy a bird or bubble through an indestructible platform.
function arrowContact(s){let best=null,bottom=-Infinity;
 const base=s.base??ground;
 function check(kind,i,top,y){if(top<=base&&y>=s.tip&&Math.min(y,base)>bottom){best={kind,i};bottom=Math.min(y,base);}}
 balls.forEach((b,i)=>{const r=b.r+2,dx=s.x-b.x;if(Math.abs(dx)<r){const h=Math.sqrt(r*r-dx*dx);check('ball',i,b.y-h,b.y+h);}});
 gulls.forEach((g,i)=>{const dx=(s.x-g.x)/12;if(Math.abs(dx)<1){const h=4.5*Math.sqrt(1-dx*dx);check('gull',i,g.y-h,g.y+h);}});
 snacks.forEach((p,i)=>{if(p.y<ground-snackRadius&&Math.abs(s.x-p.x)<=snackRadius+1)check('snack',i,p.y-snackRadius,p.y+snackRadius);});
 const inLane=p=>Math.abs(s.x-p.u*W)<=brickWidth(p)/2+(p.large?4.2:1);
 bricks.forEach((p,i)=>{
   if(!inLane(p))return;
   // The head projects eight units above its shaft. Stop at the underside
   // rather than letting a substep (or a muzzle close to a beam) pierce it.
   if(p.large&&base>=p.y-brickHalf&&s.tip-8<=p.y-brickHalf+5.95){
     const y=Math.min(base,p.y-brickHalf+5.95);if(y>=bottom){bottom=y;best={kind:'brick',i,stop:y};}return;
   }
   check('brick',i,p.y-brickHalf,p.y-brickHalf+5.95);
 });return best;
}
