'use strict';
// SFX share one compressor, and a bounded voice count prevents a pile-up of
// almost simultaneous splits from overwhelming the next spoken line.
// The cold bus settles before normal playback. At -6 dB / 6:1 its settled
// Web Audio makeup gain is 1.4125x. Single mastered peaks stay below the
// knee; only overlapping effects compress. Target .070 weighted RMS.
const fxTrim=.070/(.105*1.4125);
let mixer=null;
const sampleCache=new Map(),voices=new Set(),lastCue=new Map();
// tweak4 (user): the effects ship as Ogg Opus (sample-bank-opus.js, built by
// tools/build_opus_audio.py from the 16-bit PCM sample-bank.js). They are
// decoded once, off the main thread, into the same 44.1 kHz mono buffers the
// PCM bank produced (same length to within a sample), as soon as the deferred
// bank has loaded - long before the first in-game cue.
let sampleDecode=null;
function decodeSamples(){
 if(sampleDecode||typeof sampleBankOpus==='undefined')return sampleDecode;
 const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!Offline)return null;
 const ac=new Offline(1,1,44100);
 sampleDecode=Promise.all(Object.entries(sampleBankOpus).map(([key,b64])=>{
   const raw=atob(b64),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   return ac.decodeAudioData(bytes.buffer).then(buf=>{sampleCache.set(key,buf);},()=>{});
 }));
 return sampleDecode;
}
document.addEventListener('DOMContentLoaded',decodeSamples);
function sampleBuffer(ac,key){return sampleCache.get(key)||null;}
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
 // sample-bank-opus.js is deferred so its parse never blocks the first
 // paint; it runs before DOMContentLoaded, ahead of any user gesture.
 if(!sampleCache.has(key)){decodeSamples();return;}
 const now=ac.currentTime;if((key==='balloon'||key==='error')&&now-(lastCue.get(key)??-1)<(key==='error'?.16:.07))return;lastCue.set(key,now);
 if(voices.size>=6){const oldest=voices.values().next().value;oldest.stop();voices.delete(oldest);}
 const src=ac.createBufferSource();src.buffer=sampleBuffer(ac,key);src.connect(comp);voices.add(src);
 src.onended=()=>{voices.delete(src);src.disconnect();};src.start();
}
// One active media deck, plus a standby only at a gameplay loop boundary.
// Tracks stay encoded/streamable instead of retaining entire decoded songs.
let music=new Audio(),standby=new Audio();
const tracks=document.getElementById('music-sources').content;
let trackKey=null;
// The recording fades into several seconds of silence after 163s. Start a
// prebuffered copy under the last musical bar rather than seeking at EOF.
// Only the short join overlaps; neither deck holds a decoded song in JS.
let joining=false,playLevel=0;
function stopJoin(){joining=false;standby.pause();standby.removeAttribute('src');standby.load();}
function joinStageMusic(){
 if(trackKey!=='play'||!playLevel||document.hidden||music.paused)return;
 if(music.currentTime<157)return;
 if(!standby.hasAttribute('src')){standby.preload='auto';standby.src=music.src;}
 if(music.currentTime<161.7||standby.readyState<2)return;
 if(!joining){joining=true;standby.volume=0;standby.play().catch(()=>{joining=false;});}
 if(standby.paused)return;
 const t=Math.min(1,standby.currentTime/1.2);
 music.volume=playLevel*Math.cos(t*Math.PI/2);standby.volume=playLevel*Math.sin(t*Math.PI/2);
 if(t===1){const old=music;music=standby;standby=old;music.loop=true;stopJoin();}
}
function syncMusic(){
 const ending=mode==='over'||(mode==='knockout'&&knockoutTime>=.42);
 const clearing=mode==='clear'||(mode==='paused'&&pausedFrom==='clear');
 const key=ending?'loss':mode==='ready'?'intro':clearing?(cheerTime>=clearLeadIn?'clear':null):mode==='won'?'clear':['world','countdown','playing','paused'].includes(mode)?'play':null;
 if(trackKey!==key){music.pause();stopJoin();trackKey=key;if(key){music.src=tracks.querySelector('#music-'+key).dataset.src;music.loop=key==='intro'||key==='play';}else{music.removeAttribute('src');music.load();}}
 const level=busLevel('music'),hint=document.getElementById('menu-music');
 if(!key||!level||document.hidden||document.body.classList.contains('quit-confirmed')){music.pause();if(joining)stopJoin();playLevel=0;hint.hidden=true;return;}
 // Match each recording to the same .070 weighted level as FX. busLevel applies the shared pause attenuation.
 const maxMix=mixSettings.fx.enabled&&mixSettings.fx.level===100&&mixSettings.music.level===100;
 playLevel=(maxMix?10**(-4/20):1)*{intro:.499,play:.529,clear:.780,loss:.820}[key]*level;
 music.volume=playLevel;if(joining)joinStageMusic();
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
