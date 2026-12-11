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
const R=[3,5,8,11],BOUNCE=[24,34,44,54],SCORE=[80,120,170,250];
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
 ballScale:1,overtime:false,flash:0,item:'',seg:-1,segT0:0};}
function ball(k,col,x,y,vx,o){return Object.assign({k,col,x,y,vx,vy:0},o||{});}
function burst(w,x,y,col,n){for(let i=0;i<n;i++){const a=i/n*Math.PI*2;w.parts.push({x,y,vx:Math.cos(a)*38,vy:Math.sin(a)*38-12,life:.45,col});}}
function pop(w,x,y,txt,col){w.pops.push({x,y,txt,col:col||'#fff2b0',life:1.1});}
function split(w,i,score){const b=w.balls[i];w.balls.splice(i,1);burst(w,b.x,b.y,b.k?'#fff2b0':'#ffd0d8',b.k?6:10);
 if(score)pop(w,b.x,b.y-R[b.k]-2,'+'+SCORE[b.k]);
 if(b.k>0)for(const s of[-1,1])w.balls.push(ball(b.k-1,b.col,b.x+s*2,b.y,s*Math.max(20,Math.abs(b.vx)),{vy:-72,minX:b.minX,maxX:b.maxX,floor:b.floor}));}
function moveBall(b,dt){const r=R[b.k],fl=b.floor??FLOOR,lo=(b.minX??0)+r+1,hi=(b.maxX??W)-r-1;
 b.vy+=G*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
 if(b.y+r>=fl){b.y=fl-r;b.vy=-Math.sqrt(2*G*BOUNCE[b.k]);}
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
function hunt(w,list,minY){const m=w.m;if(!list.length||w.beams.length)return false;let b=list[0];for(const c of list)if(Math.abs(c.x-m.x)<Math.abs(b.x-m.x))b=c;
 const lead=(b.vx||0)*(b.k!=null?w.ballScale:1)*Math.max(0,m.feet-b.y)/280,tx=clamp(b.x+lead,8,W-8);if(Math.abs(tx-m.x)<2.5){m.target=null;if(!m.moving&&m.fireT<=0&&b.y<(minY??FLOOR))fire(w,'up');}else m.target=tx;return true;}
function dropItem(w,kind,x,y){w.drops.push({kind,x,y,vy:0});}

function step(w,sc,dt){const m=w.m,prev=w.t;w.t+=dt;
 if(sc.ev)for(const[at,fn]of sc.ev)if(at>prev&&at<=w.t)fn(w);
 if(sc.tick)sc.tick(w,dt);
 m.fireT=Math.max(0,m.fireT-dt);m.hurtT=Math.max(0,m.hurtT-dt);m.ring=Math.max(0,m.ring-dt);m.jam=Math.max(0,m.jam-dt);m.slow=Math.max(0,m.slow-dt);m.splat=Math.max(0,m.splat-dt);
 m.moving=false;
 if(m.climb){const c=m.climb,d=c.to-m.feet;m.climbing=true;if(Math.abs(d)<=c.speed*dt){m.feet=c.to;m.climb=null;}else{m.feet+=Math.sign(d)*c.speed*dt;m.climbPh+=dt;}}
 else if(m.target!=null){const sp=m.speed*(m.boots?1.25:1)*(m.slow>0?.5:1)*(w.overtime?.25:1),d=m.target-m.x;
  if(Math.abs(d)<=sp*dt){m.x=m.target;m.target=null;}else{m.x+=Math.sign(d)*sp*dt;m.dir=Math.sign(d);m.moving=true;m.walk+=dt*(m.boots?1.25:1)*(m.slow>0?.6:1)*(w.overtime?.4:1);}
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
 drawFx(w,false);drawHero(w);drawFx(w,true);
 for(const b of w.balls){const r=R[b.k];q.drawImage(ballSprite(b.k,b.col),Math.round(b.x-r),Math.round(b.y-r));}
 for(const d of w.drops)if(!d.landed&&!d.dead)q.drawImage(pixmap(d.kind,d.kind==='poop'?POOP:FRUIT,DROP_PAL),Math.round(d.x-3),Math.round(d.y-3));
 for(const gl of w.gulls){const f=pixmap('gull'+(Math.floor(w.t*7)%2),GULL[Math.floor(w.t*7)%2],GULL_PAL);q.save();q.translate(Math.round(gl.x),Math.round(gl.y));if(gl.vx<0)q.scale(-1,1);if(gl.dead)q.rotate(.6);q.drawImage(f,-7,-4);q.restore();}
 for(const p of w.parts)px(p.x,p.y,1,1,p.col);
 g.imageSmoothingEnabled=false;g.drawImage(low,0,0,W*S,H*S);overlay(w,sc);}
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
 {title:'Pop them all!',text:'Clear every bubble to finish the stage. Each hit splits a bubble in two, down to the tiny red ones, which pop for good.',dur:10,still:2.3,
  setup(w){w.m.x=104;w.balls.push(ball(2,'blue',40,30,22));},
  tick(w){if(w.t<.5||w.m.cheer)return;if(!hunt(w,w.balls)&&!w.balls.length){w.m.cheer=true;w.m.target=null;w.banner={txt:'STAGE CLEAR!',t:0};}}},
 {title:'Move',text:'Drag anywhere on the <b><span class="move-side">left</span> half</b> of the screen to run left and right. Lift your finger to stop.',keys:'Keyboard: ← → or A D',dur:6,still:1.2,
  setup(w){w.m.x=40;w.stick={x:0,y:0};w.balls.push(ball(1,'purple',80,30,0));},
  ev:[[.4,w=>w.m.target=130],[2.6,w=>w.m.target=24],[4.7,w=>w.m.target=70]],
  tick(w){const m=w.m;w.stick={x:m.target!=null?Math.sign(m.target-m.x):0,y:0};}},
 {title:'Fire',text:'Tap the <b><span class="fire-side">right</span> half</b> to fire. Standing still shoots <b>straight up</b>. Walking shoots a <b>45° diagonal</b> the way you’re heading.',keys:'Keyboard: Space · hold ← or → with Space for a diagonal',dur:7,still:2.95,
  setup(w){w.m.x=36;w.tap={};w.balls.push(ball(1,'yellow',36,44,0),ball(1,'blue',126,60,0));},
  ev:[[.7,w=>{fire(w,'up');w.tag={txt:'STANDING: STRAIGHT UP',x:36,y:12,t:0};}],[2.1,w=>w.m.target=118]],
  tick(w){const m=w.m;if(w.flags.diag||!m.moving||w.t<2.3)return;const b=w.balls.find(b=>b.col==='blue'&&b.k===1);if(!b)return;
   const x0=m.x+10,y0=m.feet-21;if(b.x>x0&&Math.abs((b.x-x0)+(b.y-y0))/1.414<R[1]-1){fire(w,'diag');w.flags.diag=1;w.tag={txt:'WALKING: DIAGONAL',x:m.x+12,y:12,t:0};}}},
 {title:'Ladders & decks',text:'At the foot of a ladder <b>push up</b> to climb, then step off onto the deck. Push down to come back. Shots from a ladder go straight up.',keys:'Keyboard: ↑ or E climbs · ↓ or S comes down',dur:8.5,still:3,
  setup(w){w.m.x=24;w.deck={x0:92,x1:160,y:48};w.ladder={x:100,top:48};w.stick={x:0,y:0};w.balls.push(ball(1,'purple',138,20,14,{floor:48,minX:92}));},
  ev:[[.3,w=>w.m.target=100],[2.3,w=>w.m.climb={to:48,speed:24}],[3.75,w=>{w.m.climbing=false;w.m.target=118;}]],
  tick(w){const m=w.m;w.stick=m.climb?{x:0,y:-1}:{x:m.target!=null?Math.sign(m.target-m.x):0,y:0};
   if(w.t>4.4&&!m.cheer){if(!hunt(w,w.balls)&&!w.balls.length){m.cheer=true;m.target=null;}m.target=m.target==null?null:clamp(m.target,96,154);}}},
 {title:'Don’t get touched',text:'A bubble touch costs a heart, and you start with 3. Afterwards you blink, safe from everything, for <b>2 seconds</b>. Extra hearts come at 20,000, 100,000 and 1,000,000 points (up to 5).',dur:7,still:2.6,
  setup(w){w.m.x=50;w.hearts=3;w.balls.push(ball(2,'blue',140,26,-24));},
  tick(w){const m=w.m,b=w.balls[0];if(!b)return;
   if(!w.flags.hit){if(w.t>.6)m.target=b.x;if(touching(w,b)){w.flags.hit=w.t;m.target=null;m.hurtT=.7;m.ring=2;w.hearts=2;w.heartLost=2;w.heartT=.9;burst(w,m.x,m.feet-18,'#ff526d',10);w.badge={label:'SAFE',col:'#e8fbff',left:2,max:2};}}
   else if(w.t>w.flags.hit+2.3&&!w.flags.away){w.flags.away=1;m.target=b.x>80?18:142;}}},
 {title:'Grab the boxes',text:'Popped bubbles, broken bricks and shot gulls can drop a box. Grab it within <b>5 seconds</b> of landing. One you already have pays +500.',dur:ITEMS.length*SEG6,still:SEG6*2+1.6,
  setup(w){w.m.x=60;},
  tick(w,dt){const m=w.m,i=Math.min(ITEMS.length-1,Math.floor(w.t/SEG6));
   if(i!==w.seg){w.seg=i;w.segT0=w.t;w.strip=i;w.balls=[];w.beams=[];w.crates=[];w.flags={};w.badge=null;w.hearts=0;w.ballScale=1;
    Object.assign(m,{aura:null,boots:false,cheer:false,target:null});const kind=ITEMS[i][0];
    w.item=`<b>${ITEMS[i][1]}</b>: ${ITEMS[i][2]}`;const cx=m.x<80?m.x+26:m.x-26;
    w.crates.push({kind:kind==='gold'?'green':kind,x:cx,y:4,vy:0});
    if(kind==='gold')m.aura='blue';
    if(kind==='clock')w.balls.push(ball(1,'yellow',m.x<80?130:30,30,0));
    if(kind==='bomb')w.balls.push(ball(2,'blue',m.x<80?120:36,30,16),ball(1,'purple',80,40,-18));
    if(kind==='life')w.hearts=3;}
   const lt=w.t-w.segT0,kind=ITEMS[i][0],c=w.crates[0];
   if(c&&lt>.45)m.target=c.x;
   if(c&&c.landed&&Math.abs(c.x-m.x)<5){w.crates=[];m.target=null;w.flags.got=lt;burst(w,m.x,m.feet-16,'#fff2b0',10);
    if(kind==='shield')m.aura='blue';else if(kind==='green')m.aura='green';else if(kind==='gold'){m.aura='gold';w.balls.push(ball(0,'red',m.x+(m.x<80?24:-24),56,m.x<80?-34:34));}
    else if(kind==='speed'){m.boots=true;m.target=m.x<80?140:20;}else if(kind==='clock'){m.aura='orange';w.ballScale=.5;}
    else if(kind==='bomb'){w.flash=.25;for(let j=w.balls.length-1;j>=0;j--)if(w.balls[j].k>0)split(w,j,false);w.flags.wave=lt+1;}
    else if(kind==='life'){w.hearts=4;pop(w,m.x,m.feet-36,'+1 LIFE','#ff8aa0');}
    else if(kind==='arrows')w.flags.twin=lt;}
   if(kind==='arrows'&&w.flags.twin!=null){if(lt>w.flags.twin+.15&&!w.flags.t1){w.flags.t1=1;fire(w,'up','red');}
    if(lt>w.flags.twin+.45&&!w.flags.t2){w.flags.t2=1;w.m.fireT=0;fire(w,'up','green');}}
   if(kind==='gold'&&m.aura==='gold')for(let j=w.balls.length-1;j>=0;j--)if(touching(w,w.balls[j]))split(w,j,true);
   if(kind==='bomb'&&w.flags.wave&&lt>w.flags.wave){w.flags.wave=0;w.flash=.25;for(let j=w.balls.length-1;j>=0;j--)if(w.balls[j].k>0)split(w,j,false);}}},
 {title:'Status effects',text:'Watch the label at the top of the screen: it tells you what is affecting you and for how long.',dur:STATUS.length*SEG7,still:SEG7*2+1.3,
  setup(w){w.m.x=70;},
  tick(w){const m=w.m,i=Math.min(STATUS.length-1,Math.floor(w.t/SEG7));
   if(i!==w.seg){w.seg=i;w.segT0=w.t;w.balls=[];w.drops=[];w.gulls=[];w.flags={};w.ballScale=1;Object.assign(m,{aura:null,jam:0,splat:0,slow:0,target:null,x:70,dir:1});
    const s=STATUS[i];w.item=s[3];w.badge={label:s[0],col:s[1],left:s[2],max:s[2],keep:true};
    if(i===0){m.aura='green';w.balls.push(ball(1,'blue',140,30,-30));}
    if(i===1){m.aura='orange';w.ballScale=.5;w.balls.push(ball(2,'yellow',30,30,22));}
    if(i===2){w.badge=null;dropItem(w,'poop',70,-4);w.drops[0].vy=50;w.tap={};}
    if(i===3){w.badge=null;w.gulls.push({x:-10,y:40,base:40,vx:90,swoop:x=>Math.max(0,22-Math.abs(x-70)*.5)});}}
   const lt=w.t-w.segT0;
   if(i===2){if(lt>.9&&!w.flags.a){w.flags.a=1;fire(w,'up');}if(lt>1.5&&!w.flags.b){w.flags.b=1;fire(w,'up');}}
   if(i===3){const gl=w.gulls[0];if(gl&&!w.flags.slow&&Math.abs(gl.x-m.x)<5){w.flags.slow=1;m.slow=2;burst(w,m.x,m.feet-30,'#f4f6fb',6);w.badge={label:'SLOWED',col:'#7cc4ff',left:2,max:2,keep:true};m.target=130;}}
   if(i!==2)w.tap=null;}},
 {title:'Gulls, fruit & overtime',text:'Gulls fly in after 10 seconds: shoot one for +150. Catch fruit for +75. Dodge poop, or shoot it in the air for +1000! At 0 seconds you play on in <b>overtime</b>: quarter speed, one beam, no boosts.',dur:10,still:3.2,
  setup(w){w.m.x=44;w.gulls.push({x:-8,y:20,base:20,vx:26});},
  ev:[[.85,w=>{const gl=w.gulls[0];if(gl)dropItem(w,'fruit',gl.x,gl.y+4);}],[1.75,w=>w.m.target=60],[2.6,w=>{const gl=w.gulls[0];if(gl&&!gl.dead)dropItem(w,'poop',gl.x,gl.y+4);}],
   [6.6,w=>{w.overtime=true;w.banner={txt:'OVERTIME',t:0};w.badge={label:'TIME  0',col:'#ff6a5a'};w.balls.push(ball(1,'purple',30,24,26));w.m.target=w.m.x>80?40:120;}],[8.4,w=>w.banner=null]],
  tick(w){const m=w.m;if(w.t<1.7){const f=w.drops.find(d=>d.kind==='fruit'&&!d.dead);if(f)m.target=f.x;return;}
   const poop=w.drops.find(d=>d.kind==='poop'&&!d.dead&&!d.landed);
   if(poop&&w.t>2.6){hunt(w,[poop],FLOOR-40);return;}
   const gl=w.gulls.find(gl=>!gl.dead);if(!gl||w.t<3.3||w.t>6.5)return;
   // Get ahead of the gull, wait, and fire as it flies over.
   if(!w.flags.ahead){w.flags.ahead=1;m.target=128;}
   const lx=gl.x+gl.vx*(m.feet-gl.y)/280;if(m.target==null&&!w.beams.length&&Math.abs(lx-m.x)<2)fire(w,'up');}}];

// ---------------------------------------------------------------- UI
const DETAILS=`
<h3>Goal</h3><ul><li>Clear all ten stages by popping every bubble.</li>
<li>One hit splits a big bubble into two medium ones, a medium into two small ones, and a small into two tiny ones. Children keep the parent’s colour until the tiny tier, which is always red. Each tiny bubble pops in one hit.</li>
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
<h3>Boxes</h3><ul><li>Bubbles, broken short bricks and shot gulls can drop boxes. Grab one within 5 seconds of landing. A box that lands somewhere you can’t reach is lost.</li>
<li>Collecting a boost you already have pays 500 points. Tiny bubbles never drop boxes.</li>
<li><b>Blue shield</b>: absorbs one bubble touch, saving your heart and your boots.</li>
<li><b>Green aura</b>: 4 seconds of invincibility. No damage, no gull slows, no poop jams; it also clears a slow or jam you already have.</li>
<li><b>Gold</b>: green plus blue, collected in either order, makes gold for 4 seconds. Touching a bubble pops or splits it; its children are safe from that touch, but not from your beams. Another green during gold refills it to 4 seconds. Your blue shield is still there when gold ends.</li>
<li><b>Speed boots</b>: run 25% faster until a bubble catches you without a shield.</li>
<li><b>Twin beams</b>: two beams for the rest of the stage.</li>
<li><b>Clock</b>: all bubbles move at half speed for 3 seconds. Another clock refills it.</li>
<li><b>Bomb</b>: splits every non-tiny bubble at once, then once per second, and the PopATTACK sign flashes with each wave. Finish the tiny red ones yourself. If only tiny ones are left, it pops the one nearest you.</li>
<li><b>Heart</b>: one more life. At 5 hearts it pays 10,000 points instead. Each shot gull has a 1% chance to drop one.</li></ul>
<h3>Gulls, fruit &amp; poop</h3><ul><li>Gulls arrive after 10 seconds in every stage: at most two together in stages 1–4, four in 5–7 and five in 8–10, with at least 3 seconds between arrivals.</li>
<li>Shoot a gull for 150 points. A gull can turn a bubble back once; no other gull can turn that bubble again for 10 seconds.</li>
<li>A low-flying gull halves your running speed for 2 seconds, once per bird; after that, other gulls can’t slow you for 10 seconds.</li>
<li>Each flying gull has a 5% chance to drop fruit (+75, caught or shot) and a separate 5% chance to drop poop. Poop on your head jams your shots for 2 seconds; shoot it in the air for +1000. Drops last 5 seconds.</li></ul>
<h3>Bricks</h3><ul><li>Beams break short bricks for 50 points; each may drop one box.</li><li>Long reinforced bricks block shots from below: fire from the ground beside them.</li></ul>
<h3>Overtime</h3><ul><li>At 0 seconds you keep playing, but at quarter speed, with one beam and no boosts until the next stage. Only the poop drop remains.</li></ul>
<h3>Pause</h3><ul><li>Tap the pause button or press P, even during the countdown or Stage Clear.</li></ul>`;
const CSS=`
#help-modal.tut-modal{width:min(880px,calc(100vw - 16px));max-width:none;max-height:calc(100dvh - 16px);padding:0;overflow:hidden;background:#1c1d31;color:var(--text);border:1px solid #504672;border-radius:14px;box-shadow:0 20px 90px #050512ed}
.tut{display:flex;flex-direction:column;gap:10px;padding:14px 16px;max-height:calc(100dvh - 18px);box-sizing:border-box}
.tut-head{display:flex;align-items:center;gap:8px;min-height:34px}.tut-head .eyebrow{margin-right:auto;justify-content:start}
.tut-chip,.tut-btn{height:38px;padding:0 16px;border-radius:8px;border:1px solid #5b5480;background:#25243d;color:#f1eff8;font:700 13px Space,sans-serif;letter-spacing:.07em;white-space:nowrap;display:inline-flex;align-items:center;gap:6px}
.tut-chip{height:34px;padding:0 13px;font-size:12px}.tut-chip:hover,.tut-btn:hover{background:#2f2d4c}
.tut-btn.go{background:var(--yellow);color:#21182a;border-color:#ffe79a;box-shadow:0 3px #ab723e}.tut-btn.go:hover{background:#ffeb92}
.tut-btn:disabled{opacity:.35;cursor:default}
#tut-x{position:static;width:34px;height:34px;flex:none}
.tut-body{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-height:0;flex:1 1 auto}
.tut-modal canvas.tut-stage{position:relative;inset:auto;display:block;width:100%;height:auto;aspect-ratio:16/9;max-height:calc(100dvh - 250px);object-fit:contain;image-rendering:pixelated;background:#0b0f26;border:1px solid #3a3560;border-radius:10px;cursor:pointer;box-sizing:border-box}
.tut-copy{min-height:0;overflow:auto}
.tut-copy h2{margin:0 0 6px;font:900 clamp(26px,3.6vw,38px)/1 Barlow,Impact,sans-serif;color:var(--yellow)}
.tut-copy p{margin:0 0 7px;font:500 14px/1.45 Space,sans-serif;color:#d6d2e8}.tut-copy b{color:#fff}
#tut-item{color:#fff;background:#25243d;border-left:3px solid var(--yellow);padding:6px 10px;border-radius:4px}#tut-item:empty{display:none}
.tut-keys{color:var(--muted)!important;font-size:12px!important}.tut-keys:empty{display:none}
.tut-more{background:none;border:0;padding:0;color:var(--purple);font:600 13px Space,sans-serif;text-decoration:underline;text-underline-offset:3px}
.tut-foot{display:flex;align-items:center;gap:10px}
.tut-dots{display:flex;gap:6px;margin:0 auto;flex-wrap:wrap;justify-content:center}
.tut-dot{width:24px;height:10px;border-radius:5px;border:0;padding:0;background:#3a3858;position:relative;overflow:hidden}
.tut-dot.done{background:#8d7d45}.tut-dot.on{background:#565078}.tut-dot i{position:absolute;inset:0 auto 0 0;width:var(--p,0%);background:var(--yellow)}
.tut-details{overflow:auto;min-height:0;flex:1 1 auto;padding-right:8px;font:14px/1.5 Space,sans-serif;color:#d6d2e8;max-height:calc(100dvh - 150px)}
.tut-details h3{font:900 22px/1.1 Barlow,Impact,sans-serif;color:var(--yellow);margin:14px 0 4px}.tut-details h3:first-child{margin-top:0}
.tut-details ul{margin:0;padding-left:18px}.tut-details li{margin:4px 0}.tut-details b{color:#fff}
.tut-modal [hidden]{display:none!important}
@media (orientation:landscape) and (max-height:600px){
 .tut{padding:10px 12px;gap:8px}.tut-body{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);align-items:start}
 .tut-modal canvas.tut-stage{max-height:calc(100dvh - 118px)}.tut-copy{max-height:calc(100dvh - 118px)}.tut-copy p{font-size:13px;line-height:1.4}.tut-copy h2{font-size:28px}
 .tut-details{max-height:calc(100dvh - 118px)}}
@media (max-width:520px){.tut{padding:12px}.tut-btn{padding:0 12px}.tut-dot{width:16px}.tut-head .eyebrow{font-size:9px;letter-spacing:.18em}}`;
// Options -> reverse controls swaps the halves (game.js owns reverseControls).
function reversed(){try{return !!reverseControls;}catch(e){return false;}}
function sides(root){const r=reversed();for(const e of root.querySelectorAll('.move-side'))e.textContent=r?'right':'left';for(const e of root.querySelectorAll('.fire-side'))e.textContent=r?'left':'right';}
let built=false,els={},mode=null,onDone=null,idx=0,w=null,acc=0,last=0,raf=0,auto=false,details=false;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let motion=null;
function motionOn(){if(motion===null){motion=!reduce.matches;try{if(localStorage.getItem('popattack.tutorialMotion')==='on')motion=true;}catch(e){}}return motion;}
function build(){if(built)return;built=true;
 const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
 modal.classList.add('tut-modal');modal.setAttribute('aria-labelledby','tut-title');
 modal.innerHTML=`<div class="tut"><div class="tut-head"><div class="eyebrow"><i></i> HOW TO PLAY <span id="tut-count"></span></div>
 <button class="tut-chip" id="tut-motion" hidden>▶ Play animations</button><button class="tut-chip" id="tut-skip">SKIP ▶▶</button>
 <button class="icon-btn" id="tut-x" aria-label="Close how to play"><svg><use href="#i-close"/></svg></button></div>
 <div class="tut-body" id="tut-body"><canvas class="tut-stage" id="tut-stage" width="640" height="360" aria-hidden="true"></canvas>
 <div class="tut-copy" aria-live="polite"><h2 id="tut-title"></h2><p id="tut-text"></p><p id="tut-item"></p><p class="tut-keys" id="tut-keys"></p><button class="tut-more" id="tut-more">All the details</button></div>
 <div class="tut-details" id="tut-details" hidden>${DETAILS}</div></div>
 <div class="tut-foot"><button class="tut-btn" id="tut-back">◀ Back</button><div class="tut-dots" id="tut-dots"></div><button class="tut-btn go" id="tut-next">Next ▶</button></div></div>`;
 for(const id of['count','motion','skip','x','body','stage','title','text','item','keys','more','details','back','dots','next'])els[id]=$('tut-'+id);
 cv=els.stage;g=cv.getContext('2d');
 SCENES.forEach((s,i)=>{const d=document.createElement('button');d.className='tut-dot';d.setAttribute('aria-label',`Step ${i+1}: ${s.title}`);d.innerHTML='<i></i>';d.onclick=()=>{auto=false;show(i);};els.dots.append(d);});
 els.next.onclick=()=>{if(details){setDetails(false);return;}if(idx<SCENES.length-1){show(idx+1);}else finish();};
 els.back.onclick=()=>{if(details){setDetails(false);return;}if(idx>0)show(idx-1);};
 els.skip.onclick=finish;els.x.onclick=finish;
 els.more.onclick=()=>setDetails(true);
 els.motion.onclick=()=>{motion=true;try{localStorage.setItem('popattack.tutorialMotion','on');}catch(e){}els.motion.hidden=true;show(idx);};
 cv.onclick=()=>{if(idx<SCENES.length-1)show(idx+1);else show(idx);};
 modal.addEventListener('close',done);
 modal.addEventListener('click',e=>{if(e.target===modal&&mode==='manual')finish();});
 modal.addEventListener('keydown',e=>{if(e.target.tagName==='BUTTON'&&(e.code==='Enter'||e.code==='Space'))return;
  if(e.code==='ArrowRight'||e.code==='KeyD'){e.preventDefault();els.next.click();}else if(e.code==='ArrowLeft'||e.code==='KeyA'){e.preventDefault();els.back.click();}
  else if(e.code==='Enter'){e.preventDefault();els.next.click();}});}
function setDetails(on){details=on;els.details.hidden=!on;els.stage.hidden=on;els.body.querySelector('.tut-copy').hidden=on;els.body.style.gridTemplateColumns=on?'minmax(0,1fr)':'';
 els.dots.style.visibility=on?'hidden':'';els.back.textContent=on?'◀ Back to tutorial':'◀ Back';els.back.disabled=!on&&idx===0;
 els.next.textContent=on?(mode==='start'?'LET’S POP!':'GOT IT'):nextLabel();if(on){sides(els.details);els.next.onclick=finish;els.details.scrollTop=0;els.count.textContent='· ALL THE DETAILS';}
 else{els.next.onclick=()=>{if(idx<SCENES.length-1)show(idx+1);else finish();};show(idx);}}
function nextLabel(){return idx<SCENES.length-1?'Next ▶':mode==='start'?'LET’S POP! ▶':'GOT IT';}
function show(i){idx=clamp(i,0,SCENES.length-1);const sc=SCENES[idx];w=world();sc.setup(w);acc=0;
 els.title.textContent=sc.title;els.text.innerHTML=sc.text;sides(els.text);els.keys.textContent=sc.keys||'';els.item.innerHTML='';shownItem='';
 els.count.textContent=`· ${idx+1}/${SCENES.length}`;els.back.disabled=idx===0;els.next.textContent=nextLabel();els.next.classList.toggle('go',true);
 [...els.dots.children].forEach((d,j)=>{d.classList.toggle('on',j===idx);d.classList.toggle('done',j<idx);d.style.setProperty('--p',j<idx?'100%':'0%');d.setAttribute('aria-current',j===idx?'step':'false');});
 if(!motionOn()){while(w.t<sc.still)step(w,sc,DT);render(w,sc);syncItem();}else render(w,sc);}
let shownItem='';
function syncItem(){if(w&&shownItem!==w.item){shownItem=w.item;els.item.innerHTML=w.item;}}
function loop(now){raf=requestAnimationFrame(loop);const dt=Math.min(.1,(now-last)/1000);last=now;if(details||!motionOn()||!w)return;
 const sc=SCENES[idx];acc+=dt;let n=0;while(acc>=DT&&n++<8){acc-=DT;step(w,sc,DT);}if(acc>DT)acc=0;render(w,sc);syncItem();
 const dot=els.dots.children[idx];if(dot)dot.style.setProperty('--p',Math.min(100,w.t/sc.dur*100).toFixed(1)+'%');
 if(w.t>=sc.dur+.4){if(auto&&idx<SCENES.length-1)show(idx+1);else show(idx);}}
function open(kind,cb){build();motion=null;mode=kind;onDone=typeof cb==='function'?cb:null;auto=kind==='start';details=false;
 els.skip.hidden=kind!=='start';els.x.hidden=kind==='start';els.motion.hidden=motionOn();
 setDetails(false);show(0);
 if(typeof modal.showModal==='function'){if(!modal.open)modal.showModal();}else modal.setAttribute('open','');
 els.next.focus({preventScroll:true});cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(loop);}
function finish(){if(typeof modal.close==='function'){if(modal.open)modal.close();}else modal.removeAttribute('open');done();}
function done(){cancelAnimationFrame(raf);raf=0;const cb=onDone;onDone=null;mode=null;if(cb)cb();}
// Automated browsers (the regression suite) start straight away unless the
// page is opened with ?tutorial; people always see the tutorial.
function wanted(){return !(navigator.webdriver&&!/[?&]tutorial\b/.test(location.search));}
window.PopTutorial={open,finish,wanted,scenes:SCENES,_debug:{world:()=>w,step:(n)=>{for(let i=0;i<n;i++)step(w,SCENES[idx],DT);render(w,SCENES[idx]);syncItem();},show:i=>show(i)}};
})();
