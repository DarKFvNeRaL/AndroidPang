import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const chrome=process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome';
const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:3004/?map',{waitUntil:'load'});
 await page.waitForFunction(()=>typeof moveMercuryStone==='function');
 const result=await page.evaluate(()=>{
  setWorld(0);stage=0;loadStage();
  const close=(a,b)=>Math.abs(a-b)<.02;
  const asset=mercuryStoneArt.naturalWidth;
  let b=newBall(150,120,3,1,1),s0=Math.hypot(b.dx,b.dy),a0=b.hexAngle;
  moveMercuryStone(b,.25,[]);
  const straight=close(b.x,150+138*.8*.25)&&close(b.y,120-138*.6*.25)&&close(Math.hypot(b.dx,b.dy),s0)&&b.hexAngle!==a0;
  b=newBall(150,100,3,1,1);b.dx=200;b.dy=0;const wall={left:230,right:240,top:0,bottom:300};moveMercuryStone(b,.5,[wall]);
  const reflect=b.dx<0&&close(Math.hypot(b.dx,b.dy),200)&&!hexBoxOverlap(b,wall);
  const rayStone={x:100,y:100,r:20,hexAngle:0};
  const ray=hexBeamDistance({x:40,y:100,dx:1,dy:0,length:100},rayStone);
  const hit=hexBoxOverlap(rayStone,{left:95,right:105,top:95,bottom:105});
  const miss=!hexBoxOverlap(rayStone,{left:118,right:120,top:118,bottom:120});
  const angles=[];for(let k=0;k<4;k++)for(const angle of [0,.18,.53,1.2,2.7]){
   const q=newBall(160,120,k,1,1);q.hexAngle=angle;
   const v=hexVertices(q),rayHit=hexBeamDistance({x:q.x-2*q.r,y:q.y,dx:1,dy:0,length:4*q.r},q);
   angles.push(v.length===6&&rayHit!==null&&hexBoxOverlap(q,{left:q.x-1,right:q.x+1,top:q.y-1,bottom:q.y+1}));
  }
  const auraStone=newBall(player.x,player.feet-38,1,1,1);const goldContact=touchesGoldAura(auraStone),heroContact=touchesHero(auraStone);
  const sameA=newBall(300,100,2,1,1),sameB=newBall(300,100,2,-1,1);moveMercuryStone(sameA,.1,[]);moveMercuryStone(sameB,.1,[]);const passThrough=sameA.x>300&&sameB.x<300;
  const splitTest=[];for(let k=0;k<4;k++){
   const x=newBall(500,100,k,1,0);balls=[x];pop(0,true);splitTest.push({k,count:balls.length,tiers:balls.map(q=>q.k),dx:balls.map(q=>q.dx),dy:balls.map(q=>q.dy)});
  }
  const stages=[];for(let i=0;i<10;i++){stage=i;loadStage();const so=mercurySolids();for(let n=0;n<60;n++)for(const x of balls)moveMercuryStone(x,1/60*stagesDummy(),so);stages.push(balls.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)&&Math.hypot(x.dx,x.dy)>0));}
  function stagesDummy(){return 1;}
  setWorld(2);const earth=newBall(300,100,3,1,1);const dy=earth.dy;moveBall(earth,.1);const earthGravity=earth.dy>dy;
  return {asset,straight,reflect,ray,hit,miss,angles,goldContact,heroContact,passThrough,splitTest,stages,earthGravity};
 });
 assert(result.asset>0,'stone art should load');assert(result.straight,'straight travel and spin');assert(result.reflect,'ricochet with preserved speed');assert(result.ray>40&&result.ray<45);assert(result.hit&&result.miss);assert(result.angles.every(Boolean));assert(result.goldContact&&result.heroContact);assert(result.passThrough);assert(result.earthGravity);
 for(const s of result.splitTest){assert.equal(s.count,s.k?2:0);if(s.k){assert(s.tiers.every(k=>k===s.k-1));assert(s.dx[0]<0&&s.dx[1]>0);assert(s.dy.every(y=>y<0));}}
 assert(result.stages.every(Boolean));assert.deepEqual(errors,[]);console.log('PASS Mercury art, spin, straight travel, surface ricochet, outline contacts, splits, all stage starts, Earth gravity.');
}finally{await browser.close();}
