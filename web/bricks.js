'use strict';
let bricks=[],rubble=[],stairDecks=[];
// Six pieces per motif. The first is reinforced; its five companions break.
const motifs={
 peak:[[0,-1],[-.5,0],[.5,0],[-1,1],[0,1],[1,1]],
 cup:[[0,1],[-.5,0],[.5,0],[-1,-1],[0,-1],[1,-1]],
 kite:[[0,-1],[-1,0],[0,0],[1,0],[-.45,1],[.45,1]],
 bow:[[0,0],[-1,-1],[-1,1],[1,-1],[1,1],[0,1]]
};
const brickMaps=[['peak'],['cup'],['peak kite'],['cup peak cup'],['peak cup','bow kite'],['peak bow cup','kite peak'],['cup kite cup','peak bow'],['peak cup peak','kite bow kite'],['bow peak cup bow','kite cup kite'],['peak cup cup peak','kite bow bow kite']];
function brickWidth(b){return Math.min(b.large?100:25,W*(b.large?.15:.055)/Math.max(1,(b.columns||1)*.57));}
function buildBricks(){
 bricks=[];rubble=[];const rows=brickMaps[stage];
 rows.forEach((row,r)=>{const names=row.split(' '),columns=names.length;
   names.forEach((name,c)=>{motifs[name].forEach(([x,y],i)=>bricks.push({u:(c+.5+x*.29)/columns,y:(rows.length===1?136:84+r*119)+y*30,large:i===0,columns}));});
 });
 planStairs();
}
// Only add stairs where a reinforced piece intersects an upward firing lane.
// Their positions are derived from the fixed map, not from loot or randomness.
function planStairs(){
 stairDecks=bricks.filter(p=>p.large&&bricks.some(q=>!q.large&&q.y<p.y&&Math.abs(q.u-p.u)*W<=(brickWidth(p)+brickWidth(q))/2+2));
 $('climb').hidden=!stairDecks.length;
}
function edgeOf(p,side){return clamp(p.u*W+side*brickWidth(p)/2,15,W-15);}
function useStairs(){
 if(mode!=='playing'||player.climb)return;
 let best=null,distance=15;
 for(const deck of stairDecks){if(deck.y-3>=player.feet-1)continue;
   for(const side of [-1,1]){const d=Math.abs(edgeOf(deck,side)-player.x);
     if(d<distance||d===distance&&best&&deck.y>best.deck.y){best={deck,side};distance=d;}}
 }
 if(best){player.climb=best;player.dy=0;}else if(player.deck){player.deck=null;player.dy=45;}
}
function moveOnStairs(dt){
 if(player.climb){const {deck,side}=player.climb;player.x=edgeOf(deck,side);player.feet=Math.max(deck.y-3,player.feet-140*dt);player.phase=(player.phase+12*dt)%8;player.moving=true;
   if(player.feet===deck.y-3){player.deck=deck;player.climb=null;}return;}
 if(player.deck&&Math.abs(player.x-player.deck.u*W)<=brickWidth(player.deck)/2+2)return;
 player.deck=null;if(player.feet<ground){player.dy+=650*dt;player.feet=Math.min(ground,player.feet+player.dy*dt);}else player.dy=0;
}
const stairRail=surface(48,1600),rail=stairRail.getContext('2d');
for(const x of [5,39]){rail.fillStyle='#293848';rail.fillRect(x,0,4,1600);rail.fillStyle='#c6b99d';rail.fillRect(x,0,1.8,1600);}
// Alternating tread faces wrap around the center post like a quay spiral stair.
rail.fillStyle='#46535c';rail.fillRect(22,0,5,1600);
for(let y=0;y<1600;y+=22){const left=(y/22)%2===0,x=left?2:19;
 rail.fillStyle='#514744';rail.fillRect(x,y+4,27,6);rail.fillStyle='#ddbd91';rail.fillRect(x,y+2,27,3);
 rail.strokeStyle='#879296';rail.lineWidth=2;rail.beginPath();rail.moveTo(left?4:44,y+2);rail.lineTo(left?44:4,y+24);rail.stroke();}
function drawStairs(){for(const p of stairDecks){const h=ground-p.y;for(const s of [-1,1]){const x=edgeOf(p,s);ctx.drawImage(stairRail,0,0,48,h*4,x-5,p.y,10,h);}}}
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
   const dy=b.y-p.y;if(Math.abs(dy)>=3+b.r)continue;
   const x=p.u*W,w=brickWidth(p)/2,dx=b.x-x;
   const ox=w+b.r-Math.abs(dx),oy=3+b.r-Math.abs(dy);if(ox<=0||oy<=0)continue;
   if(ox<oy){const sign=Math.sign(dx)||1;b.x=x+sign*(w+b.r);if(b.dx*sign<0)b.dx*=-1;}
   else{const sign=Math.sign(dy)||-1;b.y=p.y+sign*(3+b.r);if(b.dy*sign<0)b.dy=sign*Math.max(80,Math.abs(b.dy));}
 }
}
function hitBrick(i){const p=bricks[i];if(p.large)return;
 bricks.splice(i,1);points(50);if(!lowGraphics){labels.push({x:p.u*W,y:p.y,t:.65,text:'+50'});
   // Shatter the actual brick face into two courses of tumbling masonry.
   const w=brickWidth(p);for(let n=0;n<8;n++){const col=n%4,row=n>>2;
     rubble.push({x:p.u*W+(col-1.5)*w/4,y:p.y+(row-.5)*3,t:0,col,row,w:w/4,dx:(col-1.5)*(17+Math.random()*12),dy:-30-Math.random()*50,spin:(col-1.4)*6});}
   burst(p.u*W,p.y,'#dfb692',5);
 }sfx('pop');
 if(Math.random()<.28)dropBoost(['shield','arrows','speed'][Math.floor(Math.random()*3)],p.u*W,p.y);
}
const masonry=[false,true].map(large=>{
 const c=surface(large?300:75,24),g=c.getContext('2d'),w=c.width;
 g.fillStyle='#412f36';g.fillRect(0,2,w,22);
 const grad=g.createLinearGradient(0,0,0,24);grad.addColorStop(0,large?'#99897c':'#ffe0a4');grad.addColorStop(.25,large?'#746768':'#d1925a');grad.addColorStop(.75,large?'#594e59':'#ae6043');grad.addColorStop(1,'#54414b');
 g.fillStyle=grad;g.fillRect(1,1,w-2,19);
 for(let row=0;row<2;row++)for(let x=row?-17:0;x<w;x+=34){g.fillStyle='#533c3c';g.fillRect(x,2+row*9,2,9);g.fillStyle='#ffe2b078';g.fillRect(x+2,2+row*9,30,1);}
 if(large)for(const x of [5,w/2,w-11]){g.fillStyle='#394752';g.fillRect(x,1,7,21);g.fillStyle='#d1c9b8';g.fillRect(x+2,4,2,2);g.fillRect(x+2,15,2,2);}
 return c;
});
function drawBricks(){drawStairs();for(const p of bricks){const w=brickWidth(p);ctx.drawImage(masonry[+p.large],p.u*W-w/2,p.y-3,w,7);}}
function advanceRubble(dt){for(const f of rubble)f.t+=dt;if(rubble.length)retain(rubble,f=>f.t<.55);}
function drawRubble(){for(const f of rubble){const t=f.t;ctx.save();ctx.translate(f.x+f.dx*t,f.y+f.dy*t+145*t*t);ctx.rotate(f.spin*t);ctx.globalAlpha=Math.min(1,(.55-t)*5);
 ctx.drawImage(masonry[0],f.col*18,f.row*11,18,11,-f.w/2,-1.8,f.w,3.6);ctx.restore();}}
// A tether extends up from the floor. Resolve its lowest obstruction first so
// it cannot destroy a bird or bubble through an indestructible platform.
function arrowContact(s){let best=null,bottom=-Infinity;
 const base=s.base??ground;
 function check(kind,i,top,y){if(top<=base&&y>=s.tip&&Math.min(y,base)>bottom){best={kind,i};bottom=Math.min(y,base);}}
 balls.forEach((b,i)=>{const r=b.r+2,dx=s.x-b.x;if(Math.abs(dx)<r){const h=Math.sqrt(r*r-dx*dx);check('ball',i,b.y-h,b.y+h);}});
 gulls.forEach((g,i)=>{const dx=(s.x-g.x)/12;if(Math.abs(dx)<1){const h=4.5*Math.sqrt(1-dx*dx);check('gull',i,g.y-h,g.y+h);}});
 bricks.forEach((p,i)=>{if(Math.abs(s.x-p.u*W)<=brickWidth(p)/2+1)check('brick',i,p.y-3,p.y+3);});return best;
}
