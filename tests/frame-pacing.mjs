// Same scene/settings on both builds. Report intervals between actual game
// paints, not between browser callbacks (they differ on high-refresh panels).
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'[]')});
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080}});
 await p.addInitScript(()=>{let seed=2026;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
 await p.goto(pathToFileURL(resolve(process.argv[2]||'Pop-Panic.html')).href);await p.click('#primary');
 console.log(await p.evaluate(async()=>{
   stage=9;loadStage();advanceCountdown(3);shield=true;player.x=W*.80;time=100;pupWait=100;
   balls=Array.from({length:24},(_,i)=>newBall(50+(i*53)%(W*.39),75+i*5,i%4,0,i%5));
   const paint=draw,gaps=[],cost=[];let last=0,frame=0;
   await new Promise(done=>{draw=()=>{
     held.left.clear();held.right.clear();held[(frame%120)<60?'left':'right'].add('bench');if(frame%31===0)fire();
     const t=performance.now();paint();if(frame>=90){gaps.push(t-last);cost.push(performance.now()-t);}last=t;
     if(++frame===690){draw=paint;releaseAll();done();}
   };});
   if(mode!=='playing'||lowGraphics||Sculpt.unavailable())throw Error('inactive full-quality benchmark');
   const ms=gaps.reduce((a,b)=>a+b,0),q=(v,n)=>+v[Math.ceil(v.length*n)-1].toFixed(2);
   gaps.sort((a,b)=>a-b);cost.sort((a,b)=>a-b);
   return {resolution:[canvas.width,canvas.height],fps:+(1000*gaps.length/ms).toFixed(2),p95Interval:q(gaps,.95),p99Interval:q(gaps,.99),over25ms:gaps.filter(n=>n>25).length,drawCpuP95:q(cost,.95)};
 }));
}finally{await browser.close();}
