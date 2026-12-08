// Exercise the actual scheduler with deterministic display timestamps (tweak4:
// both graphics modes keep the 60 FPS deadline, never above the display). This is
// a cadence test, not a measure of GPU/phone performance or guaranteed FPS.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../web/game.js',import.meta.url),'utf8');
const start=source.indexOf('const frameInterval=1000/60;');
const end=source.indexOf('const fpsSwitch=',start);
assert.ok(start>=0&&end>start,'scheduler was found');
const context=vm.createContext({lowGraphics:true});
vm.runInContext(source.slice(start,end)+`
 globalThis.sample=(timestamps)=>{
   nextRender=previousRefresh=refreshPeriod=null;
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
// tweak6: real phones jitter by +-1-2 ms. tweak4/5 skipped ~17% of 60 Hz
// refreshes under that (50 FPS, 33 ms holds). 60 Hz must paint every refresh;
// faster panels must average 60 and never hold a frame one refresh longer
// than their natural 60 FPS pattern (120 Hz: 2 refreshes; 90: 1-2; 144: 2-3).
let seed=7;const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
for(const [hz,jit] of [[59.94,1],[60,1],[60,2],[60,3],[120,1],[120,2],[90,2],[144,2]]){
 const times=Array.from({length:Math.round(hz*30)},(_,i)=>i*1000/hz+(rnd()*2-1)*jit),paint=sample(times);
 const gaps=paint.slice(1).map((t,i)=>t-paint[i]),worst=Math.max(...gaps),fps=paint.length/30;
 if(hz<61)assert.equal(paint.length,times.length,`${hz} Hz +-${jit} ms jitter must not skip a refresh`);
 else{assert.ok(Math.abs(fps-60)<.5,`${hz} Hz +-${jit} ms must average ~60, got ${fps}`);
   assert.ok(worst<(Math.ceil(hz/60)+1)*1000/hz-jit,`${hz} Hz +-${jit} ms held a frame for ${worst.toFixed(1)} ms`);}
 console.log(`${hz} Hz +-${jit} ms jitter => ${fps.toFixed(2)} FPS, worst gap ${worst.toFixed(1)} ms`);
}
// After a long background/stall, do not issue a burst of catch-up paints.
const afterStall=[0,1000/120,2000/120,3000/120,10000,10000+1000/120,10000+2000/120];
assert.deepEqual(sample(afterStall),[0,2000/120,10000,10000+2000/120]);
// tweak4 (user): full graphics is capped at 60 FPS too (opt1 followed the
// refresh rate, which felt choppy at 120 Hz), and never paints above the display.
context.lowGraphics=false;
for(const hz of [50,60,90,120,144]){
 const times=Array.from({length:hz*10},(_,i)=>i*1000/hz),fps=sample(times).length/10;
 if(hz<61)assert.equal(fps*10,times.length,`full graphics paints every ${hz} Hz refresh`);
 else assert.ok(Math.abs(fps-60)<.2,`full graphics at ${hz} Hz must be capped at ~60, got ${fps}`);
}
context.lowGraphics=true;
console.log('PASS: 60 FPS cap in both graphics modes, jitter and stall recovery');
