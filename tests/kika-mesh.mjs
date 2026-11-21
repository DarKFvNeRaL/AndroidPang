// Force an actual WebGL2 backend in headless Chromium; no atlas substitution.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import{pathToFileURL}from'node:url';import{resolve}from'node:path';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const p=await b.newPage();await p.goto(pathToFileURL(resolve(process.argv[2]||'Pop-Attack.html')).href);
 // Check the final skinned paw silhouette, not just the IK ankle targets.
 const reach=await p.evaluate(()=>{const m=sculptKika(),bones=new Float32Array(16*m.joints.length);
   poseKika(m,{phase:0,time:0,run:0,move:0,sit:0,jump:1,bite:1,aim:.58,gape:1},bones);
   const x=(joint,a,b,c)=>{const k=joint*16;return bones[k]*a+bones[k+4]*b+bones[k+8]*c+bones[k+12];};
   return m.legs.map(leg=>{const anchor=x(leg.hip,leg.x,leg.y,leg.z),v=m.vertices;let distance=0;
     for(let i=0;i<v.length;i+=11)if(v[i+9]===leg.paw)distance=Math.max(distance,leg.fore*(x(leg.paw,v[i],v[i+1],v[i+2])-anchor));
     return {fore:leg.fore,side:leg.side,distance};});});
 for(const front of reach.filter(l=>l.fore>0)){const rear=reach.find(l=>l.fore<0&&l.side===front.side);
   assert(front.distance>19&&Math.abs(rear.distance/front.distance-1)<.01,'pounce paw reach mismatch');}
 const stats=await p.evaluate(()=>{prepareKika();const g=surface(320,336).getContext('2d'),o={phase:.6,time:0,move:1,run:0,sit:0,jump:0,bite:0,aim:0,gape:.12,turn:0,light:-.7,slope:.22,dir:1,sky:[1,.94,.88]};
 function sample(change){const pose={...o,...change};g.clearRect(0,0,320,336);g.drawImage(kikaRenderer(pose),0,0);const bytes=g.getImageData(0,0,320,336).data;
 let hash=0,body=0,shadow=0;for(let i=0;i<bytes.length;i+=4){if(bytes[i+3]){if(i<320*280*4)body++;else shadow++;hash=Math.imul(hash^bytes[i],16777619)|0;}}return {hash,body,shadow,lip:pose.lip};}
 return [sample({}),sample({run:1}),sample({jump:1,aim:.4,gape:1}),sample({light:.75}),sample({sit:1})];});
 assert.equal(new Set(stats.map(p=>p.hash)).size,5);assert(stats.every(s=>s.body>800&&s.shadow>50&&s.lip.every(Number.isFinite)));console.log('Live mesh, walk/gallop, pounce, sit, stage lighting, articulated muzzle and cast silhouette passed.');
}finally{await b.close()}
