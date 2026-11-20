'use strict';
let bricks=[];
function brickWidth(b){return Math.min(b.large?100:25,W*(b.large?.24:.10));}
function buildBricks(){
 const count=1+Math.floor(stage*.8),cells=[];bricks=[];
 for(let row=0;row<3;row++)for(let col=0;col<4;col++)cells.push({u:(col+.43+.14*Math.random())/4,y:64+row*70+Math.random()*18});
 for(let i=0;i<count;i++){
   const large=i%4===2;
   const open=cells.filter(q=>balls.every(b=>Math.abs(b.x-q.u*W)>brickWidth({large})/2+b.r+3||Math.abs(b.y-q.y)>b.r+5));
   if(!open.length)break;
   const q=open[Math.floor(Math.random()*open.length)];cells.splice(cells.indexOf(q),1);bricks.push({...q,large});
 }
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
 bricks.splice(i,1);burst(p.u*W,p.y,'#cf8661',8);sfx('pop');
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
// A tether extends up from the floor. Resolve its lowest obstruction first so
// it cannot destroy a bird or bubble through an indestructible platform.
function arrowContact(s){let best=null,bottom=-Infinity;
 function check(kind,i,y){if(y>=s.tip&&y>bottom){best={kind,i};bottom=y;}}
 balls.forEach((b,i)=>{const r=b.r+2,dx=s.x-b.x;if(Math.abs(dx)<r)check('ball',i,b.y+Math.sqrt(r*r-dx*dx));});
 gulls.forEach((g,i)=>{const dx=(s.x-g.x)/16;if(Math.abs(dx)<1)check('gull',i,g.y+6*Math.sqrt(1-dx*dx));});
 bricks.forEach((p,i)=>{if(Math.abs(s.x-p.u*W)<=brickWidth(p)/2+1)check('brick',i,p.y+3);});return best;
}
