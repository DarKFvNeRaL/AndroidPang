/* Keep a full-resolution lit sprite moving on software WebGL renderers without
   blocking the game thread on a WebGL-to-Canvas2D readback. The worker produces
   immutable ImageBitmaps; at most one render is in flight and only the newest
   requested pose waits behind it. Gameplay never waits for a lighting result. */
'use strict';
function makeEnergySoftwareRenderer(onFailure){
 const url=URL.createObjectURL(new Blob(['('+energySoftwareWorker.toString()+')();'],{type:'text/javascript'}));
 let worker;
 try{worker=new Worker(url);}catch(e){URL.revokeObjectURL(url);throw e;}
 let running=true,ready=false,busy=false,latest=null,lastKey='',lastSent=0,requested=0,completed=0,produced=0,accepted=0;
 let currentName='',sourceGeneration=0,warmId=0,workerStats={};
 const records=new Map(),warmWaiters=new Map(),bitmaps=new Map(),retired=[];
 const handshake=setTimeout(()=>fail('lighting worker did not start'),8000);
 function fail(reason){
   if(!running)return;running=false;clearTimeout(handshake);URL.revokeObjectURL(url);worker.terminate();
   for(const item of bitmaps.values())item.bitmap.close();bitmaps.clear();
   for(const bitmap of retired)bitmap.close();retired.length=0;
   for(const record of records.values())record.resolve(false);records.clear();
   for(const resolve of warmWaiters.values())resolve(false);warmWaiters.clear();
   onFailure(String(reason));
 }
 function send(message,transfer){
   if(!running)return false;
   try{worker.postMessage(message,transfer||[]);return true;}
   catch(e){fail(e?.message||e);return false;}
 }
 function ensure(name,images){
   if(!running)return Promise.resolve(false);
   const old=records.get(name);if(old)return old.promise;
   let resolve;const record={generation:++sourceGeneration,status:'loading',
     promise:new Promise(r=>{resolve=r;}),resolve:value=>resolve(value)};
   records.set(name,record);
   (async()=>{
     const bitmaps=[];
     try{
       // Keep at most one state's three temporary ImageBitmaps here, and close
       // them if a restricted origin or a worker failure interrupts transfer.
       for(const image of images)bitmaps.push(await createImageBitmap(image));
       if(!running||records.get(name)!==record){for(const image of bitmaps)image.close();record.resolve(false);return;}
       record.status='registering';
       const state=energyMeta.states[name];
       if(!send({type:'register',name,generation:record.generation,
                 state:{crop:state.crop,mapCell:state.mapCell,columns:state.columns||4,
                        scale:state.scale||1},images:bitmaps},bitmaps))
         for(const image of bitmaps)image.close();
     }catch(e){for(const image of bitmaps)image.close();fail(e?.message||e);}
   })();
   return record.promise;
 }
 function dispatch(){
   if(!running||!ready||busy||!latest||latest.id===lastSent)return;
   const record=records.get(latest.name);
   if(!record||record.status!=='ready'){ensure(latest.name,latest.images);return;}
   busy=true;lastSent=latest.id;
   const {id,name,frame,fraction,sun,sky,point,energy,tint,key}=latest;
   send({type:'render',id,name,frame,fraction,sun,sky,point,energy,tint,key});
 }
 worker.onmessage=({data:m})=>{
   if(!running){m.bitmap?.close();return;}
   if(m.type==='ready'){
     ready=true;clearTimeout(handshake);URL.revokeObjectURL(url);dispatch();
   }else if(m.type==='registered'){
     const record=records.get(m.name);
     if(record&&record.generation===m.generation){record.status='ready';record.resolve(true);dispatch();}
   }else if(m.type==='evicted'){
     const record=records.get(m.name);
     if(record&&record.generation===m.generation){records.delete(m.name);if(latest?.name===m.name)ensure(m.name,latest.images);}
   }else if(m.type==='warmed'){
     workerStats=m.stats;const resolve=warmWaiters.get(m.id);if(resolve){warmWaiters.delete(m.id);resolve(m.ok);}
   }else if(m.type==='missing'){
     busy=false;lastSent=0;records.delete(m.name);
     if(latest?.name===m.name)ensure(m.name,latest.images);dispatch();
   }else if(m.type==='frame'){
     completed=Math.max(completed,m.id);produced++;workerStats=m.stats;busy=false;
     // Never paint a stale view from another pose after a rapid direction or
     // attack change. Within one pose the most recent finished frame is used.
     if(latest?.name===m.name){
       // Keep one recent result per pose. A still transition key can then be
       // reused without an unlit flash when the route revisits it. Retire old
       // bitmaps after two further results so recorded canvas draws can finish.
       const old=bitmaps.get(m.name);if(old)retired.push(old.bitmap);
       // Sky color changes with the stage. A fresh result from the previous
       // stage must not briefly replace the new stage's lighting.
       const skyParts=m.key.split('/');
       bitmaps.set(m.name,{bitmap:m.bitmap,frame:m.frame,key:m.key,
         sky0:+skyParts[6],sky1:+skyParts[7],sky2:+skyParts[8],time:performance.now()});
       while(retired.length>2)retired.shift().close();
       currentName=m.name;accepted++;
     }else m.bitmap.close();
     dispatch();
   }else if(m.type==='error')fail(m.message||'lighting worker failed');
 };
 worker.onerror=event=>{event.preventDefault();fail(event.message||'lighting worker failed');};
 worker.onmessageerror=()=>fail('lighting worker message could not be decoded');
 const lastRenderParams=new Float64Array(16).fill(NaN);let lastRenderName='',lastRenderFrame=-1;
 function render(name,frame,fraction,images,sun,sky,point,energy,tint=[[.95,.22,.10],[1.0,.52,.30]]){
   if(!running)return null;
   // Allocation-free change detection on the per-frame path; the joined key
   // string is only rebuilt when an input actually changed.
   const p=lastRenderParams,[glow,glint]=tint;
   let same=name===lastRenderName&&frame===lastRenderFrame&&p[0]===fraction&&p[13]===energy&&p[14]===point[0]&&p[15]===point[1];
   for(let i=0;same&&i<3;i++)same=p[1+i]===sun[i]&&p[4+i]===sky[i]&&p[7+i]===glow[i]&&p[10+i]===glint[i];
   if(!same){
     lastRenderName=name;lastRenderFrame=frame;
     p[0]=fraction;p[13]=energy;p[14]=point[0];p[15]=point[1];
     for(let i=0;i<3;i++){p[1+i]=sun[i];p[4+i]=sky[i];p[7+i]=glow[i];p[10+i]=glint[i];}
     const key=[name,frame,fraction,...sun,...sky,...point,energy,...glow,...glint].join('/');
     // Snapshot the light vectors: callers reuse mutable scratch arrays
     // between frames, and this job may not be posted until a later frame.
     if(key!==lastKey){lastKey=key;latest={id:++requested,name,frame,fraction,images,
       sun:[...sun],sky:[...sky],point:[...point],energy,tint,key};}
   }
   const key=lastKey;
   dispatch();const hit=bitmaps.get(name);
   // A cached pose can be reused exactly, or briefly while an updated result
   // is in flight, but never bridge different stage skies. Matching the source
   // frame alone is not enough: sunlight, blue light and flow may have changed.
   return hit&&(hit.key===key||(hit.sky0===sky[0]&&hit.sky1===sky[1]&&hit.sky2===sky[2]&&performance.now()-hit.time<100))?hit.bitmap:null;
 }
 async function prefetch(name,images){
   // Prime the common walk and firing frames during the world/countdown. Cache
   // limits still apply; uncommon poses are prepared lazily when first used.
   // The worker always receives the half-density `-low` variant keys.
   const base=name.replace(/-low$/,''),frames=energyMeta.states[name]?.frameCount||0;
   const count=base==='walk-matched'?frames:base.startsWith('matched-shoot-')?Math.ceil(frames*.8):
               base==='matched-idle'?3:base==='matched-turn-front'||base==='matched-raise-both'?1:0;
   if(!count||!await ensure(name,images)||!running)return false;
   const id=++warmId,done=new Promise(resolve=>warmWaiters.set(id,resolve));
   if(!send({type:'warm',id,name,frames:Array.from({length:count},(_,i)=>i)}))return false;
   return done;
 }
 return {render,prefetch,info:()=>({ready,busy,requested,completed,produced,accepted,currentName,
                                    bitmapEntries:bitmaps.size,retiredEntries:retired.length,...workerStats})};
}
