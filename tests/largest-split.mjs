// First real largest-ball pop with sound, a new best and a first-drop crate.
// Count cold work between impact and first paint; CPU time is not handset FPS.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'[]')});
try{for(const low of [false,true]){
 const p=await browser.newPage({viewport:{width:1920,height:1080}});
 await p.addInitScript(low=>localStorage.setItem('pop-panic-low',low?'on':'off'),low);
 await p.goto(pathToFileURL(resolve(process.argv[2]||'Pop-Attack.html')).href);
 await p.evaluate(()=>{planDrops=()=>new Map([[1,'shield']]);});
 await p.click('#primary');await p.waitForFunction(()=>mode==='playing');
 const result=await p.evaluate(()=>{
   let saves=0;const set=Storage.prototype.setItem,hadCue=sampleCache.has('balloon'),hadCrate=crates.has('shield');
   Storage.prototype.setItem=function(k,v){if(k==='pop-panic-best')saves++;return set.call(this,k,v);};
   try{const before=performance.now();pop(0);draw();const cpuMs=performance.now()-before;
     return {hadCue,hadCrate,saves,cpuMs,score,best,children:balls.map(b=>b.k),drop:pickups[0]?.kind,pops:pops.length,played:lastCue.has('balloon')};
   }finally{Storage.prototype.setItem=set;}
 });console.log({low,...result});assert.deepEqual(result.children,[2,2]);assert.equal(result.drop,'shield');assert.equal(result.pops,low?0:1);assert.equal(result.score,80);assert.equal(result.best,80);assert.ok(result.played);
 if(!process.env.BASELINE){assert.ok(result.hadCue&&result.hadCrate);assert.equal(result.saves,0);}
 await p.waitForFunction(()=>localStorage.getItem('pop-panic-best')==='80');await p.close();
}}finally{await browser.close();}
