'use strict';
// Short, procedurally sampled impacts. Cache variants; no fetch or decode on a split.
const impactBank=new Map();
function impactSound(audio,wood){
 const variant=Math.floor(Math.random()*3),key=(wood?3:0)+variant;
 let buf=impactBank.get(key);
 if(!buf){const sr=audio.sampleRate,seconds=wood?.105:.115;buf=audio.createBuffer(1,Math.ceil(seconds*sr),sr);
   const out=buf.getChannelData(0);let seed=8231+key*161,lp=0;
   for(let i=0;i<out.length;i++){const t=i/sr;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;lp+=.28*(noise-lp);
     if(wood){ // Short grain tears over a damped low knock, without ringing metal tones.
       let crack=0;for(const at of [0,.006,.013+variant*.0015,.026,.044])if(t>=at)crack+=Math.exp(-(t-at)*430-at*41);
       const knock=Math.exp(-t*78)*Math.sin(2*Math.PI*((150+variant*9)*t+.34*(1-Math.exp(-t*110))));
       out[i]=.42*knock+.82*crack*lp+.10*crack*(noise-lp);
     }else{ // Fast pressure release and a descending latex thump, not a pitched arcade beep.
       out[i]=.49*(noise-lp)*Math.exp(-t*183)+.29*Math.exp(-t*65)*Math.sin(2*Math.PI*(73*t+.88*(1-Math.exp(-t*(165+12*variant)))));
     }
   }impactBank.set(key,buf);
 }
 const src=audio.createBufferSource();src.buffer=buf;src.connect(audio.destination);src.start();
}

// Pickup Foley and short voice calls share the gesture-unlocked game AudioContext.
const cueBank=new Map();
function pickupCue(audio,name){
 let buf=cueBank.get(name);
 if(!buf){
   if(heroClips[name]){
     const raw=atob(heroClips[name]);buf=audio.createBuffer(1,raw.length/2,22050);const out=buf.getChannelData(0);
     for(let i=0;i<out.length;i++){const n=raw.charCodeAt(2*i)+256*raw.charCodeAt(2*i+1);out[i]=.78*(n>=32768?n-65536:n)/32768;}
   }else{
     const sr=audio.sampleRate,len={reload:.42,fart:.47,blast:.78}[name];buf=audio.createBuffer(1,Math.ceil(sr*len),sr);
     const out=buf.getChannelData(0);let seed=6503,body=0,phase=0;
     for(let i=0;i<out.length;i++){
       const t=i/sr;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;body+=.1*(noise-body);
       if(name==='reload'){ // Slide, magazine seating, then the spring-loaded latch.
         const impulse=(start,rate)=>t<start?0:Math.exp(-(t-start)*rate);
         const slide=t>.035&&t<.19?Math.sin(Math.PI*(t-.035)/.155)**2:0;
         out[i]=.20*(noise-body)*slide*(.5+.5*Math.sin(t*450)**2)+(.48*impulse(.197,90)+.36*impulse(.32,145))*(.65*noise+.35*Math.cos(t*2700));
       }else if(name==='fart'){
         phase+=2*Math.PI*(85-45*t/len+8*Math.sin(t*51))/sr;
         out[i]=.30*Math.min(1,t*110)*(1-t/len)**1.2*(.7*Math.tanh(3*Math.sin(phase))+.3*body)*(.72+.28*Math.sin(phase*.46));
       }else{ // Fast pressure front, falling low end and a dull debris tail.
         phase+=2*Math.PI*(44+108*Math.exp(-t*21))/sr;
         out[i]=(.39*Math.sin(phase)*Math.exp(-t*6)+.6*body*Math.exp(-t*4)+.34*noise*Math.exp(-t*54))*Math.min(1,t*1800)*(1-t/len);
       }
     }
   }
   cueBank.set(name,buf);
 }
 const src=audio.createBufferSource();src.buffer=buf;src.connect(audio.destination);src.start();
}
