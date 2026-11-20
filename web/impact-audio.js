'use strict';
// Short, procedurally sampled impacts. Cache variants; no fetch or decode on a split.
const impactBank=new Map();
function impactSound(audio,wood){
 const variant=Math.floor(Math.random()*3),key=(wood?3:0)+variant;
 let buf=impactBank.get(key);
 if(!buf){const sr=audio.sampleRate,seconds=wood?.19:.115;buf=audio.createBuffer(1,Math.ceil(seconds*sr),sr);
   const out=buf.getChannelData(0);let seed=8231+key*161,lp=0;
   for(let i=0;i<out.length;i++){const t=i/sr;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;lp+=.28*(noise-lp);
     if(wood){ // Brittle initial snap, several splinters, and a hollow wood resonance.
       let env=0;for(const at of [0,.015+.002*variant,.034,.060+.003*variant,.094])if(t>=at)env+=Math.exp(-(t-at)*245-at*16);
       out[i]=.30*env*(noise-.55*lp)+.10*Math.exp(-t*39)*(Math.sin(t*2*Math.PI*(430+30*variant))+.35*Math.sin(t*2*Math.PI*1100));
     }else{ // Fast pressure release and a descending latex thump, not a pitched arcade beep.
       out[i]=.49*(noise-lp)*Math.exp(-t*183)+.29*Math.exp(-t*65)*Math.sin(2*Math.PI*(73*t+.88*(1-Math.exp(-t*(165+12*variant)))));
     }
   }impactBank.set(key,buf);
 }
 const src=audio.createBufferSource();src.buffer=buf;src.connect(audio.destination);src.start();
}
