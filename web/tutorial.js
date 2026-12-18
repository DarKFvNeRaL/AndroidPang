'use strict';
// V5-tweak1 (user): an animated "How to play" with a pixel mini Marcos.
// START GAME on a fresh run opens it (always, skippable) and it calls the
// game's activity() itself once skipped or finished; Options -> How to play
// opens the same tutorial without starting anything. Everything is drawn in a
// 160x90 pixel layer scaled 4x (nearest neighbour); item boxes reuse the real
// crate tiles from boosts.js at full resolution on top.
(function(){
const $=id=>document.getElementById(id);
const modal=$('help-modal');if(!modal)return;
const W=160,H=90,FLOOR=80,S=4,DT=1/60,G=160;
const low=document.createElement('canvas');low.width=W;low.height=H;
const q=low.getContext('2d');
let cv=null,g=null;
const px=(x,y,w,h,c)=>{q.fillStyle=c;q.fillRect(Math.round(x),Math.round(y),w,h);};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// ---------------------------------------------------------------- pixel art
const R=[3,5,8,11],BOUNCE=[46,54,56,58],SCORE=[80,120,170,250];
const COL={red:['#e8455a','#ffd0d8','#b52a40'],blue:['#3f8cff','#d4e6ff','#2a5fc0'],yellow:['#f2b632','#fff1c2','#c3851d'],purple:['#a46bff','#eadcff','#7343c9']};
const sprites={};
function ballSprite(k,col){const key=k+(k?col:'red');if(sprites[key])return sprites[key];
 const r=R[k],d=r*2+1,c=document.createElement('canvas');c.width=c.height=d;const x=c.getContext('2d');const[base,hi,dark]=COL[k?col:'red'];
 for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const e=i*i+j*j;if(e<=r*r+r*.5){x.fillStyle=e>(r-1.1)*(r-1.1)?'#26101c':(i+j>r*.6?dark:base);x.fillRect(i+r,j+r,1,1);}}
 x.fillStyle=hi;x.fillRect(Math.round(r-r*.55),Math.round(r-r*.6),Math.max(2,Math.round(r*.4)),Math.max(1,Math.round(r*.28)));
 return sprites[key]=c;}
// Tiny colour maps with an automatic 1px outline, like the mini Marcos sheet.
function pixmap(key,rows,pal){if(sprites[key])return sprites[key];const h=rows.length,w=rows[0].length;
 const c=document.createElement('canvas');c.width=w+2;c.height=h+2;const x=c.getContext('2d');
 const at=(i,j)=>j>=0&&j<h&&i>=0&&i<w&&rows[j][i]!=='.';
 for(let j=-1;j<=h;j++)for(let i=-1;i<=w;i++){if(at(i,j)){x.fillStyle=pal[rows[j][i]];x.fillRect(i+1,j+1,1,1);}
  else if(at(i+1,j)||at(i-1,j)||at(i,j+1)||at(i,j-1)){x.fillStyle='#1e1726';x.fillRect(i+1,j+1,1,1);}}
 return sprites[key]=c;}
const GULL_PAL={W:'#f4f6fb',G:'#9aa3b8',D:'#5d6680',O:'#f2a33a',E:'#1e1726'};
const GULL=[['D...........D','GD.........DG','.GGW.....WGG.','..WWWWWWWEWOO','...WWWWWWW...'],
 ['.............','..WWWWWWWEWOO','.GWWWWWWWW...','GD.......DG..','D.........D..']];
// Tutorial-only pixel interpretations of the gameplay UFO and the two
// background probes. They do not reuse or alter the real gameplay sprites.
const UFO_PAL={D:'#33465e',L:'#b7e3ea',G:'#6fc78b',S:'#9baebe',Y:'#f3d966',R:'#f27764'};
const UFO=['......GGG......','.....GLLLG.....','....GLLLLLG....','...DDDDDDDDD...','.SSSSSSSSSSSSS.','SSYSSRSSYSSRSSS','.DDDDDDDDDDDDD.','...D.......D...'];
const PROBE_PAL={B:'#537ec2',L:'#a9c6ed',W:'#eee7d6',Y:'#d1a74d',R:'#f46b5a'};
const PROBE=['.........R.........','.........W.........','.........W.........','.......YYYYY.......','BBBBBB.WWWWW.BBBBBB','BLLLLB.WWWWW.BLLLLB','BBBBBB.WWWWW.BBBBBB','.......WWWWW.......'];
const BALLOON_PAL={W:'#fff3d7',Y:'#e5b18c',D:'#6a4d45',L:'#f2d3ad'};
const BALLOON=['...LLLL...','..LWWWYL..','.LWWWWWYY.','LWWWWWWYYY','LWWWWWWYYY','.LWWWWWYY.','..LYYYYD..','...D..D...','...DDDD...','...DYYD...'];
const FRUIT=['..g.','.oo.','oooo','.oo.'],POOP=['..b..','.bbb.','bbbbb'];
const DROP_PAL={g:'#5fbf4a',o:'#ff8a2a',b:'#6b4a2a'};

let bg=null;
function background(){if(bg)return bg;bg=document.createElement('canvas');bg.width=W;bg.height=H;const b=bg.getContext('2d');
 const sky=b.createLinearGradient(0,0,0,70);sky.addColorStop(0,'#141a44');sky.addColorStop(1,'#3b4f8e');b.fillStyle=sky;b.fillRect(0,0,W,70);
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 b.fillStyle='#c9d4ff';for(let i=0;i<26;i++)b.fillRect(Math.floor(rnd()*W),Math.floor(rnd()*44),1,1);
 b.fillStyle='#26305e';for(let x=0;x<W;){const w=4+Math.floor(rnd()*9),h=4+Math.floor(rnd()*12);b.fillRect(x,66-h,w,h);x+=w;}
 b.fillStyle='#ffd77a';for(let i=0;i<18;i++)b.fillRect(Math.floor(rnd()*W),56+Math.floor(rnd()*9),1,1);
 b.fillStyle='#1b3d5c';b.fillRect(0,66,W,15);b.fillStyle='#3e6f93';for(let i=0;i<22;i++)b.fillRect(Math.floor(rnd()*W),68+Math.floor(rnd()*11),2+Math.floor(rnd()*4),1);
 b.fillStyle='#6b5137';b.fillRect(0,FLOOR,W,H-FLOOR);b.fillStyle='#a07a52';b.fillRect(0,FLOOR,W,1);
 b.fillStyle='#4e3a27';for(let x=6;x<W;x+=12)b.fillRect(x,FLOOR+2,1,H-FLOOR-2);return bg;}
function ellipse(cx,cy,rx,ry,col,fill){q.fillStyle=col;for(let y=-ry;y<=ry;y++)for(let x=-rx;x<=rx;x++){const d=x*x/(rx*rx)+y*y/(ry*ry);if(fill?d<=1:(d<=1&&d>.8))q.fillRect(Math.round(cx+x),Math.round(cy+y),1,1);}}

// ---------------------------------------------------------------- world
function hero(){return{x:40,feet:FLOOR,dir:1,target:null,speed:40,moving:false,walk:0,fireT:0,fireKind:'up',hurtT:0,cheer:false,
 aura:null,ring:0,jam:0,slow:0,boots:false,climb:null,climbing:false,climbPh:0,splat:0};}
function world(){return{t:0,m:hero(),balls:[],beams:[],crates:[],gulls:[],drops:[],parts:[],pops:[],flags:{},
 hearts:0,heartLost:-1,heartT:0,deck:null,ladder:null,stick:null,tap:null,tapT:0,cross:0,badge:null,banner:null,tag:null,strip:-1,
 ballScale:1,overtime:false,flash:0,item:'',seg:-1,segT0:0,kika:null};}
function ball(k,col,x,y,vx,o){return Object.assign({k,col,x,y,vx,vy:0},o||{});}
function burst(w,x,y,col,n){for(let i=0;i<n;i++){const a=i/n*Math.PI*2;w.parts.push({x,y,vx:Math.cos(a)*38,vy:Math.sin(a)*38-12,life:.45,col});}}
function pop(w,x,y,txt,col){w.pops.push({x,y,txt,col:col||'#fff2b0',life:1.1});}
function split(w,i,score){const b=w.balls[i];w.balls.splice(i,1);burst(w,b.x,b.y,b.k?'#fff2b0':'#ffd0d8',b.k?6:10);
 if(score)pop(w,b.x,b.y-R[b.k]-2,'+'+SCORE[b.k]);
 if(b.k>0)for(const s of[-1,1])w.balls.push(ball(b.k-1,b.col,b.x+s*2,b.y,s*Math.max(20,Math.abs(b.vx)),{vy:-72,minX:b.minX,maxX:b.maxX,floor:b.floor}));}
function moveBall(b,dt){const r=R[b.k],fl=b.floor??FLOOR,lo=(b.minX??0)+r+1,hi=(b.maxX??W)-r-1;
 b.vy+=G*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
 if(b.y+r>=fl){b.y=fl-r;b.vy=-Math.sqrt(2*G*Math.min(BOUNCE[b.k],fl-2*r-1));}
 if(b.x<lo){b.x=lo;b.vx=Math.abs(b.vx);}if(b.x>hi){b.x=hi;b.vx=-Math.abs(b.vx);}}
function touching(w,b){const m=w.m,r=R[b.k],nx=clamp(b.x,m.x-6,m.x+6),ny=clamp(b.y,m.feet-29,m.feet);return Math.hypot(b.x-nx,b.y-ny)<r;}
// Standing fires straight up from the ground under him; walking fires a 45°
// diagonal from the raised palm, exactly like the real game.
function fire(w,kind,col){const m=w.m;w.tap=w.tap||{};w.tapT=.35;
 if(m.jam>0){w.cross=.6;return false;}
 m.fireT=.28;m.fireKind=kind;
 if(kind==='up')w.beams.push({k:'up',x:Math.round(m.x),base:m.feet,top:m.feet,col:col||'red'});
 else w.beams.push({k:'diag',x0:m.x+10*m.dir,y0:m.feet-21,dir:m.dir,len:0,col:col||'red'});
 return true;}
function segment(bm){return bm.k==='up'?[bm.x,bm.base,bm.x,bm.top]:[bm.x0,bm.y0,bm.x0+bm.dir*bm.len*.7071,bm.y0-bm.len*.7071];}
function segDist(x,y,x0,y0,x1,y1){const dx=x1-x0,dy=y1-y0,l=dx*dx+dy*dy||1,u=clamp(((x-x0)*dx+(y-y0)*dy)/l,0,1);return Math.hypot(x0+u*dx-x,y0+u*dy-y);}
function beamHit(w,bm){const[x0,y0,x1,y1]=segment(bm);
 for(let i=0;i<w.balls.length;i++){const b=w.balls[i];if(segDist(b.x,b.y,x0,y0,x1,y1)<=R[b.k]+.5)return()=>split(w,i,true);}
 for(const d of w.drops)if(!d.dead&&!d.landed&&segDist(d.x,d.y,x0,y0,x1,y1)<=3)return()=>{d.dead=true;burst(w,d.x,d.y,d.kind==='poop'?'#8a6440':'#ffb15a',8);pop(w,d.x,d.y-4,d.kind==='poop'?'+1000':'+75');};
 for(const gl of w.gulls)if(!gl.dead&&segDist(gl.x,gl.y,x0,y0,x1,y1)<=5)return()=>{gl.dead=true;gl.vy=-30;burst(w,gl.x,gl.y,'#f4f6fb',9);pop(w,gl.x,gl.y-6,'+150');};
 return null;}
// Demo autopilot: walk under the nearest target, aiming where it will be when
// the beam (280 px/s) gets there, then stand still and fire straight up.
function hunt(w,list,minY){const m=w.m;w.huntBall=null;if(!list.length||w.beams.length)return false;let b=list[0];for(const c of list)if(Math.abs(c.x-m.x)<Math.abs(b.x-m.x))b=c;if(b.k!=null)w.huntBall=b;
 const lead=(b.vx||0)*(b.k!=null?w.ballScale:1)*Math.max(0,m.feet-b.y)/280,z=w.zone||[10,150],tx=clamp(b.x+lead,z[0],z[1]),high=b.k!=null?b.y+R[b.k]<m.feet-BOXH-4:b.y<(minY??FLOOR);
 if(Math.abs(tx-m.x)<2.5){m.target=m.x;if(!m.moving&&m.fireT<=0&&high)fire(w,'up');}else m.target=tx;return true;}
// No-contact rule (user): the demo Marcos must never touch a bubble, except the
// two on purpose (gold popping one, a bubble passing through Invencible:
// those balls carry touchOK). Every frame the planner predicts each bubble
// 0.9 s ahead and only lets him walk where his whole sprite box (22x32,
// bigger than the game hitbox) keeps a 3 px gap; otherwise he steps aside.
const BOXW=11,BOXH=32,MARGIN=3,HORIZON=27,PH=1/30;
function heroSpeed(w){const m=w.m;return m.speed*(m.boots?1.25:1)*(m.slow>0?.5:1)*(w.overtime?.25:1);}
function gapTo(b,x,feet){const r=R[b.k],nx=clamp(b.x,x-BOXW,x+BOXW),ny=clamp(b.y,feet-BOXH,feet);return Math.hypot(b.x-nx,b.y-ny)-r;}
function plan(w,goal){const m=w.m,list=w.balls.filter(b=>!b.touchOK);if(!list.length)return goal;
 const sc=w.ballScale*(w.overtime?.25:1),tr=list.map(b=>{const c=Object.assign({},b),pts=[];for(let i=0;i<HORIZON;i++){moveBall(c,PH*sc);pts.push(c.x,c.y,R[c.k]);}pts.hunted=b===w.huntBall;return pts;});
 const sp=heroSpeed(w)*PH,z=w.zone||[10,150];
 const firstHit=c=>{let x=m.x,cut=HORIZON;const ht=tr.find(p=>p.hunted);
   if(ht&&goal!=null&&Math.abs(c-goal)<2.5){const ia=Math.min(HORIZON-1,Math.ceil(Math.abs(c-m.x)/sp)+1),by=ht[ia*3+1],r=ht[ia*3+2];
    if(by+r<m.feet-BOXH-4)cut=ia+1+Math.ceil((m.feet-by)/280/PH);}
   for(let i=0;i<HORIZON;i++){const d=c-x;x+=Math.abs(d)<=sp?d:Math.sign(d)*sp;
   for(const p of tr){if(p.hunted&&i>cut)continue;const bx=p[i*3],by=p[i*3+1],r=p[i*3+2],nx=clamp(bx,x-BOXW,x+BOXW),ny=clamp(by,m.feet-BOXH,m.feet);if((bx-nx)**2+(by-ny)**2<(r+MARGIN)**2)return i;}}return HORIZON;};
 const want=goal==null?m.x:clamp(goal,z[0],z[1]);if(firstHit(want)===HORIZON){w.lastGo=null;return goal;}
 let best=m.x,bs=-1e9;const prev=w.lastGo;for(let c=z[0];c<=z[1]+.01;c+=2){const fh=firstHit(c),s=(fh===HORIZON?1e4:fh*100)-Math.abs(c-want)*.6-Math.abs(c-m.x)*.3+(prev!=null&&Math.abs(c-prev)<2.1?40:0);if(s>bs){bs=s;best=c;}}
 w.lastGo=best;return best;}
function dropItem(w,kind,x,y){w.drops.push({kind,x,y,vy:0});}

function step(w,sc,dt){const m=w.m,prev=w.t;w.t+=dt;
 if(sc.ev)for(const[at,fn]of sc.ev)if(at>prev&&at<=w.t)fn(w);
 w.huntBall=null;if(sc.tick)sc.tick(w,dt);
 m.fireT=Math.max(0,m.fireT-dt);m.hurtT=Math.max(0,m.hurtT-dt);m.ring=Math.max(0,m.ring-dt);m.jam=Math.max(0,m.jam-dt);m.slow=Math.max(0,m.slow-dt);m.splat=Math.max(0,m.splat-dt);
 m.moving=false;
 if(m.climb){const c=m.climb,d=c.to-m.feet;m.climbing=true;if(Math.abs(d)<=c.speed*dt){m.feet=c.to;m.climb=null;}else{m.feet+=Math.sign(d)*c.speed*dt;m.climbPh+=dt;}}
 else{// m.target is where the script wants him; go is where it is safe to walk now.
  const go=w.safe===false?m.target:plan(w,m.target);
  if(go!=null){const sp=heroSpeed(w),d=go-m.x;
   if(Math.abs(d)<=sp*dt){m.x=go;if(go===m.target)m.target=null;}else{m.x+=Math.sign(d)*sp*dt;m.dir=Math.sign(d);m.moving=true;m.walk+=dt*(m.boots?1.25:1)*(m.slow>0?.6:1)*(w.overtime?.4:1);}}
  if(m.boots&&m.moving&&Math.floor(w.t*30)%2)w.parts.push({x:m.x-m.dir*6,y:m.feet-1,vx:-m.dir*10,vy:-6,life:.3,col:['#ffdd55','#ff9a3a','#e8452f'][Math.floor(w.t*30)%3]});}
 const bd=dt*w.ballScale*(w.overtime?.25:1);for(const b of w.balls)moveBall(b,bd);
 for(const bm of w.beams){if(bm.k==='up'){bm.top-=280*dt;if(bm.top<=0){bm.top=0;bm.dead=true;}}
  else{bm.len+=280*dt;const[, , tx,ty]=segment(bm);if(tx<0||tx>W||ty<0)bm.dead=true;}
  if(!bm.dead){const hit=beamHit(w,bm);if(hit){bm.dead=true;hit();}}}
 w.beams=w.beams.filter(b=>!b.dead);
 for(const c of w.crates)if(!c.landed){c.vy+=260*dt;c.y+=c.vy*dt;if(c.y>=FLOOR-5){c.y=FLOOR-5;c.landed=true;burst(w,c.x,FLOOR-1,'#d3b784',5);}}
 for(const gl of w.gulls){gl.x+=gl.vx*dt;if(gl.dead){gl.vy+=G*dt;gl.y+=gl.vy*dt;}else gl.y=gl.base+Math.sin(w.t*5+gl.x*.05)*1.2+(gl.swoop?gl.swoop(gl.x):0);}
 w.gulls=w.gulls.filter(gl=>gl.y<H+10&&gl.x>-20&&gl.x<W+20);
 for(const d of w.drops){if(d.dead||d.landed)continue;d.vy+=80*dt;d.y+=d.vy*dt;
  if(Math.abs(d.x-m.x)<7&&d.y>m.feet-33&&d.y<m.feet-18){d.dead=true;
   if(d.kind==='fruit'){pop(w,d.x,d.y-4,'+75');burst(w,d.x,d.y,'#ffb15a',6);}
   else if(m.aura==='green'||m.aura==='gold'||m.ring>0)burst(w,d.x,d.y,'#8a6440',6);
   else{m.jam=2;m.splat=2;burst(w,d.x,d.y,'#8a6440',6);w.badge={label:'JAMMED',col:'#ff6a5a',left:2,max:2};}}
  else if(d.y>=FLOOR-2){d.y=FLOOR-2;d.landed=true;}}
 for(const p of w.parts){p.life-=dt;p.vy+=60*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;}w.parts=w.parts.filter(p=>p.life>0);
 for(const p of w.pops){p.life-=dt;p.y-=14*dt;}w.pops=w.pops.filter(p=>p.life>0);
 if(w.badge&&w.badge.max){w.badge.left=Math.max(0,w.badge.left-dt);if(!w.badge.left&&!w.badge.keep)w.badge=null;}
 w.tapT=Math.max(0,w.tapT-dt);w.cross=Math.max(0,w.cross-dt);w.flash=Math.max(0,w.flash-dt);w.heartT=Math.max(0,w.heartT-dt);
 if(w.banner)w.banner.t+=dt;if(w.tag)w.tag.t+=dt;}

// ---------------------------------------------------------------- drawing
function drawHero(w){const m=w.m;let pose='idle',n=0;
 if(m.climb)pose='climb',n=Math.floor(m.climbPh*6);
 else if(m.hurtT>0)pose='hurt';
 else if(m.fireT>0)pose=m.fireKind==='up'?'shootUp':'shootDiag';
 else if(m.moving)pose='walk',n=Math.floor(m.walk*8);
 else if(m.cheer)pose='cheer';
 else n=(w.t%2.7)>2.55?3:0;
 const f=MiniMarcos.frame(pose,n);q.save();if(m.ring>0&&Math.floor(m.ring*8)%2)q.globalAlpha=.55;
 q.translate(Math.round(m.x),Math.round(m.feet));if(m.dir<0&&pose!=='climb')q.scale(-1,1);q.drawImage(f,-11,-32);q.restore();}
// Kika: the loading screen's running dog (MiniKika, 24x15, faces right).
function drawKika(w){const k=w.kika;if(!k||typeof MiniKika==='undefined')return;
 const run=k.moving||k.hop>0,f=MiniKika.frame(run?Math.floor(k.ph):(Math.floor(w.t*3)%4===0?0:1));
 const lift=k.hop>0?Math.round(k.hopH*4*(k.hop/.4)*(1-k.hop/.4)):0;
 q.save();q.translate(Math.round(k.x),FLOOR-lift);if(k.dir<0)q.scale(-1,1);q.drawImage(f,-12,-15);q.restore();}
const AURA={blue:['rgba(70,150,255,.26)','#7cc4ff'],green:['rgba(70,230,110,.24)','#5dff8a'],gold:['rgba(255,205,60,.3)','#ffe066'],orange:['rgba(255,140,40,.26)','#ffae4a']};
function drawFx(w,front){const m=w.m,cx=m.x,cy=m.feet-15,t=w.t;
 if(m.aura){const a=AURA[m.aura];if(!front)ellipse(cx,cy,13+Math.round(Math.sin(t*7)),18,a[0],true);
  else{ellipse(cx,cy,13+Math.round(Math.sin(t*7)),18,a[1]);
   if(m.aura==='gold')for(let k=0;k<3;k++){const ang=t*5+k*2.1,x=cx+Math.cos(ang)*15,y=cy+Math.sin(ang)*19;px(x,y,1,2,'#fff6b0');px(x+1,y+2,1,2,'#fff6b0');px(x,y+4,1,2,'#fff6b0');}}}
 if(!front)return;
 if(m.ring>0&&Math.floor(m.ring*8)%2===0)for(let a=0;a<24;a+=2){const k=a/24*Math.PI*2+t;px(cx+Math.cos(k)*14,cy+Math.sin(k)*18,2,2,'#e8fbff');}
 if(m.splat>0||m.jam>0){const y0=m.feet-32;px(cx-4,y0+1,8,2,'#6b4a2a');px(cx-2,y0,4,1,'#6b4a2a');px(cx-1,y0-1,2,1,'#6b4a2a');px(cx-5,y0+3,2,2,'#6b4a2a');px(cx+3,y0+3,1,3,'#6b4a2a');px(cx-1,y0,1,1,'#8a6440');}
 if(m.jam>0&&(w.cross>0||Math.floor(t*4)%2)){const y0=m.feet-30;for(let k=0;k<4;k++){px(cx+11+k,y0+k,1,1,'#ff4a3a');px(cx+14-k,y0+k,1,1,'#ff4a3a');}}
 if(m.slow>0){const b=Math.floor(t*6)%3;[[cx-12,m.feet-34+b],[cx+11,m.feet-36+b],[cx+13,m.feet-30+b]].forEach(([x,y])=>{px(x,y,1,1,'#bfe6ff');px(x-1,y+1,3,2,'#7cc4ff');});
  px(cx-m.dir*15,m.feet-6,6,1,'#7cc4ff');px(cx-m.dir*14,m.feet-3,4,1,'#7cc4ff');}}
function drawBeam(bm){const c=bm.col==='green'?['#1f9a5a','#b8f5cf']:['#ff4a3a','#ffd0c8'];
 if(bm.k==='up'){const t=Math.round(bm.top);px(bm.x-1,t,2,bm.base-t,c[0]);px(bm.x-1,t,1,bm.base-t,c[1]);px(bm.x-2,t,4,2,c[1]);}
 else{const n=Math.floor(bm.len*.7071);for(let k=0;k<=n;k++)px(bm.x0+bm.dir*k-(bm.dir<0?1:0),bm.y0-k,2,2,k===n?c[1]:c[0]);}}
function render(w,sc){q.imageSmoothingEnabled=false;q.drawImage(background(),0,0);
 if(w.flash>0){q.fillStyle=`rgba(255,240,180,${w.flash*1.6})`;q.fillRect(0,0,W,H);}
 if(w.deck){const d=w.deck;px(d.x0,d.y,d.x1-d.x0,3,'#8a5a2b');px(d.x0,d.y,d.x1-d.x0,1,'#c08a4e');for(const x of[d.x0+3,d.x1-4])px(x,d.y+3,2,FLOOR-d.y-3,'#5a3a1d');}
 if(w.ladder){const l=w.ladder;px(l.x-5,l.top,1,FLOOR-l.top,'#c08a4e');px(l.x+4,l.top,1,FLOOR-l.top,'#c08a4e');for(let y=l.top+3;y<FLOOR;y+=5)px(l.x-5,y,10,1,'#a07440');}
 for(const d of w.drops)if(d.landed&&!d.dead)q.drawImage(pixmap(d.kind,d.kind==='poop'?POOP:FRUIT,DROP_PAL),Math.round(d.x-3),Math.round(d.y-3));
 for(const bm of w.beams)drawBeam(bm);
 drawFx(w,false);drawHero(w);drawFx(w,true);drawKika(w);
 for(const b of w.balls){const r=R[b.k];q.drawImage(ballSprite(b.k,b.col),Math.round(b.x-r),Math.round(b.y-r));}
 for(const d of w.drops)if(!d.landed&&!d.dead)q.drawImage(pixmap(d.kind,d.kind==='poop'?POOP:FRUIT,DROP_PAL),Math.round(d.x-3),Math.round(d.y-3));
 for(const gl of w.gulls){const f=pixmap('gull'+(Math.floor(w.t*7)%2),GULL[Math.floor(w.t*7)%2],GULL_PAL);q.save();q.translate(Math.round(gl.x),Math.round(gl.y));if(gl.vx<0)q.scale(-1,1);if(gl.dead)q.rotate(.6);q.drawImage(f,-7,-4);q.restore();}
 if(w.visitorShowcase)drawVisitorShowcase(w);
 for(const p of w.parts)px(p.x,p.y,1,1,p.col);
 g.imageSmoothingEnabled=false;g.drawImage(low,0,0,W*S,H*S);overlay(w,sc);
 if(w.visitorShowcase){for(const [x,txt] of [[16,'GULL'],[47,'HELMET GULL'],[79,'UFO'],[111,'PROBE'],[143,'BALLOON']])label(txt,x*S,48*S,10,'#fff2b0');}}
// A small lineup makes the different visitors clear without suggesting that
// the decorative probes can be hit. Their gentle motion loops in the demo.
function drawVisitorShowcase(w){
 const bob=(phase)=>Math.round(Math.sin(w.t*2+phase));
 const gull=pixmap('gull'+(Math.floor(w.t*7)%2),GULL[Math.floor(w.t*7)%2],GULL_PAL);
 q.drawImage(gull,9,25+bob(0));
 // Moon gull helmet: a transparent-looking pixel rim around its head.
 q.drawImage(gull,40,25+bob(1));
 const hy=25+bob(1);px(48,hy-2,4,1,'#c9f5ff');px(47,hy-1,1,4,'#b3e9ff');px(52,hy-1,1,4,'#b3e9ff');px(48,hy+3,4,1,'#c9f5ff');
 q.drawImage(pixmap('visitor-ufo',UFO,UFO_PAL),71,24+bob(2));
 q.drawImage(pixmap('visitor-probe',PROBE,PROBE_PAL),101,24+bob(3));
 q.drawImage(pixmap('visitor-balloon',BALLOON,BALLOON_PAL),137,23+bob(4));
}
function rrect(x,y,w,h,r){g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h);}
function crateImg(kind){try{if(kind==='gold')return $('gold-icon');return typeof crateTile==='function'?crateTile(kind):null;}catch(e){return null;}}
function drawCrateHi(kind,x,y,size){const img=crateImg(kind);
 if(kind==='gold'){g.fillStyle='#203347';rrect(x-size/2,y-size/2,size,size,6);g.fill();g.strokeStyle='#d3b784';g.lineWidth=3;g.stroke();if(img&&img.naturalWidth){const cw=img.naturalWidth/4,ch=img.naturalHeight/8,i=Math.floor(performance.now()/62)%16;g.drawImage(img,i%4*cw,(i>>2)*ch,cw,ch,x-size*.4,y-size*.44,size*.8,size*.88);}return;}
 if(img&&(img.width||img.naturalWidth))g.drawImage(img,x-size*.49,y-size*.5,size*.98,size);
 else{g.fillStyle='#958978';g.fillRect(x-size/2,y-size/2,size,size);g.fillStyle='#203347';g.fillRect(x-size*.38,y-size*.38,size*.76,size*.76);}}
const HEART=new Path2D('M2 5h3V3h5v2h4V3h5v2h3v8h-3v3h-3v3h-3v2h-2v-2H8v-3H5v-3H2z');
function label(txt,x,y,size,col,align){g.font=`700 ${size}px Space,"Segoe UI",sans-serif`;g.textAlign=align||'center';g.lineWidth=4;g.strokeStyle='#120f24';g.strokeText(txt,x,y);g.fillStyle=col;g.fillText(txt,x,y);}
function overlay(w,sc){
 for(const c of w.crates)drawCrateHi(c.kind,c.x*S,c.y*S,44);
 if(w.hearts){for(let i=0;i<Math.max(w.hearts,w.heartLost+1);i++){const lost=i>=w.hearts;if(lost&&w.heartT<=0)continue;g.save();g.translate(16+i*30,w.strip>=0?68:14);
   const s=lost?1+(.9-w.heartT)*.8:1;g.scale(s,s);g.globalAlpha=lost?w.heartT:1;g.fillStyle='#ff526d';g.fill(HEART);g.restore();}}
 if(w.badge){const b=w.badge,txt=b.max?`${b.label}  ${b.left.toFixed(1)}`:b.label;g.font='700 17px Space,"Segoe UI",sans-serif';const tw=g.measureText(txt).width+34,x=320-tw/2,y=12;
  g.fillStyle='#101124d9';rrect(x,y,tw,34,17);g.fill();g.strokeStyle=b.col;g.lineWidth=2;g.stroke();
  if(b.max){g.fillStyle=b.col;g.globalAlpha=.3;rrect(x+3,y+3,(tw-6)*b.left/b.max,28,14);g.fill();g.globalAlpha=1;}
  g.fillStyle='#fff';g.textAlign='center';g.fillText(txt,320,y+23);}
 if(w.strip>=0){const n=ITEMS.length,size=40,gap=10,x0=320-(n*(size+gap)-gap)/2+size/2;
  for(let i=0;i<n;i++){g.globalAlpha=i===w.strip?1:.38;drawCrateHi(ITEMS[i][0],x0+i*(size+gap),32,i===w.strip?size+6:size);
   if(i===w.strip){g.strokeStyle='#ffdc65';g.lineWidth=3;rrect(x0+i*(size+gap)-27,32-27,54,54,8);g.stroke();}}g.globalAlpha=1;}
 if(w.stick){const sx=reversed()?570:70,sy=290,k=w.stick;g.globalAlpha=.85;g.fillStyle='#ffffff1c';g.strokeStyle='#ffffff70';g.lineWidth=2;g.beginPath();g.arc(sx,sy,36,0,7);g.fill();g.stroke();
  g.fillStyle='#ffdc65';g.beginPath();g.arc(sx+k.x*20,sy+k.y*20,15,0,7);g.fill();g.globalAlpha=1;label('MOVE',sx,sy+56,13,'#e8e4f8');}
 if(w.tap){const tx=reversed()?70:570,ty=290,p=w.tapT/.35;g.globalAlpha=.85;g.fillStyle=w.cross>0?'#ff4a3a55':`rgba(255,220,101,${.12+p*.45})`;g.strokeStyle=w.cross>0?'#ff6a5a':'#ffffff80';g.lineWidth=2;g.beginPath();g.arc(tx,ty,30+p*6,0,7);g.fill();g.stroke();g.globalAlpha=1;
  if(w.cross>0){g.strokeStyle='#ff4a3a';g.lineWidth=6;g.beginPath();g.moveTo(tx-14,ty-14);g.lineTo(tx+14,ty+14);g.moveTo(tx+14,ty-14);g.lineTo(tx-14,ty+14);g.stroke();}
  label('FIRE',tx,ty+56,13,'#e8e4f8');}
 if(w.tag&&w.tag.t<1.6)label(w.tag.txt,clamp(w.tag.x*S,110,530),w.tag.y*S,16,'#ffdc65');
 for(const p of w.pops)label(p.txt,p.x*S,p.y*S,16,p.col);
 if(w.banner){const b=w.banner,s=Math.min(1,b.t*5);g.save();g.translate(320,150);g.scale(s,s);g.font='900 58px Barlow,Impact,sans-serif';g.textAlign='center';g.lineWidth=10;g.strokeStyle='#2a1838';g.strokeText(b.txt,0,0);g.fillStyle='#ffdc65';g.fillText(b.txt,0,0);g.restore();}}

// ---------------------------------------------------------------- scenes
const ITEMS=[
 ['shield','Blue shield','Blocks one bubble touch. When it breaks you are safe for 2 seconds.'],
 ['green','Green aura','<b>Invencible</b> for 4 seconds: no damage, no slows, no jams.'],
 ['gold','Gold lightning','Green + blue in either order = gold for 4 seconds: touch a bubble to pop or split it! The blue shield stays afterwards.'],
 ['speed','Speed boots','Run faster until a bubble catches you without a shield.'],
 ['arrows','Twin beams','Two beams at once, red and green, for the rest of the stage.'],
 ['clock','Clock','<b>Time manipulation</b>: every bubble moves at half speed for 3 seconds.'],
 ['bomb','Bomb','Splits every bubble at once, then again every second. Finish the tiny red ones yourself.'],
 ['life','Heart','One more life (up to 5). Already at 5? +10,000 points.']];
const STATUS=[
 ['INVENCIBLE','#5dff8a',4,'<b>Invencible</b> (green or gold aura): bubbles, gulls and poop can’t hurt you.'],
 ['TIME MANIPULATION','#ffae4a',3,'<b>Time manipulation</b> (clock): all bubbles move at half speed.'],
 ['JAMMED','#ff6a5a',2,'<b>Jammed</b>: poop landed on your head, so you can’t fire for 2 seconds.'],
 ['SLOWED','#7cc4ff',2,'<b>Slowed</b>: a low-flying gull brushed you, so you run at half speed for 2 seconds.']];
const SEG6=2,SEG7=2.4;
const SCENES=[
 {title:'Pop them <em>all!</em>',text:'Clear every bubble to finish the stage. Each hit splits it in two, down to the tiny ones. On Mercury, spinning stones ricochet in straight lines instead.',dur:13.5,still:2.3,
  setup(w){w.m.x=104;w.balls.push(ball(2,'blue',40,30,22));},
  tick(w){if(w.t<.5||w.m.cheer)return;if(!hunt(w,w.balls)&&!w.balls.length){w.m.cheer=true;w.m.target=null;w.banner={txt:'STAGE CLEAR!',t:0};}}},
 {title:'Get <em>moving</em>',text:'Drag anywhere on the <b><span class="move-side">left</span> half</b> of the screen to run left and right. Lift your finger to stop.',keys:'Keyboard: ← → or A D',dur:6,still:1.2,
  setup(w){w.m.x=40;w.stick={x:0,y:0};w.balls.push(ball(1,'purple',80,30,0));},
  ev:[[.4,w=>w.m.target=130],[2.6,w=>w.m.target=24],[4.7,w=>w.m.target=70]],
  tick(w){const m=w.m;w.stick={x:m.target!=null?Math.sign(m.target-m.x):0,y:0};}},
 {title:'Open <em>fire</em>',text:'Tap the <b><span class="fire-side">right</span> half</b> to fire. Standing still shoots <b>straight up</b>. Walking shoots a <b>45° diagonal</b> the way you’re heading.',keys:'Keyboard: Space · hold ← or → with Space for a diagonal',dur:6,still:2.95,
  setup(w){w.m.x=18;w.tap={};w.balls.push(ball(0,'red',46,40,0,{id:'up'}),ball(0,'red',128,60,0,{id:'diag'}));},
  tick(w){const m=w.m;
   if(!w.flags.up){if(w.t>.3){const y=w.balls.find(b=>b.id==='up');if(y)hunt(w,[y]);if(w.beams.length){w.flags.up=w.t;w.tag={txt:'STANDING: STRAIGHT UP',x:m.x,y:12,t:0};}}return;}
   if(!w.flags.walk&&w.t>w.flags.up+.9){w.flags.walk=1;m.target=118;}
   if(w.flags.diag){if(w.t>w.flags.diag+.6)hunt(w,w.balls);return;}
   if(!w.flags.walk||!m.moving)return;const b=w.balls.find(b=>b.id==='diag');if(!b)return;
   const x0=m.x+10,y0=m.feet-21;if(b.x>x0&&Math.abs((b.x-x0)+(b.y-y0))/1.414<R[b.k]-.5){fire(w,'diag');w.flags.diag=w.t;w.tag={txt:'WALKING: DIAGONAL',x:m.x+12,y:12,t:0};}}},
 {title:'Ladders &amp; <em>decks</em>',text:'At the foot of a ladder <b>push up</b> to climb, then step off onto the deck. Push down to come back. Shots from a ladder go straight up.',keys:'Keyboard: ↑ or E climbs · ↓ or S comes down',dur:8.5,still:3,
  setup(w){w.m.x=24;w.deck={x0:92,x1:160,y:56};w.ladder={x:100,top:56};w.stick={x:0,y:0};w.balls.push(ball(0,'red',126,20,0,{floor:56,minX:112}));},
  ev:[[.3,w=>w.m.target=100],[2.3,w=>w.m.climb={to:56,speed:24}],[3.4,w=>{w.m.climbing=false;w.zone=[97,154];w.m.target=104;}]],
  tick(w){const m=w.m;w.stick=m.climb?{x:0,y:-1}:{x:m.target!=null?Math.sign(m.target-m.x):0,y:0};
   if(w.t>4.2&&!m.cheer){if(!hunt(w,w.balls)&&!w.balls.length){m.cheer=true;m.target=null;}}}},
 {title:'Don’t get <em>touched</em>',text:'A bubble touch costs a heart, and you start with 3, so keep moving and dodge! If one does get you, you blink, safe from everything, for <b>2 seconds</b>. Extra hearts come at 20,000, 100,000 and 1,000,000 points (up to 5).',dur:7,still:2.6,
  setup(w){w.m.x=60;w.hearts=3;w.balls.push(ball(2,'blue',150,30,-26));},
  tick(w){const m=w.m;if(!w.flags.dodge&&m.moving){w.flags.dodge=w.t;w.tag={txt:'DODGE!',x:m.x,y:12,t:0};}
   if(w.flags.dodge&&!m.moving&&w.t>w.flags.dodge+1.2&&!w.flags.phew){w.flags.phew=1;m.cheer=true;}}},
 {title:'Grab the <em>boxes</em>',text:'Popped bubbles, broken bricks and shot gulls or UFOs can drop a box. Grab it within <b>5 seconds</b> of landing. One you already have pays +500.',dur:ITEMS.length*SEG6,still:SEG6*2+1.6,
  setup(w){w.m.x=60;},
  tick(w,dt){const m=w.m,i=Math.min(ITEMS.length-1,Math.floor(w.t/SEG6));
   if(i!==w.seg){w.seg=i;w.segT0=w.t;w.strip=i;w.balls=[];w.beams=[];w.crates=[];w.flags={};w.badge=null;w.hearts=0;w.ballScale=1;
    Object.assign(m,{aura:null,boots:false,cheer:false,target:null});const kind=ITEMS[i][0];
    w.item=`<b>${ITEMS[i][1]}</b>: ${ITEMS[i][2]}`;const cx=m.x<80?m.x+26:m.x-26;
    w.crates.push({kind:kind==='gold'?'green':kind,x:cx,y:4,vy:0});
    if(kind==='gold')m.aura='blue';
    if(kind==='clock')w.balls.push(ball(1,'yellow',m.x<80?130:30,30,0));
    if(kind==='bomb'){const far=m.x<80?136:24;w.balls.push(ball(2,'blue',far,24,0),ball(1,'purple',far+(m.x<80?-14:14),40,0));}
    if(kind==='life')w.hearts=3;}
   const lt=w.t-w.segT0,kind=ITEMS[i][0],c=w.crates[0];
   if(c&&lt>.45)m.target=c.x;
   if(c&&c.landed&&Math.abs(c.x-m.x)<5){w.crates=[];m.target=null;w.flags.got=lt;burst(w,m.x,m.feet-16,'#fff2b0',10);
    if(kind==='shield')m.aura='blue';else if(kind==='green')m.aura='green';else if(kind==='gold'){m.aura='gold';w.balls.push(ball(0,'red',m.x+(m.x<80?24:-24),56,m.x<80?-34:34,{touchOK:true}));}
    else if(kind==='speed'){m.boots=true;m.target=m.x<80?140:20;}else if(kind==='clock'){m.aura='orange';w.ballScale=.5;}
    else if(kind==='bomb'){w.flash=.25;for(let j=w.balls.length-1;j>=0;j--)if(w.balls[j].k>0)split(w,j,false);w.flags.wave=lt+1;}
    else if(kind==='life'){w.hearts=4;pop(w,m.x,m.feet-36,'+1 LIFE','#ff8aa0');}
    else if(kind==='arrows')w.flags.twin=lt;}
   if(kind==='arrows'&&w.flags.twin!=null){if(lt>w.flags.twin+.15&&!w.flags.t1){w.flags.t1=1;fire(w,'up','red');}
    if(lt>w.flags.twin+.45&&!w.flags.t2){w.flags.t2=1;w.m.fireT=0;fire(w,'up','green');}}
   if(kind==='gold'&&m.aura==='gold')for(let j=w.balls.length-1;j>=0;j--)if(touching(w,w.balls[j]))split(w,j,true);
   if(kind==='bomb'&&w.flags.wave&&lt>w.flags.wave){w.flags.wave=0;w.flash=.25;for(let j=w.balls.length-1;j>=0;j--)if(w.balls[j].k>0)split(w,j,false);}}},
 {title:'Status <em>effects</em>',text:'Watch the label at the top of the screen: it tells you what is affecting you and for how long.',dur:STATUS.length*SEG7,still:SEG7*2+1.3,
  setup(w){w.m.x=70;},
  tick(w){const m=w.m,i=Math.min(STATUS.length-1,Math.floor(w.t/SEG7));
   if(i!==w.seg){w.seg=i;w.segT0=w.t;w.balls=[];w.drops=[];w.gulls=[];w.flags={};w.ballScale=1;Object.assign(m,{aura:null,jam:0,splat:0,slow:0,target:null,x:70,dir:1});
    const s=STATUS[i];w.item=s[3];w.badge={label:s[0],col:s[1],left:s[2],max:s[2],keep:true};
    if(i===0){m.aura='green';w.balls.push(ball(1,'blue',140,30,-30,{touchOK:true}));}
    if(i===1){m.aura='orange';w.ballScale=.5;w.balls.push(ball(2,'yellow',30,30,22));}
    if(i===2){w.badge=null;dropItem(w,'poop',70,-4);w.drops[0].vy=50;w.tap={};}
    if(i===3){w.badge=null;w.gulls.push({x:-10,y:40,base:40,vx:90,swoop:x=>Math.max(0,22-Math.abs(x-70)*.5)});}}
   const lt=w.t-w.segT0;
   if(i===2){if(lt>.9&&!w.flags.a){w.flags.a=1;fire(w,'up');}if(lt>1.5&&!w.flags.b){w.flags.b=1;fire(w,'up');}}
   if(i===3){const gl=w.gulls[0];if(gl&&!w.flags.slow&&Math.abs(gl.x-m.x)<5){w.flags.slow=1;m.slow=2;burst(w,m.x,m.feet-30,'#f4f6fb',6);w.badge={label:'SLOWED',col:'#7cc4ff',left:2,max:2,keep:true};m.target=130;}}
   if(i!==2)w.tap=null;}},
 {title:'Flyers &amp; <em>overtime</em>',text:'Shoot gulls and UFOs for <b>+150</b>, catch fruit for <b>+75</b>, and dodge poop or shoot it for <b>+1000</b>. At zero time, <b>overtime</b> means quarter speed, one beam and no boosts.',dur:15,still:2,
  setup(w){w.m.x=80;w.visitorShowcase=true;},
  ev:[[5,w=>{w.visitorShowcase=false;w.m.x=44;w.gulls.push({x:-8,y:20,base:20,vx:26});}],
   [5.85,w=>{const gl=w.gulls[0];if(gl)dropItem(w,'fruit',gl.x,gl.y+4);}],[6.75,w=>w.m.target=60],[7.6,w=>{const gl=w.gulls[0];if(gl&&!gl.dead)dropItem(w,'poop',gl.x,gl.y+4);}],
   [11.6,w=>{w.overtime=true;w.banner={txt:'OVERTIME',t:0};w.badge={label:'TIME  0',col:'#ff6a5a'};w.balls.push(ball(1,'purple',16,24,26));w.m.target=152;}],[13.4,w=>w.banner=null]],
  tick(w){if(w.t<5)return;const m=w.m,t=w.t-5;if(t<1.7){const f=w.drops.find(d=>d.kind==='fruit'&&!d.dead);if(f)m.target=f.x;return;}
   const poop=w.drops.find(d=>d.kind==='poop'&&!d.dead&&!d.landed);
   if(poop&&t>2.6){hunt(w,[poop],FLOOR-40);return;}
   const gl=w.gulls.find(gl=>!gl.dead);if(!gl||t<3.3||t>6.5)return;
   if(!w.flags.ahead){w.flags.ahead=1;m.target=128;}
   const lx=gl.x+gl.vx*(m.feet-gl.y)/280;if(m.target==null&&!w.beams.length&&Math.abs(lx-m.x)<2)fire(w,'up');}},
 {title:'Meet <em>Kika</em>',text:'Kika, the best dog in the world, comes to help! She <b>eats tiny red bubbles</b> for <b>+150</b> each, even in mid-air, and barks gulls and UFOs away. She can’t hurt you.',dur:10,still:4,
  setup(w){w.m.x=56;w.m.dir=1;w.item='<b>When:</b> with <b>30 s or less</b> left, or <b>12+ tiny bubbles</b> on screen. From stage 6 she may also drop by at random. She stays until the stage is clear.';
   w.balls.push(ball(0,'red',112,40,22,{minX:90}),ball(0,'red',146,22,-26,{minX:90}),ball(0,'red',100,62,-18,{minX:90}));},
  ev:[[.5,w=>w.badge={label:'TIME  30',col:'#ff6a5a'}],
   [1.1,w=>{w.kika={x:172,dir:-1,ph:0,hop:0,hopH:0,moving:true};w.tag={txt:'WOOF!',x:150,y:50,t:0};}]],
  tick(w,dt){const k=w.kika,m=w.m;if(!k)return;
   if(k.hop>0){k.hop=Math.max(0,k.hop-dt);k.x+=k.dir*18*dt;k.ph+=dt*6;return;}
   const prey=w.balls.filter(b=>b.k===0).sort((a,b)=>Math.abs(a.x-k.x)-Math.abs(b.x-k.x))[0];
   let tx,pace;
   if(prey){tx=prey.x;pace=84;
    const i=w.balls.indexOf(prey),high=FLOOR-(prey.y+R[0]);
    if(Math.abs(prey.x-k.x)<10&&high<=24){k.dir=Math.sign(prey.x-k.x)||k.dir;k.hop=.4;k.hopH=Math.max(3,Math.min(18,high));
     split(w,i,false);pop(w,prey.x,prey.y-6,'+150');k.moving=true;return;}}
   else{tx=m.x-m.dir*26;pace=60;}
   const d=tx-k.x;k.moving=Math.abs(d)>1.5;
   if(k.moving){k.dir=Math.sign(d);k.x+=Math.sign(d)*Math.min(Math.abs(d),pace*dt);k.ph+=dt*6.25;}
   else if(prey)k.dir=Math.sign(prey.x-k.x)||k.dir;
   else{k.dir=Math.sign(m.x-k.x)||1;if(!w.flags.home){w.flags.home=1;w.badge=null;m.cheer=true;w.tag={txt:'GOOD GIRL!',x:k.x+10,y:52,t:0};}}}}];

// ---------------------------------------------------------------- UI
const DETAILS=`
<h3>Goal</h3><ul><li>Clear all ten stages by popping every bubble.</li>
<li>One hit splits a big bubble into two medium ones, a medium into two small ones, and a small into two tiny ones. Outside Mercury, children keep the parent’s colour until the tiny red tier. Each tiny bubble or stone pops in one hit.</li>
<li>On Mercury, spinning hexagonal stones move in straight lines and ricochet off solid surfaces; stones pass through one another. Their four sizes split in the same way as bubbles.</li>
<li>Each split slows that family of bubbles by 3%.</li><li>Big, medium, small and tiny bubbles score 250, 170, 120 and 80 points.</li></ul>
<h3>Move</h3><ul><li>Drag on the <span class="move-side">left</span> half of the screen (including the black strip) to steer. The stick is a full 360° control and reaches full speed past its 25% dead zone. Lift to stop.</li><li>Keyboard: ← → or A D.</li></ul>
<h3>Fire</h3><ul><li>Press the <span class="fire-side">right</span> half of the screen, or Space, to fire once. Lift and press again for another shot. You can keep your fire finger down while steering with the other.</li>
<li>Standing still fires straight up. Walking left or right fires a 45° diagonal in the walking direction. On a ladder, shots are vertical and start at the rung under your feet.</li>
<li>Keyboard: hold ←/→ or A/D with Space for a diagonal; release movement and press Space for a straight-up shot.</li>
<li>Vertical beams start at the ground under you. Diagonals launch from your raised palm, so a bubble can slip under a diagonal if it clears its lower end.</li>
<li>Normally you wait for your beam to disappear before firing again. With twin beams you have two: red and pine green, one press each.</li></ul>
<h3>Ladders &amp; decks</h3><ul><li>At the foot of a ladder, push the stick nearly all the way up (within 70° of straight up) to attach. Holding fire never starts a climb.</li>
<li>Once attached, push up/down to climb or descend and left/right to shuffle; let go to hold on a rung. From a deck, push down to descend.</li>
<li>Climb past lower decks, or stop at one and hold toward it to step off sideways.</li>
<li>If glass blocks a ladder below your hands, climb down and shuffle before firing up at it. Keyboard: ↑/E to climb, ↓/S to descend.</li></ul>
<h3>Lives &amp; safety</h3><ul><li>You start with 3 hearts. Touching a bubble without protection costs a heart, and your speed boots.</li>
<li>After you lose a heart, after your blue shield breaks, and when time runs out while a shield or aura is on, you are safe from everything for <b>2 seconds</b> (the blinking ring).</li>
<li>When a green or gold aura simply runs out, there is no extra safe time.</li>
<li>Extra hearts at 20,000, 100,000 and 1,000,000 points, up to 5 hearts.</li></ul>
<h3>Boxes</h3><ul><li>Bubbles, broken short bricks and shot gulls or UFOs can drop boxes. Grab one within 5 seconds of landing. A box that lands somewhere you can’t reach is lost.</li>
<li>Collecting a boost you already have pays 500 points. Tiny bubbles never drop boxes.</li>
<li><b>Blue shield</b>: absorbs one bubble touch, saving your heart and your boots.</li>
<li><b>Green aura</b>: 4 seconds of invincibility. No damage, no gull slows, no poop jams; it also clears a slow or jam you already have.</li>
<li><b>Gold</b>: green plus blue, collected in either order, makes gold for 4 seconds. Touching a bubble pops or splits it; its children are safe from that touch, but not from your beams. Another green during gold refills it to 4 seconds. Your blue shield is still there when gold ends.</li>
<li><b>Speed boots</b>: run 25% faster until a bubble catches you without a shield.</li>
<li><b>Twin beams</b>: two beams for the rest of the stage.</li>
<li><b>Clock</b>: all bubbles move at half speed for 3 seconds. Another clock refills it.</li>
<li><b>Bomb</b>: splits every non-tiny bubble at once, then once per second, and the PopATTACK sign flashes with each wave. Finish the tiny red ones yourself. If only tiny ones are left, it pops the one nearest you.</li>
<li><b>Heart</b>: one more life. At 5 hearts it pays 10,000 points instead. Each shot gull or UFO has a 1% chance to drop one.</li></ul>
<h3>Gulls, UFOs, fruit &amp; drops</h3><ul><li>Gulls and UFOs have the same gameplay rules. The probe and balloon are harmless background scenery and cannot be shot.</li><li>These flyers arrive after 10 seconds in every stage: at most two together in stages 1–4, four in 5–7 and five in 8–10, with at least 3 seconds between arrivals.</li>
<li>Shoot a gull or UFO for 150 points. A flyer can turn a bubble back once; no other flyer can turn that bubble again for 10 seconds.</li>
<li>A low-flying gull or UFO halves your running speed for 2 seconds, once per flyer; after that, other flyers can’t slow you for 10 seconds.</li>
<li>Each flyer has a 5% chance to drop fruit (+75, caught or shot) and a separate 5% chance to drop poop. Poop on your head jams your shots for 2 seconds; shoot it in the air for +1000. Drops last 5 seconds.</li></ul>
<h3>Kika</h3><ul><li>Kika the dog comes running in any stage once 30 seconds or less are left (overtime included), or when 12 or more tiny bubbles are on screen. From stage 6 she can also visit at random: every 4–12 seconds there is a 42% chance, as long as tiny bubbles are around.</li>
<li>She eats tiny bubbles only, on the ground or with a leap, for 150 points each (a beam pop pays 80). Her bites don’t drop boxes, though very rarely (0.05% per stage) one leaves a heart. Bigger bubbles are left for you.</li>
<li>Once per visit she barks at a group of 5 or more gulls or UFOs and scares the two nearest away.</li>
<li>She has no collision: she can’t hurt you, block you or pick up items. With nothing to eat she trails behind you, and she stays until the stage is clear.</li></ul>
<h3>Bricks</h3><ul><li>Beams break short bricks for 50 points; each may drop one box.</li><li>Long reinforced bricks block shots from below: fire from the ground beside them.</li></ul>
<h3>Overtime</h3><ul><li>At 0 seconds you keep playing, but at quarter speed, with one beam and no boosts until the next stage. Only the poop drop remains.</li></ul>
<h3>Pause</h3><ul><li>Tap the pause button or press P, even during the countdown or Stage Clear.</li></ul>`;
// Title look (user): step titles and button labels use the POP ATTACK logo
// lettering (.pa-word in style.css); buttons are red with a blue rim and
// yellow letters (approved mockup 2). Explanations stay in Space.
const CSS=`
#help-modal.tut-modal{width:min(880px,calc(100vw - 16px));max-width:none;max-height:calc(100dvh - 16px);padding:0;overflow:hidden;background:#1c1d31;color:var(--text);border:1px solid #504672;border-radius:14px;box-shadow:0 20px 90px #050512ed}
.tut{display:flex;flex-direction:column;gap:10px;padding:14px 16px 16px;max-height:calc(100dvh - 18px);box-sizing:border-box}
.tut-head{display:flex;align-items:center;gap:8px;min-height:34px}.tut-head .eyebrow{margin-right:auto;justify-content:start}
.tut-body{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-height:0;flex:1 1 auto}
.tut-stagewrap{position:relative;min-height:0}
.tut-modal canvas.tut-stage{position:relative;inset:auto;display:block;width:100%;height:auto;aspect-ratio:16/9;max-height:calc(100dvh - 270px);object-fit:contain;image-rendering:pixelated;background:#0b0f26;border:1px solid #3a3560;border-radius:10px;box-sizing:border-box}
.tut-dots{position:absolute;left:0;right:0;bottom:9px;display:flex;gap:5px;justify-content:center;pointer-events:none}
.tut-dot{width:20px;height:7px;border-radius:4px;background:#ffffff38;position:relative;overflow:hidden;box-shadow:0 1px 3px #0008}
.tut-dot.done{background:#ffdc65c0}.tut-dot.on{background:#ffffff55}.tut-dot i{position:absolute;inset:0 auto 0 0;width:var(--p,0%);background:var(--yellow)}
.tut-side{display:flex;flex-direction:column;min-height:0;gap:10px}
.tut-copy{min-height:0;overflow:auto;flex:1 1 auto}
.tut-copy h2{margin:2px 0 12px;font:900 clamp(30px,4.2vw,44px)/1.05 Barlow,Impact,sans-serif;letter-spacing:.005em;text-transform:uppercase}
.tut-copy h2 .pa-word{white-space:normal;padding-right:.06em}
.tut-copy p{margin:0 0 7px;font:500 14px/1.45 Space,sans-serif;color:#d6d2e8}.tut-copy b{color:#fff}
#tut-item{color:#fff;background:#25243d;border-left:3px solid var(--yellow);padding:6px 10px;border-radius:4px}#tut-item:empty{display:none}
.tut-keys{color:var(--muted)!important;font-size:12px!important}.tut-keys:empty{display:none}
.tut-actions{display:flex;flex-wrap:wrap;gap:10px 12px;justify-content:center;align-items:center;flex:none}
.tut-go,.tut-opt{display:inline-flex;justify-content:center;align-items:center;gap:9px;padding:0 20px;border:2.5px solid #1f78ea;border-radius:10px;background:linear-gradient(180deg,#ff5a30 0%,#ee2a05 45%,#b81a02 100%);box-shadow:0 4px #6e1003,0 0 0 1.5px #07102a,0 6px 18px #0a1a4a99;font:900 20px/1 Barlow,Impact,sans-serif;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;cursor:pointer;transition:translate .15s,filter .15s}
.tut-go{min-height:46px;padding:0 22px;box-shadow:0 4px #6e1003,0 0 0 1.5px #07102a,0 0 16px #1f78ea66,0 6px 18px #0a1a4a99}
.tut-opt{min-height:42px}
.tut-go:hover,.tut-opt:hover{filter:brightness(1.12);translate:0 -1px}
.tut-go:active,.tut-opt:active{translate:0 3px;box-shadow:0 1px #6e1003,0 0 0 1.5px #07102a}
/* Approved mockup 2: blue rim, red body, yellow logo letters. */
.tut-go .pa-word,.tut-opt .pa-word{--pa-face:#ffd21a;--pa-drop:#a86300}
.tut-go .pa-word::after,.tut-opt .pa-word::after{background:linear-gradient(180deg,#fff7c8 0%,#ffe45a 30%,#ffd81c 55%,#f5b800 100%);-webkit-background-clip:text;background-clip:text}
.tut-go .pa-word::before,.tut-opt .pa-word::before{background:linear-gradient(90deg,#b86f00,#a35f00);-webkit-background-clip:text;background-clip:text}
.tut-go svg,.tut-opt svg{width:14px;height:14px;fill:#ffd81c;color:#ffd81c;filter:drop-shadow(0 0 1px #07102a) drop-shadow(0 1px #07102a)}
.tut-go svg+svg{margin-left:-15px}
.tut-head .tut-opt{min-height:32px;padding:0 12px;font-size:15px;box-shadow:0 3px #6e1003,0 0 0 1.5px #07102a}
.tut-details{overflow:auto;min-height:0;flex:1 1 auto;padding-right:8px;font:14px/1.5 Space,sans-serif;color:#d6d2e8}
.tut-details h3{font:900 24px/1.05 Barlow,Impact,sans-serif;text-transform:uppercase;color:var(--yellow);text-shadow:0 2px #b36a44,0 4px #311a39;margin:16px 0 6px}.tut-details h3:first-child{margin-top:2px}
.tut-details ul{margin:0;padding-left:18px}.tut-details li{margin:4px 0}.tut-details b{color:#fff}
.tut-modal [hidden]{display:none!important}
@media (orientation:landscape) and (max-height:600px){
 .tut{padding:10px 12px 12px;gap:8px}.tut-body{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);align-items:stretch}
 .tut-modal canvas.tut-stage{max-height:calc(100dvh - 72px)}.tut-side{max-height:calc(100dvh - 72px)}
 .tut-copy p{font-size:13px;line-height:1.4}.tut-copy h2{font-size:30px}
 .tut-body.details{grid-template-columns:minmax(0,1fr)}.tut-body.details .tut-side{max-height:calc(100dvh - 72px)}}
@media (max-width:520px){.tut{padding:12px}.tut-head .eyebrow{font-size:9px;letter-spacing:.18em}.tut-dot{width:14px}}`;
const PLAY='<svg aria-hidden="true"><use href="#i-play"/></svg>';
let paused=false;
// Options -> reverse controls swaps the halves (game.js owns reverseControls).
function reversed(){try{return !!reverseControls;}catch(e){return false;}}
function sides(root){const r=reversed();for(const e of root.querySelectorAll('.move-side'))e.textContent=r?'right':'left';for(const e of root.querySelectorAll('.fire-side'))e.textContent=r?'left':'right';}
let built=false,els={},mode=null,onDone=null,idx=0,w=null,acc=0,last=0,raf=0,auto=false,details=false;
function build(){if(built)return;built=true;
 const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
 modal.classList.add('tut-modal');modal.setAttribute('aria-labelledby','tut-title');
 modal.innerHTML=`<div class="tut"><div class="tut-head"><div class="eyebrow"><i></i> HOW TO PLAY <span id="tut-count"></span></div><button class="tut-opt" id="tut-more"><span class="pa-word" data-t="All the details">All the details</span></button></div>
 <div class="tut-body" id="tut-body"><div class="tut-stagewrap" id="tut-stagewrap"><canvas class="tut-stage" id="tut-stage" width="640" height="360" aria-hidden="true"></canvas><div class="tut-dots" id="tut-dots" aria-hidden="true"></div></div>
 <div class="tut-side"><div class="tut-copy" id="tut-copy" aria-live="polite"><h2 id="tut-title"></h2><p id="tut-text"></p><p id="tut-item"></p><p class="tut-keys" id="tut-keys"></p></div>
 <div class="tut-details" id="tut-details" hidden>${DETAILS}</div>
 <div class="tut-actions"><button class="tut-go" id="tut-skip"></button><button class="tut-opt" id="tut-next"></button></div></div></div></div>`;
 for(const id of['count','more','body','stagewrap','stage','dots','copy','title','text','item','keys','details','skip','next'])els[id]=$('tut-'+id);
 cv=els.stage;g=cv.getContext('2d');
 SCENES.forEach(()=>{const d=document.createElement('span');d.className='tut-dot';d.innerHTML='<i></i>';els.dots.append(d);});
 els.skip.onclick=finish;
 els.next.onclick=()=>{if(details)setDetails(false);else if(idx<SCENES.length-1)show(idx+1);};
 els.more.onclick=()=>setDetails(true);
 modal.addEventListener('close',done);
 modal.addEventListener('click',e=>{if(e.target===modal&&mode==='manual')finish();});
 modal.addEventListener('keydown',e=>{if(e.target.tagName==='BUTTON'&&(e.code==='Enter'||e.code==='Space'))return;
  if(e.code==='ArrowRight'||e.code==='KeyD'){e.preventDefault();els.next.click();}});}
const last8=()=>idx===SCENES.length-1;
// Text in the POP ATTACK logo lettering (style.css .pa-word).
const word=t=>{const e=document.createElement('span');e.className='pa-word';e.dataset.t=t;e.textContent=t;return e.outerHTML;};
function labels(){const end=last8()&&!details;
 els.skip.innerHTML=mode==='start'?(end||details?`${PLAY}${word('LET’S POP!')}`:`${word('SKIP')}${PLAY}${PLAY}`):word(end||details?'GOT IT':'CLOSE');
 els.next.innerHTML=details?word('Back to tutorial'):`${word('NEXT')}${PLAY}`;els.next.hidden=!details&&last8();els.more.hidden=details;}
function setDetails(on){details=on;els.details.hidden=!on;els.stagewrap.hidden=on;els.copy.hidden=on;els.body.classList.toggle('details',on);
 if(on){sides(els.details);els.details.scrollTop=0;els.count.textContent='· ALL THE DETAILS';labels();}else show(idx);}
function show(i){idx=clamp(i,0,SCENES.length-1);const sc=SCENES[idx];w=world();sc.setup(w);acc=0;
 {const t=document.createElement('div');t.innerHTML=sc.title;els.title.innerHTML=word(t.textContent);}els.text.innerHTML=sc.text;sides(els.text);els.keys.textContent=sc.keys||'';els.item.innerHTML='';shownItem='';
 els.count.textContent=`· ${idx+1}/${SCENES.length}`;labels();
 [...els.dots.children].forEach((d,j)=>{d.classList.toggle('on',j===idx);d.classList.toggle('done',j<idx);d.style.setProperty('--p',j<idx?'100%':'0%');});
 render(w,sc);}
let shownItem='';
function syncItem(){if(w&&shownItem!==w.item){shownItem=w.item;els.item.innerHTML=w.item;}}
// Always animated (user), whatever the reduced-motion setting.
function loop(now){raf=requestAnimationFrame(loop);const dt=Math.min(.1,(now-last)/1000);last=now;if(paused||details||!w)return;
 const sc=SCENES[idx];acc+=dt;let n=0;while(acc>=DT&&n++<8){acc-=DT;step(w,sc,DT);}if(acc>DT)acc=0;render(w,sc);syncItem();
 const dot=els.dots.children[idx];if(dot)dot.style.setProperty('--p',Math.min(100,w.t/sc.dur*100).toFixed(1)+'%');
 if(w.t>=sc.dur+.4){if(auto&&idx<SCENES.length-1)show(idx+1);else show(idx);}}
function open(kind,cb){build();mode=kind;onDone=typeof cb==='function'?cb:null;auto=true;details=false;
 setDetails(false);show(0);
 if(typeof modal.showModal==='function'){if(!modal.open)modal.showModal();}else modal.setAttribute('open','');
 els.skip.focus({preventScroll:true});cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(loop);}
function finish(){if(typeof modal.close==='function'){if(modal.open)modal.close();}else modal.removeAttribute('open');done();}
function done(){cancelAnimationFrame(raf);raf=0;const cb=onDone;onDone=null;mode=null;if(cb)cb();}
// Automated browsers (the regression suite) start straight away unless the
// page is opened with ?tutorial; people always see the tutorial.
function wanted(){return !(navigator.webdriver&&!/[?&]tutorial\b/.test(location.search));}
window.PopTutorial={open,finish,wanted,scenes:SCENES,_debug:{pause:v=>{paused=v;},gap:()=>{let g=1e9,hit=null;for(const b of w.balls){if(b.touchOK)continue;const d=gapTo(b,w.m.x,w.m.feet);if(d<g){g=d;hit={k:b.k,x:+b.x.toFixed(1),y:+b.y.toFixed(1),mx:+w.m.x.toFixed(1),feet:+w.m.feet.toFixed(1)};}}return {g,hit,t:w.t};},world:()=>w,step:(n)=>{for(let i=0;i<n;i++)step(w,SCENES[idx],DT);render(w,SCENES[idx]);syncItem();},show:i=>show(i)}};
})();
