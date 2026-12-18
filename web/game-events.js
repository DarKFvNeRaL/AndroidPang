'use strict';
const clearLeadIn=1,clearLock=5;
function clearScene(){return mode==='clear'||mode==='paused'&&pausedFrom==='clear';}
// Launch from the saved impact point. Arrive at center before splitting.
const heartDuration=2;
let heartTime=0,heartY=0,heartX=0,lifeGrace=false;
const heartHalf=new Path2D('M0 -2 C-4 -9 -11 -5 -8 1 Q-6 5 0 9 L-1.4 4 L.8 1 L-1 -1 Z');
const otherHalf=new Path2D('M0 -2 C4 -9 11 -5 8 1 Q6 5 0 9 L-1.4 4 L.8 1 L-1 -1 Z');
function drawLostHeart(){if(!heartTime)return;
 const age=heartDuration-heartTime,rise=Math.min(1,age/.86),split=Math.max(0,(age-.86)/1.14);
 const t=rise*rise*(3-2*rise),cx=heartX+(W/2-heartX)*t,cy=(heartY-26)*(1-t)+H/2*t-20*Math.sin(Math.PI*rise);
 for(const side of [-1,1]){ctx.save();ctx.translate(cx+side*split*12,cy-12*split+20*split*split);ctx.rotate(side*split*.64);ctx.scale(.78+.48*t,.78+.48*t);
 ctx.globalAlpha=Math.min(1,heartTime*2.4);ctx.fillStyle='#ff4560';ctx.strokeStyle='#702738';ctx.lineWidth=1.15;
 const shape=side<0?heartHalf:otherHalf;ctx.fill(shape);ctx.stroke(shape);ctx.fillStyle='#ffd6bf';ctx.beginPath();ctx.ellipse(side*5,-3,1.8,.85,side*.4,0,7);ctx.fill();ctx.restore();}
}
// Only update DOM when a displayed second or effect changes, not every paint.
const timerRow=id=>{const row=document.getElementById(id),digits=row.querySelector('b');let last=-1;
 return seconds=>{const n=Math.ceil(seconds);if(n===last)return;last=n;row.hidden=!n;if(n)digits.textContent=n;};};
const showGreen=timerRow('green-readout'),showClock=timerRow('clock-readout'),showJam=timerRow('jam-readout'),showSlow=timerRow('slow-readout');
let readoutGold=false;
// The three persistent boosts (blue shield, twin beams, speed boots) light
// their sockets in the metal HUD frame next to TIME. Timed boosts keep their
// centred on-screen readouts; only these carried items belong on the panel.
const gearChips=[['chip-shield',()=>shield],['chip-twin',()=>twinArrows],['chip-boots',()=>speedBoots]]
 .map(([id,active])=>({el:document.getElementById(id),active,shown:false}));
function updateGearChips(){
 for(const chip of gearChips){const on=!!chip.active();
   if(on!==chip.shown){chip.shown=on;chip.el.classList.toggle('on',on);}}
}
function updateBoostReadout(){const gold=heroAura()===4;if(gold!==readoutGold){readoutGold=gold;const row=$('green-readout');row.classList.toggle('fused',gold);row.firstElementChild.textContent=gold?'Lightning aura':'Invencible';}
 const priority=bombIn>0||bombFlash>0;showGreen(priority?0:greenLeft);showClock(priority?0:clockLeft);showJam(priority?0:shotLock);showSlow(priority?0:gullSlow);
 const bomb=document.getElementById('bomb-readout'),off=bombFlash<=0;if(bomb.hidden!==off)bomb.hidden=off;
}
function drawStatus(){
 updateGearChips(); // Sockets also go dark on reset screens outside play.
 if(mode!=='playing'&&mode!=='paused')return;
 updateBoostReadout();
 // round 13: the ring marks every immunity window, unless a blue/green/gold
 // aura is on screen (e.g. gold ending into blue).
 const auraNow=heroAura();
 if(invul>0&&invul<=heroGraceSeconds&&auraNow!==1&&auraNow!==3&&auraNow!==4){const a=(heroGraceSeconds-invul)*4;
 ctx.save();ctx.translate(player.x,player.feet-23);ctx.scale(1,1.34);ctx.strokeStyle='#174762';ctx.lineWidth=2.8;ctx.beginPath();ctx.ellipse(0,0,16,19,0,0,Math.PI*2);ctx.stroke();
 ctx.lineWidth=1.25;ctx.strokeStyle='#a8ffff';ctx.stroke();ctx.strokeStyle='#fff7cb';ctx.lineWidth=2;
 for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,19,a+i*2.094,a+i*2.094+.83);ctx.stroke();}ctx.restore();}
}
// Preserve the existing post-hit transition duration.
const knockoutDuration=3.4;
let knockoutTime=0,countTime=0,countEnd=3;
// A fresh run visits the Earth briefing before the regular stage countdown.
const worldDuration=6;
let worldTime=0;
function advanceWorld(dt){if(mode!=='world'||document.hidden)return;worldTime+=dt;warmBriefing();if(worldTime>=worldDuration)beginStage();}
// The 6 s briefing map is mostly idle, so pay the first stage frame's one-off
// costs here, one step per tick, through the game's own caches: the six glass
// tiles for this stage's light, the ball sheet decode, then the hero
// silhouette and first lit frame. No game state or randomness is touched.
// tweak4 (user): lazy loading per screen. The title draws only the harbor;
// these play-only sprites start loading when the title is left (briefing map,
// stage start, or any non-title frame) instead of competing with first paint.
// Every user already skips drawing while its image has no naturalWidth.
const playArtIds=['kika-motions-y','ball-art','pop-art','gull-atlas','gull-shadow-art','gull-drop-art'];
let playArtRequested=false;
function requestPlayArt(){
 // Load world-specific materials only when entering their respective world,
 // including when a different world already requested the shared art.
 const local=world===1?venusToxicArt:world===2?earthGumArt:world===3?marsSmokeArt:world===4?moonRockArt:null;
 if(local&&!local.getAttribute('src')&&local.dataset.src){local.src=local.dataset.src;if(typeof local.decode==='function')local.decode().catch(()=>{});}
 if(playArtRequested)return;playArtRequested=true;
 for(const id of playArtIds){const im=document.getElementById(id);
   if(im&&!im.getAttribute('src')&&im.dataset.src){im.src=im.dataset.src;if(typeof im.decode==='function')im.decode().catch(()=>{});}}
}
// The briefing map prefetches and decodes the coming stage's harbor art, so
// its first countdown frame does not pay for it. The URL is read from the
// stage's own CSS rule (a path in the APK, a data URL in the browser build).
const stageArtCache=new Map();
function prefetchStageArt(index){
 if(stageArtCache.has(index))return;stageArtCache.set(index,null);
 const selector=world===2?`.scenery[data-clock="${index+1}"] .coastal-art`:`.scenery[data-world="${worldKey()}"][data-clock="${index+1}"] .coastal-art`;
 try{for(const sheet of document.styleSheets)for(const rule of sheet.cssRules||[])
   if(rule.selectorText===selector){const m=/url\(["']?([^"')]+)["']?\)/.exec(rule.style.backgroundImage);
     if(m){const im=new Image();im.src=m[1];if(typeof im.decode==='function')im.decode().catch(()=>{});stageArtCache.set(index,im);}return;}}catch{}
}
let briefWarm=0;const briefScratch=surface(8,8).getContext('2d');
function warmBriefing(){
 requestPlayArt();prefetchStageArt(stage);
 if(briefWarm<6){const light=stages[stage];glassFace(briefWarm++,light.sky,light.light[0]);return;}
 if(briefWarm===6){if(ballSheetReady()){briefScratch.drawImage(ballArt,0,0,8,8,0,0,8,8);briefWarm++;}return;}
 if(briefWarm===7&&warmHeroDraw())briefWarm++;
 else if(briefWarm===8&&warmHeroShadows(8))briefWarm++;
}
function beginStage(){try{if(stage===0&&!devStageTesting)unlockWorld(world);requestPlayArt();warmEnergyAssets();entryScore=score;entryLives=lives;const fromWorld=mode==='world',fromTitle=mode==='ready'||fromWorld;setMode('countdown');if(fromTitle)resize();loadStage();countTime=0;countEnd=3;$('headline').textContent='3';if(!fromWorld)sfx('bark');}catch(error){recoverStage(error);}}
function advanceCountdown(dt){
 if(mode!=='countdown'||document.hidden)return;
 countTime+=dt;const left=countEnd-countTime;
 if(left<=1e-9){ballStartHold=.5;setMode('playing');return;}
 const n=String(Math.ceil(left));if($('headline').textContent!==n)$('headline').textContent=n;
}
function advanceCheer(dt,now=performance.now()){
 const pausedClear=mode==='paused'&&pausedFrom==='clear';
 if(mode!=='clear'&&!pausedClear)return;
 if(!pausedClear&&!document.hidden){const previous=cheerTime;cheerTime+=dt;
   if(previous<clearLeadIn&&cheerTime>=clearLeadIn)syncMusic();}
 // The gesture uses simulation time, but the lock has a real deadline. Never
 // auto-start a level, and do not let a paused submenu cover the prompt.
 if(clearUnlocked||now<clearDeadline)return;clearUnlocked=true;
 if(pausedClear){for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();}
 if(stage===stages.length-1&&world===worldKeys.length-1)setMode('won');else if(pausedClear)setMode('clear');else $('next-stage').hidden=false;
}
// Input requests the earliest safe boundary, never skips a gesture or leaks a
// shot/click into the countdown, following stage or victory menu.
const transitionMode=()=>mode==='clear'||mode==='countdown'||mode==='world';
function canEnterNextStage(){return mode==='clear'&&clearUnlocked&&(stage<stages.length-1||world<worldKeys.length-1);}
// V6-tweak1: after stage 10 of a world the travel map opens and the ship
// auto-flies to the newly unlocked planet (agreed 2026-12-06), then its briefing.
function nextWorld(){if(devStageTesting){setWorld(world+1);stage=0;worldTime=0;briefWarm=0;setMode('world');return;}if(world===3)save('pop-attack-mars-cleared','1');WorldMap.open({to:world+1,done(){setWorld(world+1);stage=0;worldTime=0;briefWarm=0;setMode('world');sfx('bark');}});}
function requestAdvance(){if(canEnterNextStage()){last=performance.now();if(stage<stages.length-1){stage++;beginStage();}else nextWorld();}else if(mode==='countdown'){countEnd=Math.min(countEnd,countTime+1);advanceCountdown(0);}}
// Countdown consumes play gestures, not a deliberate press on the HUD pause control.
const transitionPauseTarget=e=>transitionMode()&&e.target.closest?.('#pause');
let swallowClearClick=false,pressedDuringClearPause=false;
window.addEventListener('pointerdown',e=>{
 pressedDuringClearPause=false;swallowClearClick=false;if(!transitionMode()||transitionPauseTarget(e)){if(mode==='paused'&&pausedFrom==='clear'&&!clearUnlocked)pressedDuringClearPause=true;return;}
 // Commit the next stage on click (after release). A press that began
 // before unlock is consumed even if its release lands after the deadline.
 swallowClearClick=!canEnterNextStage();e.preventDefault();e.stopImmediatePropagation();
 if(mode==='countdown')requestAdvance();
},true);
window.addEventListener('click',e=>{
 if(swallowClearClick||(pressedDuringClearPause&&mode==='clear')){pressedDuringClearPause=false;swallowClearClick=false;e.preventDefault();e.stopImmediatePropagation();return;}
 if(transitionMode()&&!transitionPauseTarget(e)){e.preventDefault();e.stopImmediatePropagation();requestAdvance();}
},true);
window.addEventListener('keydown',e=>{
 if(!transitionMode()||['KeyP','Escape','Tab'].includes(e.code)||transitionPauseTarget(e)&&['Space','Enter'].includes(e.code))return;
 e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&(mode!=='clear'||(e.target.id==='next-stage'&&['Enter','Space'].includes(e.code))))requestAdvance();
},true);
