// V5-tweak1: mini Marcos, a chunky pixel-art stand-in for the How to play
// tutorial. Drawn from tiny colour maps in code (no image files) and outlined
// automatically, then scaled up with nearest-neighbour so it stays crisp.
// MiniMarcos.frame(pose, n) -> cached 22x34 canvas; MiniMarcos.draw(ctx, pose,
// n, x, feetY, scale, flip) draws it with its feet at (x, feetY).
(function(){
const W=22,H=34;
const PAL={K:'#1e1726',H:'#7b4424',h:'#a8652f',d:'#5a301a',S:'#f4c7a1',s:'#dca07c',E:'#1f2c4f',W:'#ffffff',M:'#8a2d36',
  R:'#d8393b',r:'#a32633',B:'#2f62b0',b:'#234a86',w:'#ecebe6',T:'#7c4a25',Y:'#f0c24a',G:'#3b2c2a',P:'#2b3149',O:'#5b3a26'};
const HAIR=['..H...H...H...','..HH.HHH.HH...','.HHHHHHHHHHHH.','.HhHHHHhHHHHHH','HHHHHHHHHHHHHH','HHHHhHHHHHHHHH'];
const FACE={
  open:['HHSHHSHHHSHHHH','HSSSSSSSSSSSSH','HSSWESSSSWESSH','HSSEESSSSEESSH','SSsSSSSSSSSsSS','.SSSKWWWWKSSS.','..SSSKKKKSSS..','...SSSSSSSS...','....SSSSSS....'],
  blink:['HHSHHSHHHSHHHH','HSSSSSSSSSSSSH','HSSSSSSSSSSSSH','HSSKKSSSSKKSSH','SSsSSSSSSSSsSS','.SSSKWWWWKSSS.','..SSSKKKKSSS..','...SSSSSSSS...','....SSSSSS....'],
  hurt:['HHSHHSHHHSHHHH','HSSSSSSSSSSSSH','HSKKSSSSSSKKSH','HSSSKSSSSKSSSH','SSsSSSSSSSSsSS','.SSSSKMMKSSSS.','..SSSKKKKSSS..','...SSSSSSSS...','....SSSSSS....'],
  cheer:['HHSHHSHHHSHHHH','HSSSSSSSSSSSSH','HSSKKSSSSKKSSH','HSSSSSSSSSSSSH','SSsSSSSSSSSsSS','.SSKWWWWWWKSS.','..SSKMMMMKSS..','...SSKKKKSS...','....SSSSSS....'],
  back:['HHHHHHHHHHHHHH','HHHHHHHHHHHHHH','HHHhHHHHHHHHHH','SHHHHHHHHHHHHS','SHHHHHHHHHHHHS','.HHHHHHHHHHHH.','..HHHHHHHHHH..','...dHHHHHHd...','....dddddd....']};
const TORSO={
  front:['.RRRwwRRR.','RRBBwwBBRR','RBTBwwBBBR','RBBTYYBBBR','RBBBTYBBBr','RRRRRTRRRr','RRRRRRTRRr','RRRRRRRTRr','PPPPPPPPPP'],
  back:['.rrRRRRrr.','RrrrrrrrrR','RBRrrrrRBR','RBRRRRRRBR','RBRRRRRRBR','RRRRRRRRRR','RRRRRRRRRR','rRRRRRRRRr','PPPPPPPPPP']};
function grid(){return Array.from({length:H},()=>Array(W).fill('.'));}
function stamp(g,rows,x,y){rows.forEach((row,j)=>{for(let i=0;i<row.length;i++)if(row[i]!=='.')g[y+j][x+i]=row[i];});}
function rect(g,x0,y0,x1,y1,c){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(x>=0&&x<W&&y>=0&&y<H)g[y][x]=c;}
const mx=x=>W-1-x;
// Arms. side: -1 = viewer-left, +1 = viewer-right (mirrored about the centre).
function arm(g,side,kind,swing=0){
  const R=(x0,y0,x1,y1,c)=>side<0?rect(g,x0,y0,x1,y1,c):rect(g,mx(x1),y0,mx(x0),y1,c);
  if(kind==='down'){R(5,18,5,19,'R');R(3,19,4,23+swing,'R');R(3,24+swing,4,24+swing,'Y');R(3,25+swing,4,26+swing,'G');}
  else if(kind==='up'){R(4,18,5,19,'R');R(3,16,4,17,'R');R(1,8,2,15,'R');R(2,15,3,15,'R');R(1,7,2,7,'Y');R(1,4,2,6,'G');}
  else if(kind==='diag'){R(4,18,5,19,'R');for(let t=0;t<6;t++){const x=4-Math.round(t*.7);R(x-1,18-t,x,18-t,'R');}R(0,12,1,12,'Y');R(0,10,1,11,'G');}
  else if(kind==='out'){R(1,19,5,20,'R');R(1,21,2,21,'Y');R(0,18,1,21,'G');R(2,19,2,20,'Y');}
  else if(kind==='climbUp'){R(4,18,5,19,'R');R(3,12,4,17,'R');R(3,11,4,11,'Y');R(3,8,4,10,'G');}
  else if(kind==='climbLow'){R(5,18,5,19,'R');R(3,19,4,21,'R');R(3,22,4,22,'Y');R(3,23,4,24,'G');}
}
function peace(g){rect(g,19,1,19,3,'S');rect(g,21,1,21,2,'S');rect(g,20,3,20,3,'S');}
function legs(g,kind){
  const L=(lift)=>{rect(g,7,27,9,29-lift,'P');rect(g,6,30-lift,9,31-lift,'O');};
  const Rt=(lift)=>{rect(g,12,27,14,29-lift,'P');rect(g,12,30-lift,15,31-lift,'O');};
  if(kind==='stand'){L(0);Rt(0);}
  else if(kind==='liftL'){L(2);Rt(0);}
  else if(kind==='liftR'){L(0);Rt(2);}
  else if(kind==='climbL'){rect(g,7,27,9,27,'P');rect(g,7,28,9,29,'O');Rt(0);}
  else if(kind==='climbR'){L(0);rect(g,12,27,14,27,'P');rect(g,12,28,14,29,'O');}
}
// pose -> list of frames; each frame = {face, torso, arms:[left,right], legs, bob}
const POSES={
  idle:[{face:'open'},{face:'open'},{face:'open'},{face:'blink'}],
  walk:[{legs:'liftL',swing:[1,-1]},{bob:-1},{legs:'liftR',swing:[-1,1]},{bob:-1}],
  shootUp:[{arms:['up','up']}],
  shootDiag:[{arms:['down','diag']}],
  climb:[{face:'back',torso:'back',arms:['climbUp','climbLow'],legs:'climbR'},{face:'back',torso:'back',arms:['climbLow','climbUp'],legs:'climbL'}],
  hurt:[{face:'hurt',arms:['out','out']}],
  cheer:[{face:'cheer',arms:['down','up'],peace:true}],
};
function build(f){
  const g=grid(),bob=f.bob||0,head=[...HAIR,...FACE[f.face||'open']];
  const arms=f.arms||['down','down'],sw=f.swing||[0,0];
  stamp(g,head,4,3);stamp(g,TORSO[f.torso||'front'],6,18);
  arm(g,-1,arms[0],sw[0]);arm(g,1,arms[1],sw[1]);if(f.peace)peace(g);
  legs(g,f.legs||'stand');
  if(bob){for(let y=0;y<27;y++)g[y]=y-bob<27&&y-bob>=0?g[y-bob].slice():Array(W).fill('.');} // body drops a pixel, feet planted
  // Automatic 1px outline on every empty pixel that touches the figure.
  const out=g.map(r=>r.slice());
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(g[y][x]==='.'){
    const n=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{const c=g[y+dy]?.[x+dx];return c&&c!=='.';});
    if(n)out[y][x]='K';}
  const c=document.createElement('canvas');c.width=W;c.height=H;const x2=c.getContext('2d');
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=out[y][x];if(k!=='.'){x2.fillStyle=PAL[k];x2.fillRect(x,y,1,1);}}
  return c;
}
const cache={};
function frame(pose,n=0){const list=POSES[pose]||POSES.idle,i=((n%list.length)+list.length)%list.length,key=pose+i;
  return cache[key]||(cache[key]=build(list[i]));}
function draw(ctx,pose,n,x,feetY,scale=4,flip=false){
  const c=frame(pose,n);ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(x),Math.round(feetY));
  if(flip)ctx.scale(-1,1);ctx.drawImage(c,Math.round(-W*scale/2),Math.round(-32*scale),W*scale,H*scale);ctx.restore();}
window.MiniMarcos={W,H,PAL,POSES,frame,draw,frames:p=>(POSES[p]||[]).length};
})();

// V5-tweak1: mini Kika for the How to play tutorial - the same 24x15 two-frame
// running dog as the loading screen (index.html #boot .boot-kika), copied rect
// for rect. MiniKika.frame(n) -> cached 24x15 canvas, facing right.
(function(){
const W=24,H=15,F=[[[18,0,2,1,"#7c4a22"],[17,1,1,1,"#7c4a22"],[18,1,2,1,"#d99a46"],[20,1,1,1,"#7c4a22"],[16,2,3,1,"#d99a46"],[19,2,1,1,"#1d1410"],[20,2,2,1,"#d99a46"],[16,3,7,1,"#d99a46"],[23,3,1,1,"#1d1410"],[15,4,5,1,"#d99a46"],[20,4,3,1,"#f3d29a"],[15,5,5,1,"#d99a46"],[20,5,2,1,"#ff6f80"],[1,6,1,1,"#7c4a22"],[6,6,14,1,"#d99a46"],[2,7,1,1,"#7c4a22"],[4,7,15,1,"#d99a46"],[3,8,1,1,"#7c4a22"],[4,8,14,1,"#d99a46"],[18,8,1,1,"#f3d29a"],[4,9,11,1,"#d99a46"],[15,9,3,1,"#f3d29a"],[4,10,3,1,"#d99a46"],[14,10,2,1,"#d99a46"],[16,10,1,1,"#f3d29a"],[3,11,2,1,"#d99a46"],[15,11,2,1,"#d99a46"],[2,12,2,1,"#d99a46"],[16,12,2,1,"#d99a46"],[1,13,2,1,"#d99a46"],[17,13,2,1,"#d99a46"],[0,14,2,1,"#7c4a22"],[18,14,2,1,"#7c4a22"]],[[18,0,2,1,"#7c4a22"],[17,1,1,1,"#7c4a22"],[18,1,2,1,"#d99a46"],[20,1,1,1,"#7c4a22"],[16,2,3,1,"#d99a46"],[19,2,1,1,"#1d1410"],[20,2,2,1,"#d99a46"],[16,3,7,1,"#d99a46"],[23,3,1,1,"#1d1410"],[15,4,5,1,"#d99a46"],[20,4,3,1,"#f3d29a"],[15,5,5,1,"#d99a46"],[20,5,2,1,"#ff6f80"],[6,6,14,1,"#d99a46"],[3,7,1,1,"#7c4a22"],[4,7,15,1,"#d99a46"],[2,8,1,1,"#7c4a22"],[4,8,14,1,"#d99a46"],[18,8,1,1,"#f3d29a"],[1,9,1,1,"#7c4a22"],[4,9,11,1,"#d99a46"],[15,9,3,1,"#f3d29a"],[5,10,3,1,"#d99a46"],[12,10,3,1,"#d99a46"],[6,11,2,1,"#d99a46"],[11,11,2,1,"#d99a46"],[6,12,2,1,"#d99a46"],[10,12,2,1,"#d99a46"],[5,13,2,1,"#d99a46"],[10,13,2,1,"#d99a46"],[5,14,2,1,"#7c4a22"],[10,14,2,1,"#7c4a22"]]],cache=[];
function frame(n){n=((n%2)+2)%2;if(cache[n])return cache[n];const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 for(const[rx,ry,rw,rh,col]of F[n]){x.fillStyle=col;x.fillRect(rx,ry,rw,rh);}return cache[n]=c;}
window.MiniKika={W,H,frame};
})();
