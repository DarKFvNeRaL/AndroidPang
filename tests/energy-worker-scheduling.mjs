// Deterministic tests for the worker controller's coalescing, pose isolation,
// stale-light guard, and cleanup. No timing or GPU performance is assumed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

let now=0,instance;
class FakeWorker {
 constructor(){instance=this;this.sent=[];}
 postMessage(message){this.sent.push(message);}
 terminate(){this.terminated=true;}
 emit(message){this.onmessage({data:message});}
 take(type){const i=this.sent.findIndex(m=>m.type===type);assert.ok(i>=0,`missing ${type} message`);return this.sent.splice(i,1)[0];}
}
const bitmap=label=>({label,closed:0,close(){this.closed++;}});
const context=vm.createContext({Worker:FakeWorker,Blob:class {},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},
 performance:{now:()=>now},setTimeout,clearTimeout,createImageBitmap:async()=>bitmap('atlas'),energySoftwareWorker(){},
 energyMeta:{states:{idle:{crop:[0,0,1,1],mapCell:[1,1]},walk:{crop:[0,0,1,1],mapCell:[1,1]},
                     shoot:{crop:[0,0,1,1],mapCell:[1,1]}}}});
vm.runInContext(readFileSync(new URL('../web/energy-software.js',import.meta.url),'utf8')+'\nglobalThis.make=makeEnergySoftwareRenderer;',context);
const failures=[],renderer=context.make(reason=>failures.push(reason));
instance.emit({type:'ready'});
const images=[{},{},{}],sky=[1,1,1],point=[.5,.2];
const request=(name,sun=[0,.5,.9])=>renderer.render(name,0,0,images,sun,sky,point,0);
const register=async name=>{
 await new Promise(resolve=>setImmediate(resolve));
 const msg=instance.take('register');assert.equal(msg.name,name);
 instance.emit({type:'registered',name,generation:msg.generation});
};
const frame=(message,value)=>instance.emit({type:'frame',name:message.name,frame:message.frame,
  id:message.id,key:message.key,bitmap:value,stats:{}});

assert.equal(request('idle'),null);
await register('idle');
let message=instance.take('render');const first=bitmap('first');frame(message,first);
assert.equal(request('idle'),first,'identical input reuses its lit result');
now=10;const sunB=[.9,.5,.9];
assert.equal(request('idle',sunB),first,'a fresh same-pose result can bridge a pending update');
message=instance.take('render');now=200;
assert.equal(request('idle',sunB),null,'an old matching frame must not retain different sunlight indefinitely');
const second=bitmap('second');frame(message,second);
assert.equal(request('idle',sunB),second);

// A late walking result must never replace a newly requested shooting pose.
assert.equal(request('walk'),null);await register('walk');const walking=instance.take('render');
assert.equal(request('shoot'),null);const stale=bitmap('stale walk');frame(walking,stale);
assert.equal(stale.closed,1,'discard a completed bitmap for an obsolete pose');
await register('shoot');const shooting=instance.take('render');
assert.equal(request('idle',sunB),second,'an exact cached idle result can be revisited');
now=500;assert.equal(request('idle',[-.9,.5,.9]),null,'cached pose is invalid after lighting changes');
const staleShoot=bitmap('stale shoot');frame(shooting,staleShoot);
assert.equal(staleShoot.closed,1);
message=instance.take('render');const third=bitmap('third');frame(message,third);
assert.equal(request('idle',[-.9,.5,.9]),third);
assert.ok(renderer.info().bitmapEntries<=3);
assert.ok(renderer.info().retiredEntries<=2);
instance.onerror({message:'worker blocked',preventDefault(){}});
assert.deepEqual(failures,['worker blocked']);assert.equal(instance.terminated,true);
assert.equal(second.closed,1);assert.equal(third.closed,1);
assert.equal(renderer.render('idle',0,0,images,sunB,sky,point,0),null,'failure falls back instead of returning a disposed bitmap');

// A stage transition may request the same pose in a different sky before the
// previous bitmap is 100 ms old. Do not flash the old stage's colors.
now=1000;const stageRenderer=context.make(()=>{});instance.emit({type:'ready'});
const stageRequest=currentSky=>stageRenderer.render('idle',0,0,images,sunB,currentSky,point,0);
assert.equal(stageRequest(sky),null);await register('idle');
message=instance.take('render');const oldStage=bitmap('old stage');frame(message,oldStage);
assert.equal(stageRequest(sky),oldStage);
const nextSky=[.8,.9,1];now++;
assert.equal(stageRequest(nextSky),null,'a fresh old-stage bitmap must not bridge a different sky');
message=instance.take('render');const newStage=bitmap('new stage');frame(message,newStage);
assert.equal(stageRequest(nextSky),newStage);
instance.onerror({message:'done',preventDefault(){}});
assert.equal(oldStage.closed,1);assert.equal(newStage.closed,1);
console.log('PASS: coalescing, pose isolation, stage/lighting guards, bounded bitmaps and failure cleanup');
