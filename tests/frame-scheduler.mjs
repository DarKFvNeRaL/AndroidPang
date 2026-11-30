// Exercise the actual scheduler with deterministic display timestamps. This is
// a cadence test, not a measure of GPU/phone performance or guaranteed FPS.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../web/game.js',import.meta.url),'utf8');
const start=source.indexOf('const frameInterval=1000/60;');
const end=source.indexOf('const fpsSwitch=',start);
assert.ok(start>=0&&end>start,'scheduler was found');
const context=vm.createContext({});
vm.runInContext(source.slice(start,end)+`
 globalThis.sample=(timestamps)=>{
   nextRender=previousRefresh=null;
   return timestamps.filter(renderDue);
 };
`,context);
const sample=times=>Array.from(context.sample(times));
for(const hz of [59.94,60,60.02,72,90,120,144,165,240]){
 const seconds=60,count=Math.ceil(hz*seconds);
 const times=Array.from({length:count},(_,i)=>i*1000/hz),paint=sample(times);
 const fps=paint.length/seconds;
 if(hz<61)assert.equal(paint.length,times.length,`${hz} Hz should not drop a near-60 Hz refresh`);
 else assert.ok(Math.abs(fps-60)<.04,`${hz} Hz must average ~60, got ${fps}`);
 const gaps=paint.slice(1).map((t,i)=>t-paint[i]);
 if(hz===120)assert.ok(gaps.every(g=>Math.abs(g-1000/60)<.01),'120 Hz has even 60 Hz cadence');
 if(hz===144)assert.ok(gaps.every(g=>Math.abs(g-2000/144)<.01||Math.abs(g-3000/144)<.01),
   '144 Hz uses two- and three-refresh gaps, not 72 FPS');
 console.log(`${hz} Hz => ${fps.toFixed(3)} scheduled FPS`);
}
// Typical sub-ms vsync jitter must not accidentally halve a 60 Hz display.
const jitter=Array.from({length:6000},(_,i)=>i*1000/60+.12*Math.sin(i*.9));
assert.equal(sample(jitter).length,jitter.length,'60 Hz jitter must not skip');
// After a long background/stall, do not issue a burst of catch-up paints.
const afterStall=[0,1000/120,2000/120,3000/120,10000,10000+1000/120,10000+2000/120];
assert.deepEqual(sample(afterStall),[0,2000/120,10000,10000+2000/120]);
console.log('PASS: scheduler cadence, jitter and stall recovery');
