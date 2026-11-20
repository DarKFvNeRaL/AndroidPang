'use strict';
// SFX share one compressor, and a bounded voice count prevents a pile-up of
// almost simultaneous splits from overwhelming the next spoken line.
let mixer=null;
const sampleCache=new Map(),voices=new Set(),lastCue=new Map();
function sampleBuffer(ac,key){
 if(sampleCache.has(key))return sampleCache.get(key);
 const raw=atob(sampleBank[key]),buf=ac.createBuffer(1,raw.length/2,44100),out=buf.getChannelData(0);
 for(let i=0;i<out.length;i++){const n=raw.charCodeAt(i*2)+raw.charCodeAt(i*2+1)*256;out[i]=(n>=32768?n-65536:n)/32768;}
 sampleCache.set(key,buf);return buf;
}
function audioBus(){
 if(!window.AudioContext&&!window.webkitAudioContext)return null;
 if(!mixer){const ac=new (window.AudioContext||window.webkitAudioContext)(),comp=ac.createDynamicsCompressor(),gain=ac.createGain();
   comp.threshold.value=-17;comp.knee.value=8;comp.ratio.value=6;comp.attack.value=.003;comp.release.value=.14;
   comp.connect(gain);gain.gain.value=.84;gain.connect(ac.destination);mixer={ac,comp,gain};
 }
 return mixer;
}
function playSample(key){
 if(!sound||document.hidden)return;
 const bus=audioBus();if(!bus)return;const {ac,comp}=bus;if(ac.state==='suspended')ac.resume().catch(()=>{});
 if(!sampleBank[key])return;
 const now=ac.currentTime;if(key==='balloon'&&now-(lastCue.get(key)??-1)<.07)return;lastCue.set(key,now);
 if(voices.size>=6){const oldest=voices.values().next().value;oldest.stop();voices.delete(oldest);}
 const src=ac.createBufferSource();src.buffer=sampleBuffer(ac,key);src.connect(comp);voices.add(src);src.onended=()=>{voices.delete(src);src.disconnect()};src.start();
}
// One persistent media player: changing levels never overlaps two tracks.
// Tracks stay encoded/streamable instead of retaining entire decoded songs.
const music=new Audio(),tracks=document.getElementById('music-sources').content;
let trackKey=null;
function syncMusic(){
 const key=mode==='ready'?'intro':mode==='clear'||mode==='won'?'clear':['countdown','playing','paused'].includes(mode)?'play':null;
 if(trackKey!==key){music.pause();trackKey=key;if(key){music.src=tracks.querySelector('#music-'+key).dataset.src;music.loop=key!=='clear';}else{music.removeAttribute('src');music.load();}}
 if(!key||!sound||document.hidden||mode==='paused'){music.pause();return;}
 music.volume={intro:.17,play:.18,clear:.27}[key];if(music.paused&&!music.ended)music.play().catch(()=>{});
}
function syncAudio(){if(mixer){mixer.gain.gain.value=sound?.84:0;if(!sound){for(const v of voices)v.stop();voices.clear();}}syncMusic();}
function unlockSound(){if(!sound)return;const ac=audioBus()?.ac;if(ac?.state==='suspended')ac.resume().catch(()=>{});syncMusic();}
for(const e of ['pointerup','keydown'])window.addEventListener(e,unlockSound,{capture:true});
document.addEventListener('visibilitychange',syncMusic);
