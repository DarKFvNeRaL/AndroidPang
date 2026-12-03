/* This function is serialized into an offline Blob worker by energy-lighting.js.
   It evaluates the same normal/occlusion, specular, blue light and optical-flow
   equations as the WebGL shader, at the shipped half-density cell (192 x 320
   since the user-approved 720p art pass -- one quarter of the former per-frame
   shading work). No worker, canvas or texture is created while merely loaded. */
'use strict';
function energySoftwareWorker(){
 'use strict';
 // Cache budgets for the half-density art. A full 48-frame cycle shades to
 // about 11 MB, so the former 12 MB frame budget thrashed as soon as a second
 // pose joined the walk; 32 MB keeps walk + idle + a shot pose resident and
 // 56 MB keeps every atlas the stage rotates through (ladders included)
 // registered, eliminating mid-play re-shading hitches. Both are hard caps,
 // not allocations - low mode stays far below them.
 const width=192,height=320,frameBudget=32*1024*1024,sourceBudget=56*1024*1024;
 const scratch=new OffscreenCanvas(1,1),g=scratch.getContext('2d',{willReadFrequently:true});
 if(!g)throw Error('Worker Canvas2D unavailable');
 const result=g.createImageData(width,height),pixels=result.data;
 const sources=new Map(),frames=new Map();let sourceBytes=0,frameBytes=0,misses=0,sourceEvictions=0,frameEvictions=0;
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 function source(name){
   const hit=sources.get(name);if(hit){sources.delete(name);sources.set(name,hit);}return hit;
 }
 function disposeSource(name){
   const entry=sources.get(name);if(!entry)return;
   sources.delete(name);sourceBytes-=entry.size;for(const image of entry.images)image.close();
 }
 function register(name,state,images,generation){
   disposeSource(name);
   // This is an upper-bound estimate; implementations may share decoded pixels
   // with the HTML images. Cap retained worker atlases as well as frame caches.
   const size=images.reduce((n,image)=>n+image.width*image.height*4,0);
   while(sourceBytes+size>sourceBudget&&sources.size){
     const oldest=sources.keys().next().value,prior=sources.get(oldest);
     disposeSource(oldest);sourceEvictions++;self.postMessage({type:'evicted',name:oldest,generation:prior.generation});
   }
   sources.set(name,{state,images,size,generation});sourceBytes+=size;
   self.postMessage({type:'registered',name,generation});
 }
 function prepare(name,frame){
   const key=name+':'+frame,hit=frames.get(key);
   if(hit){frames.delete(key);frames.set(key,hit);return hit;}
   const entry=source(name);if(!entry)return null;
   // Shade at the shipped cell density: crop and cell sizes are scaled by
   // the atlas scale (0.5), so every source pixel is sampled exactly once.
   const {state,images}=entry,scale=state.scale||1,columns=state.columns||4;
   const x=Math.round(state.crop[0]*scale),y=Math.round(state.crop[1]*scale),
         w=Math.round(state.crop[2]*scale),h=Math.round(state.crop[3]*scale),count=w*h;
   scratch.width=w;scratch.height=h;
   let color,material,flow;
   for(let i=0;i<3;i++){
     g.clearRect(0,0,w,h);
     if(i){g.fillStyle='rgb(128,128,255)';g.fillRect(0,0,w,h);}
     const [cw,ch]=i?state.mapCell:[w,h],sx=(frame%columns)*cw,sy=Math.floor(frame/columns)*ch;
     g.drawImage(images[i],sx,sy,cw,ch,0,0,w,h);
     const rgba=g.getImageData(0,0,w,h).data;
     if(i===0)color=rgba;
     else if(i===1){
       material=new Uint8Array(count*3);
       for(let p=0,q=0;p<count;p++,q+=4){const k=p*3;material[k]=rgba[q];material[k+1]=rgba[q+1];material[k+2]=rgba[q+2];}
     }else{
       flow=new Uint8Array(count*2);
       for(let p=0,q=0;p<count;p++,q+=4){const k=p*2;flow[k]=rgba[q];flow[k+1]=rgba[q+1];}
     }
   }
   const size=count*9;
   while(frameBytes+size>frameBudget&&frames.size){
     const oldest=frames.keys().next().value;frameBytes-=frames.get(oldest).size;frames.delete(oldest);frameEvictions++;
   }
   const data={color,material,flow,x,y,w,h,size};frames.set(key,data);frameBytes+=size;misses++;return data;
 }
 function stats(){return {cacheBytes:frameBytes,cacheEntries:frames.size,cacheMisses:misses,frameEvictions,
                          sourceBytes,sourceEntries:sources.size,sourceEvictions};}
 function shade({name,frame,fraction,sun,sky,point,energy,tint}){
   const tile=prepare(name,frame);if(!tile)return null;
   const [glowTint,glintTint]=tint||[[.95,.22,.10],[1.0,.52,.30]];
   const {color,material:mat,flow,x:cropX,y:cropY,w,h}=tile;pixels.fill(0);
   const sn=1/Math.hypot(...sun),sx=sun[0]*sn,sy=sun[1]*sn,sz=sun[2]*sn;
   const hn=1/Math.hypot(sx,sy,sz+1),hx=sx*hn,hy=sy*hn,hz=(sz+1)*hn;
   for(let y=0;y<h;y++)for(let x=0,p=y*w*4,o=((y+cropY)*width+cropX)*4;x<w;x++,p+=4,o+=4){
     const k=p/4;let alpha,r,green,b,mr,mg,mb;
     if(fraction){
       // Flow vectors are authored in logical 384-wide pixels; convert the
       // .25 displacement gain to this cell's density so the warp distance
       // matches the WebGL shader's normalized-uv shift.
       const gain=.25*width/384;
       const fx=Math.max(0,Math.min(w-1,x+(flow[k*2]-128)*gain*fraction)),
             fy=Math.max(0,Math.min(h-1,y+(flow[k*2+1]-128)*gain*fraction));
       const x0=fx|0,y0=fy|0,x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),u=fx-x0,v=fy-y0;
       const j00=y0*w+x0,j10=y0*w+x1,j01=y1*w+x0,j11=y1*w+x1,
             i00=j00*4,i10=j10*4,i01=j01*4,i11=j11*4,
             m00=j00*3,m10=j10*3,m01=j01*3,m11=j11*3,
             w00=(1-u)*(1-v),w10=u*(1-v),w01=(1-u)*v,w11=u*v;
       alpha=(color[i00+3]*w00+color[i10+3]*w10+color[i01+3]*w01+color[i11+3]*w11)/255;
       if(alpha<.004)continue;
       r=(color[i00]*w00+color[i10]*w10+color[i01]*w01+color[i11]*w11)/255;
       green=(color[i00+1]*w00+color[i10+1]*w10+color[i01+1]*w01+color[i11+1]*w11)/255;
       b=(color[i00+2]*w00+color[i10+2]*w10+color[i01+2]*w01+color[i11+2]*w11)/255;
       mr=mat[m00]*w00+mat[m10]*w10+mat[m01]*w01+mat[m11]*w11;
       mg=mat[m00+1]*w00+mat[m10+1]*w10+mat[m01+1]*w01+mat[m11+1]*w11;
       mb=mat[m00+2]*w00+mat[m10+2]*w10+mat[m01+2]*w01+mat[m11+2]*w11;
     }else{
       alpha=color[p+3]/255;if(alpha<.004)continue;
       r=color[p]/255;green=color[p+1]/255;b=color[p+2]/255;
       mr=mat[k*3];mg=mat[k*3+1];mb=mat[k*3+2];
     }
     let nx=(mr-127.5)/127.5,ny=(mg-127.5)/127.5;
     const xy2=nx*nx+ny*ny;let nz;
     if(xy2<=.96)nz=Math.sqrt(1-xy2);
     else{const norm=1/Math.sqrt(xy2+.04);nx*=norm;ny*=norm;nz=.2*norm;}
     const diffuse=Math.max(nx*sx+ny*sy+nz*sz,0),ao=.35+.65*mb/255,
           gold=smooth(.10,.30,Math.min(r,green)-b)*smooth(.40,.68,green),
           hair=smooth(.04,.20,r-green)*(1-smooth(.38,.62,green))*.45,
           range=Math.max(r,green,b)-Math.min(r,green,b),
           silver=(1-smooth(.035,.14,range))*smooth(.35,.65,r)*.55,
           metal=Math.max(gold,silver),sd=Math.max(nx*hx+ny*hy+nz*hz,0),
           s2=sd*sd,s4=s2*s2,s8=s4*s4,s16=s8*s8,spec=s16*s4*s2,
           shine=.035+.22*metal+.08*hair,
           rim=Math.pow(1-nz,2.4)*Math.max(nx*sx+ny*sy,0)*.14;
     let red=r*(.73*ao+.27*diffuse*sky[0])+sky[0]*(spec*shine+rim),
         gr=green*(.73*ao+.27*diffuse*sky[1])+sky[1]*(spec*shine+rim),
         blue=b*(.73*ao+.27*diffuse*sky[2])+sky[2]*(spec*shine+rim);
     if(energy){
       const dx=(point[0]-(x+cropX+.5)/width)*1.25,dy=point[1]-(y+cropY+.5)/height,
             falloff=Math.exp(-Math.sqrt(dx*dx+dy*dy)*4.3),rayNorm=1/Math.sqrt(dx*dx+dy*dy+.38*.38),
             ray=Math.max((nx*dx-ny*dy+nz*.38)*rayNorm,0),glow=energy*falloff*(.30+.36*ray),
             glint=energy*falloff*spec*(.06+.13*metal);
       red+=glowTint[0]*glow*(.5+.5*r)+glintTint[0]*glint;
       gr+=glowTint[1]*glow*(.5+.5*green)+glintTint[1]*glint;
       blue+=glowTint[2]*glow*(.5+.5*b)+glintTint[2]*glint;
     }
     pixels[o]=Math.max(0,Math.min(1,red))*255;pixels[o+1]=Math.max(0,Math.min(1,gr))*255;
     pixels[o+2]=Math.max(0,Math.min(1,blue))*255;pixels[o+3]=alpha*255;
   }
   return result;
 }
 // Warm one frame per task so a live render can interrupt the preload. The
 // queue and both LRU caches are bounded; it does not run on the UI thread.
 const warmQueue=[];let warmScheduled=false;
 function warmStep(){
   warmScheduled=false;const job=warmQueue[0];if(!job)return;
   try{if(!prepare(job.name,job.frames[job.index]))job.ok=false;}
   catch(e){self.postMessage({type:'error',message:String(e&&e.stack||e)});return;}
   if(++job.index===job.frames.length){warmQueue.shift();self.postMessage({type:'warmed',id:job.id,ok:job.ok,stats:stats()});}
   if(warmQueue.length){warmScheduled=true;setTimeout(warmStep,0);}
 }
 self.onmessage=({data:m})=>{
   try{
     if(m.type==='register')register(m.name,m.state,m.images,m.generation);
     else if(m.type==='warm'){
       if(!m.frames.length){self.postMessage({type:'warmed',id:m.id,ok:true,stats:stats()});return;}
       warmQueue.push({name:m.name,frames:m.frames,index:0,id:m.id,ok:true});
       if(!warmScheduled){warmScheduled=true;setTimeout(warmStep,0);}
     }else if(m.type==='render'){
       const image=shade(m);
       if(!image){self.postMessage({type:'missing',name:m.name,id:m.id});return;}
       // Snapshot immutable pixels instead of feeding a changing canvas back
       // through a second rendering context on every game frame.
       createImageBitmap(image).then(bitmap=>{
         self.postMessage({type:'frame',name:m.name,frame:m.frame,key:m.key,id:m.id,bitmap,stats:stats()},[bitmap]);
       }).catch(e=>self.postMessage({type:'error',message:String(e&&e.stack||e)}));
     }
   }catch(e){self.postMessage({type:'error',message:String(e&&e.stack||e)});}
 };
 self.postMessage({type:'ready'});
}
