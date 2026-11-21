'use strict';
// SFX share one compressor, and a bounded voice count prevents a pile-up of
// almost simultaneous splits from overwhelming the next spoken line.
// The cold bus settles before normal playback. At -6 dB / 6:1 its settled
// Web Audio makeup gain is 1.4125x. Single mastered peaks stay below the
// knee; only overlapping effects compress. Target .070 weighted RMS.
const fxTrim=.070/(.105*1.4125);
let mixer=null, endingVoice=null, lineFinished=false;
const sampleCache=new Map(),voices=new Set(),lastCue=new Map();
function sampleBuffer(ac,key){
 if(sampleCache.has(key))return sampleCache.get(key);
 const raw=atob(sampleBank[key]),buf=ac.createBuffer(1,raw.length/2,44100),out=buf.getChannelData(0);
 for(let i=0;i<out.length;i++){const n=raw.charCodeAt(i*2)+raw.charCodeAt(i*2+1)*256;out[i]=(n>=32768?n-65536:n)/32768;}
 sampleCache.set(key,buf);return buf;
}
// Decode the same full-rate clips, one per intro/countdown paint once audio is
// unlocked. A first shot, split or pickup should not allocate and unpack PCM.
const warmCues=['shot','balloon','hurt',...Object.keys(sampleBank).filter(k=>!['shot','balloon','hurt'].includes(k))];
let warmCueIndex=0;
function warmSound(){if(!mixer||!busLevel('fx')||warmCueIndex===warmCues.length)return false;
 sampleBuffer(mixer.ac,warmCues[warmCueIndex++]);return true;}
function audioBus(){
 if(!window.AudioContext&&!window.webkitAudioContext)return null;
 if(!mixer){const ac=new (window.AudioContext||window.webkitAudioContext)(),comp=ac.createDynamicsCompressor(),gain=ac.createGain();
   comp.threshold.value=-6;comp.knee.value=0;comp.ratio.value=6;comp.attack.value=.003;comp.release.value=.14;
   comp.connect(gain);gain.gain.value=busLevel('fx')*fxTrim;gain.connect(ac.destination);mixer={ac,comp,gain};
 }
 return mixer;
}
function playSample(key){
 if(!busLevel('fx')||document.hidden)return;
 const bus=audioBus();if(!bus)return;const {ac,comp}=bus;if(ac.state==='suspended')ac.resume().catch(()=>{});
 if(!sampleBank[key])return;
 const now=ac.currentTime;if((key==='balloon'||key==='error')&&now-(lastCue.get(key)??-1)<(key==='error'?.16:.07))return;lastCue.set(key,now);
 if(voices.size>=6){const oldest=voices.values().next().value;oldest.stop();voices.delete(oldest);}
 const src=ac.createBufferSource();src.buffer=sampleBuffer(ac,key);src.connect(comp);voices.add(src);
 if(key==='gameover')endingVoice=src;
 src.onended=()=>{voices.delete(src);src.disconnect();if(src===endingVoice){endingVoice=null;lineFinished=true;syncMusic();}};src.start();
}
// One persistent media player: changing levels never overlaps two tracks.
// Tracks stay encoded/streamable instead of retaining entire decoded songs.
const music=new Audio(),tracks=document.getElementById('music-sources').content;
let trackKey=null;
function syncMusic(){
 if(mode!=='over'&&mode!=='knockout'){lineFinished=false;endingVoice=null;}
 const ending=(mode==='knockout'&&lineFinished)||(mode==='over'&&!endingVoice);
 const key=ending?'loss':mode==='ready'?'intro':mode==='clear'||mode==='won'?'clear':['countdown','playing','paused'].includes(mode)?'play':null;
 if(trackKey!==key){music.pause();trackKey=key;if(key){music.src=tracks.querySelector('#music-'+key).dataset.src;music.loop=key==='intro'||key==='play';}else{music.removeAttribute('src');music.load();}}
 const level=busLevel('music'),hint=document.getElementById('menu-music');
 if(!key||!level||document.hidden||document.body.classList.contains('quit-confirmed')){music.pause();hint.hidden=true;return;}
 // Match each recording to the same .070 weighted level as FX, including pause.
 music.volume={intro:.499,play:.529,clear:.780,loss:.820}[key]*level;
 if(key!=='intro')hint.hidden=true;
 if(music.paused&&!music.ended)music.play().then(()=>{hint.hidden=true}).catch(e=>{
   if(e.name==='NotAllowedError'&&trackKey==='intro'&&mode==='ready'&&busLevel('music')&&music.paused)hint.hidden=false;
 });
}
function syncAudio(){if(mixer){mixer.gain.gain.value=busLevel('fx')*fxTrim;if(!busLevel('fx')){for(const v of voices)v.stop();voices.clear();}}syncMusic();}
document.getElementById('menu-music').onclick=()=>syncMusic();
function unlockSound(){if(!sound)return;const ac=audioBus()?.ac;if(ac?.state==='suspended')ac.resume().catch(()=>{});syncMusic();}
for(const e of ['pointerup','keydown'])window.addEventListener(e,unlockSound,{capture:true});
document.addEventListener('visibilitychange',syncMusic);
