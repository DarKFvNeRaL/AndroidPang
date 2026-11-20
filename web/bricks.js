'use strict';
let bricks=[],rubble=[];
// Authored layouts, top row first. # = breakable, = = reinforced. Each cell
// owns one horizontal lane even when the playfield rotates into portrait.
const brickMaps=[
 '......... / ....=.... / .#.....#. / .........',
 '#.....#.. / ......... / ......... / ......#..',
 '......... / #..#....# / .......=# / .......#.',
 '.####.... / #...=...= / ........# / ..#......',
 '...#..=## / ..#.###.# / .....#... / #=.......',
 '..#..=#.# / .....=#.. / ..#....## / .#=#.#.##',
 '.=#....=. / ...#.##.. / .##.##=.. / ###.#....',
 '=.#.#.#.# / ..=..=#.. / ..##....# / ######..#',
 '..##.#... / ..#..##.. / .=.#=#.=# / #######=#',
 '=#=#.##.. / ..##.##.. / =#..#..=# / #=#######',
];
function brickWidth(b){return Math.min(b.large?100:25,W*(b.large?.106:.047));}
function buildBricks(){
 bricks=[];rubble=[];
 brickMaps[stage].split(' / ').forEach((row,r)=>Array.from(row).forEach((tile,c)=>{
   if(tile!=='.')bricks.push({u:(c+.5)/row.length,y:[46,112,181,250][r],large:tile==='='});
 }));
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
   const x=p.u*W,w=brickWidth(p)/2,dx=b.x-x,dy=b.y-p.y;
   const ox=w+b.r-Math.abs(dx),oy=3+b.r-Math.abs(dy);if(ox<=0||oy<=0)continue;
   if(ox<oy){const sign=Math.sign(dx)||1;b.x=x+sign*(w+b.r);if(b.dx*sign<0)b.dx*=-1;}
   else{const sign=Math.sign(dy)||-1;b.y=p.y+sign*(3+b.r);if(b.dy*sign<0)b.dy=sign*Math.max(80,Math.abs(b.dy));}
 }
}
function hitBrick(i){const p=bricks[i];if(p.large)return;
 bricks.splice(i,1);if(!lowGraphics){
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
function drawBricks(){for(const p of bricks){const w=brickWidth(p);ctx.drawImage(masonry[+p.large],p.u*W-w/2,p.y-3,w,7);}}
function advanceRubble(dt){for(const f of rubble)f.t+=dt;rubble=rubble.filter(f=>f.t<.55);}
function drawRubble(){for(const f of rubble){const t=f.t;ctx.save();ctx.translate(f.x+f.dx*t,f.y+f.dy*t+145*t*t);ctx.rotate(f.spin*t);ctx.globalAlpha=Math.min(1,(.55-t)*5);
 ctx.drawImage(masonry[0],f.col*18,f.row*11,18,11,-f.w/2,-1.8,f.w,3.6);ctx.restore();}}
// A tether extends up from the floor. Resolve its lowest obstruction first so
// it cannot destroy a bird or bubble through an indestructible platform.
function arrowContact(s){let best=null,bottom=-Infinity;
 function check(kind,i,y){if(y>=s.tip&&y>bottom){best={kind,i};bottom=y;}}
 balls.forEach((b,i)=>{const r=b.r+2,dx=s.x-b.x;if(Math.abs(dx)<r)check('ball',i,b.y+Math.sqrt(r*r-dx*dx));});
 gulls.forEach((g,i)=>{const dx=(s.x-g.x)/16;if(Math.abs(dx)<1)check('gull',i,g.y+6*Math.sqrt(1-dx*dx));});
 bricks.forEach((p,i)=>{if(Math.abs(s.x-p.u*W)<=brickWidth(p)/2+1)check('brick',i,p.y+3);});return best;
}
