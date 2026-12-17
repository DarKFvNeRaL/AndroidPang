'use strict';
const $=id=>document.getElementById(id), canvas=$('game'), ctx=canvas.getContext('2d'), field=$('field');
// [horizontal fraction, starting height, size tier, direction].
// One additional starter per stage; smaller tiers increase pressure without exceeding five large starters.
const earthStages=[
 {name:'Sunrise Harbor',sky:'#ffe5b3',light:[.32,.22],pace:0.56,balls:[[.23,140,3,1]]},
 {name:'Coral Steps',sky:'#ffe6c9',light:[.39,.15],pace:0.611,balls:[[.77,115,3,-1],[0.27,80,1,1]]},
 {name:'Rosewater Bay',sky:'#ffd3dc',light:[.47,.10],pace:0.64188,balls:[[.22,85,3,1],[.80,86,1,-1],[0.52,203,1,-1]]},
 {name:'Violet Quay',sky:'#e8ceff',light:[.55,.09],pace:0.67006,balls:[[.19,115,3,1],[.79,205,1,-1],[0.42,65,2,1],[0.62,207,1,-1]]},
 {name:'Jade Coast',sky:'#ccffdb',light:[.61,.18],pace:0.70025,balls:[[.16,105,3,1],[.54,76,1,-1],[.84,178,2,-1],[0.36,185,1,1],[0.7,47,1,-1]]},
 {name:'Glasswater Cove',sky:'#dcfff6',light:[.67,.30],pace:0.72256,balls:[[.17,94,2,1],[.46,120,3,1],[.82,110,2,-1],[0.3,215,1,-1],[0.66,54,1,1],[0.92,196,1,-1]]},
 {name:'Ember Pier',sky:'#ffc39b',light:[.75,.415],pace:0.74488,balls:[[.12,104,3,1],[.36,215,1,-1],[.64,71,2,1],[.87,125,3,-1],[0.23,240,1,1],[0.5,122,2,-1],[0.76,52,1,-1]]},
 {name:'Amber Strait',sky:'#ffdab0',light:[.80,.32],pace:0.76719,balls:[[.12,96,3,1],[.36,77,2,-1],[.65,85,3,-1],[.88,99,2,-1],[0.24,221,1,1],[0.49,114,2,-1],[0.77,45,1,-1],[0.95,212,1,-1]]},
 {name:'Moonrise Inlet',sky:'#d7ddff',light:[.72,.20],pace:0.7895,balls:[[.10,90,3,1],[.30,160,2,1],[.51,69,3,-1],[.71,160,2,1],[.90,88,3,-1],[0.19,226,1,1],[0.42,123,2,-1],[0.61,180,1,-1],[0.81,41,2,1]]},
 {name:'Midnight Marina',sky:'#bfcfff',light:[.64,.115],pace:0.81163,balls:[[.10,94,3,1],[.30,105,3,-1],[.50,70,3,1],[.70,105,3,1],[.90,85,3,-1],[0.18,232,1,1],[0.38,46,2,-1],[0.58,180,1,-1],[0.8,44,2,1],[0.95,230,1,-1]]}
];
// V6-tweak1: the current world's table (worlds.js setWorld); Earth by default.
let stages=earthStages;
// Uniform time scaling preserves the stage ramp, child ratios and rebound heights.
const recoveryPaceScale=.85, campaignDifficultyScale=.85;
// tweak2 (user, round 7): from stage 3 on, every stage is eased a little more:
// stage 3 runs 2% slower, each later stage 1% more, stage 10 9% slower. Gulls
// (play-gulls.js) take the same factor.
function lateStageEase(i){return i>=2?1-.01*i:1;}
// V6-tweak1: Mercury and Venus get the same scaling on top of their world factor (worlds.js).
// Keep the established individual pace where possible, but do not drop it at
// a world transition. A small per-stage floor gives a smooth upward baseline;
// actual difficulty also depends on layout, hazard count and playtesting.
let priorCampaignPace=0;
for(const list of [worldStageTables.mercury,worldStageTables.venus,earthStages,worldStageTables.mars,worldStageTables.moon])list.forEach((config,i)=>{
 const established=config.pace*recoveryPaceScale*campaignDifficultyScale*lateStageEase(i);
 config.pace=Math.max(established,priorCampaignPace+.002);priorCampaignPace=config.pace;
});
const largestRadius=43.7*.95*.90;
const sizes=[largestRadius/8,largestRadius/4,largestRadius/2,largestRadius], colors=['#ff2800','#bf73ff','#62ff85','#fcd82e','#72c7ff','#ff438f','#ff8a27','#31ded4'];
// Floor-to-apex travel of each ball's bottom edge, in game-space units.
const gravity=645, reboundHeight=[66,110,174,249];
const bounce=reboundHeight.map(h=>Math.sqrt(2*gravity*h));
const ground=368, H=402;
const maxContinues=3;let continuesLeft=maxContinues;
const kikaHeartChance=.0005; // 0.05% per eligible stage
let kikaHeartDropped=false,kikaHeartRollStage=-1;
let devStageTesting=false; // Temporary stage-selector runs never save scores/unlocks.
let W=1000, oldW=W, dpr=1, mode='ready', stage=0, score=0, lives=3, time=90, shownTime=-1, player, balls=[], shots=[], reels=[], pops=[], labels=[], tick=0, invul=0, finalMessage='';
let clearDeadline=0,clearUnlocked=false,cheerTime=0;
const harborHours=['EARLY MORNING','LATE MORNING','HIGH SUN','MIDDAY','AFTERNOON','GOLDEN HOUR','SUNSET','TWILIGHT','MOONRISE','MIDNIGHT'];
const held={left:new Set(),right:new Set(),fire:new Set(),climb:new Set(),descend:new Set()};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), num=x=>String(x).padStart(6,'0'), two=x=>String(x).padStart(2,'0');
const saved=(key,fallback)=>{try{return localStorage.getItem(key)??fallback}catch{return fallback}};
const save=(key,v)=>{try{localStorage.setItem(key,String(v))}catch{}};
let best=Number(saved('pop-panic-best',0))||0, sound=saved('pop-panic-sound','on')==='on';
// Keep the record and HUD current, but don't enter synchronous Web Storage
// inside collision processing. Coalesce awards and flush on app backgrounding.
let bestDirty=false,bestSaveQueued=false;
function flushBest(){if(bestDirty){save('pop-panic-best',best);bestDirty=false;}}
function queueBestSave(){bestDirty=true;if(bestSaveQueued)return;bestSaveQueued=true;
 const write=()=>{bestSaveQueued=false;flushBest();};
 if(window.requestIdleCallback)requestIdleCallback(write,{timeout:1000});else setTimeout(write,100);
}
window.addEventListener('pagehide',flushBest);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushBest();});
const mixSettings={};
for(const k of ['fx','music']){
 const level=Number(saved('pop-panic-'+k+'-level',100)),bus=mixSettings[k]={enabled:saved('pop-panic-'+k+'-enabled','on')==='on',level:Number.isFinite(level)?clamp(level,0,100):100};
 const toggle=$(k+'-enabled'),slider=$(k+'-level'),out=$(k+'-percent');toggle.checked=bus.enabled;slider.value=bus.level;out.value=bus.level+'%';
 toggle.onchange=()=>{bus.enabled=toggle.checked;save('pop-panic-'+k+'-enabled',bus.enabled?'on':'off');syncAudio();};
 slider.oninput=()=>{bus.level=Number(slider.value);out.value=bus.level+'%';save('pop-panic-'+k+'-level',bus.level);syncAudio();};
}
// Apply one composite adjustment to the cabinet; the native settings dialog
// stays legible even at the extremes. The neutral midpoint uses no filter.
const baseline=k=>{const n=Number(saved('pop-panic-picture-'+k,50));return Number.isFinite(n)?clamp(n,0,100):50;};
const brightness=.5+baseline('brightness')/100,contrast=.5+baseline('contrast')/100,saturation=baseline('saturation')/50;
const presets={normal:1,vivid:1.15,cinematic:.9};
function choosePreset(mode){const s=saturation*presets[mode];$('cabinet').style.filter=brightness===1&&contrast===1&&s===1?'none':`brightness(${brightness}) saturate(${s}) contrast(${contrast})`;}
const storedPreset=saved('pop-panic-color-mode','normal'),preset=Object.prototype.hasOwnProperty.call(presets,storedPreset)?storedPreset:'normal';
for(const radio of document.querySelectorAll('[name="color-mode"]')){radio.checked=radio.value===preset;radio.onchange=()=>{choosePreset(radio.value);save('pop-panic-color-mode',radio.value);};}choosePreset(preset);
function busLevel(key){const bus=mixSettings[key];return sound&&bus.enabled?bus.level/100*(mode==='paused'?.6*(key==='music'?10**(-2/20):1):1):0;}
function sfx(key){playSample(key);}
function soundUI(){syncAudio(); $('option-sound').checked=sound; $('sound-icon').setAttribute('href',sound?'#i-speaker':'#i-muted');$('sound-text').textContent=sound?'Sound on':'Sound off';$('sound').setAttribute('aria-label',sound?'Mute sound':'Unmute sound');$('sound').setAttribute('aria-pressed',String(!sound));}
$('sound').onclick=()=>{sound=!sound;save('pop-panic-sound',sound?'on':'off');soundUI();if(sound)sfx('shot')};soundUI();
const androidGame=['file:///android_asset/index.html','file:///android_asset/index.html#recovery'].includes(location.href);
let lowGraphics=location.hash==='#recovery'||saved('pop-panic-low','off')==='on';
// Render resolution: Native follows the device (still capped at Full HD so
// QHD panels never pay extra), 720p caps the backing buffer at HD for about
// 2.25x less per-frame fill. Art ships at 720p density either way.

let reverseControls=saved('pop-panic-reverse','off')==='on';
function touchLayout(){
 $('option-reverse').checked=reverseControls;$('touch-strip').classList.toggle('reversed',reverseControls);
 for(const e of document.querySelectorAll('.move-side'))e.textContent=reverseControls?'right':'left';for(const e of document.querySelectorAll('.fire-side'))e.textContent=reverseControls?'left':'right';
}
touchLayout();$('option-reverse').onchange=()=>{clearAnalog();reverseControls=$('option-reverse').checked;save('pop-panic-reverse',reverseControls?'on':'off');touchLayout();};
const frameInterval=1000/60;
let nextRender=null,previousRefresh=null,refreshPeriod=null;
function renderDue(now){
 // tweak4 (user): presentation is capped at 60 FPS in every graphics mode and
 // never exceeds the panel (requestAnimationFrame is VSync-aligned); physics
 // still steps on every refresh exactly as before.
 // tweak6: real phones deliver refreshes with +-1-2 ms of timestamp jitter.
 // The panel period is a smoothed estimate (stalls ignored). A panel at or
 // under ~65 Hz (or a device too busy to refresh faster) paints EVERY refresh:
 // nothing is ever skipped there. Faster panels keep a fractional 60 FPS
 // deadline with half a refresh of tolerance, so jitter cannot push a due
 // frame to the next refresh. A 90/144 Hz panel necessarily alternates
 // refresh gaps when presenting an average of 60 FPS.
 const refresh=previousRefresh===null?null:now-previousRefresh;
 previousRefresh=now;
 if(refresh!==null&&refresh>2&&refresh<100)refreshPeriod=refreshPeriod===null?refresh:refreshPeriod+(refresh-refreshPeriod)*.1;
 if(refreshPeriod===null||refreshPeriod>=1000/65){nextRender=now+frameInterval;return true;}
 if(nextRender!==null&&now<nextRender-refreshPeriod/2)return false;
 if(nextRender===null||now-nextRender>frameInterval)nextRender=now;
 nextRender+=frameInterval;return true;
}
const fpsSwitch=$('option-fps'),fpsBadge=$('fps-counter');
let showFPS=saved('pop-panic-fps','on')==='on',fpsSince=null,fpsFrames=0;
function resetFPS(){fpsSince=null;fpsFrames=0;fpsBadge.hidden=!showFPS||mode!=='playing';$('fps-digits').textContent='—';}
function countPaint(now){
 if(fpsSince===null){fpsSince=now;return;}
 fpsFrames++;const elapsed=now-fpsSince;
 if(elapsed>=1000){$('fps-digits').textContent=Math.round(fpsFrames*1000/elapsed);fpsSince=now;fpsFrames=0;}
}
fpsSwitch.checked=showFPS;
fpsSwitch.onchange=()=>{showFPS=fpsSwitch.checked;save('pop-panic-fps',showFPS?'on':'off');resetFPS();};
function graphicsUI(){
 document.body.classList.toggle('low-graphics',lowGraphics);$('option-low').checked=lowGraphics;
 const tide=$('tide-sheet');
 if(lowGraphics)tide.removeAttribute('src');else if(!tide.getAttribute('src'))tide.src=tide.dataset.src;
 nextRender=previousRefresh=null;
}
graphicsUI();
$('option-sound').onchange=()=>$('sound').click();
$('option-low').onchange=()=>{lowGraphics=$('option-low').checked;save('pop-panic-low',lowGraphics?'on':'off');graphicsUI();renderScale=1;resize();};
// Browsers may decline a screen lock (policy / battery); the Android shell
// independently sets keepScreenOn on its visible WebView.
let screenLock=null,requestingLock=false;
function shouldKeepAwake(){return !document.hidden&&!document.body.classList.contains('quit-confirmed');}
async function syncScreenLock(){
 if(!navigator.wakeLock)return;
 if(!shouldKeepAwake()){if(screenLock)await screenLock.release().catch(()=>{});return;}
 if(requestingLock||(screenLock&&!screenLock.released))return;
 requestingLock=true;
 try{const lock=await navigator.wakeLock.request('screen');screenLock=lock;
   lock.addEventListener('release',()=>{if(screenLock===lock)screenLock=null;});
   if(!shouldKeepAwake())await lock.release();
 }catch{}finally{requestingLock=false;}
}
window.addEventListener('pageshow',syncScreenLock);document.addEventListener('visibilitychange',syncScreenLock);
window.addEventListener('pointerdown',syncScreenLock,{once:true});
const quitModal=$('quit-modal'),returnModal=$('return-modal');
$('quit-game').onclick=()=>{if(mode==='ready')quitModal.showModal();};
$('cancel-quit').onclick=()=>quitModal.close();
quitModal.onclose=()=>{document.body.classList.remove('quit-confirmed');$('quit-title').textContent='Quit and close application?';$('cancel-quit').textContent='Cancel';$('confirm-quit').hidden=false;syncMusic();syncScreenLock();};
$('confirm-quit').onclick=()=>{
 if(mode!=='ready'||!quitModal.open)return;
 document.body.classList.add('quit-confirmed');syncMusic();syncScreenLock();
 if(androidGame){location.href='poppanic:quit';return;}
 // Browsers may refuse to close a user-opened tab. Leave it quiet and escapable.
 $('quit-title').textContent='You can now close this tab.';$('confirm-quit').hidden=true;$('cancel-quit').textContent='Return to menu';$('cancel-quit').focus();window.close();
};
$('options').onclick=()=>{$('options-modal').showModal();syncOptionRail();};
$('options-done').onclick=()=>$('options-modal').close();
const shownHUD={};
function updateHUD(all=false){const n=Math.max(0,Math.ceil(time));if(n!==shownTime){$('timer-digits').textContent=n;$('timer').classList.toggle('urgent',n<=15);shownTime=n;}if(!all)return;
  for(const [id,value] of [['score',score],['best',best]])if(shownHUD[id]!==value){$(id==='score'?'score-digits':id).textContent=num(value);shownHUD[id]=value;}
  if(shownHUD.stage!==stage){$('stage-digits').textContent=two(stage+1);
    $('location').textContent=(world===2?harborHours:worldHours[worldKey()])[stage];shownHUD.stage=stage;}
  if(shownHUD.continues!==continuesLeft){$('continues-digits').textContent=continuesLeft;shownHUD.continues=continuesLeft;}
  if(shownHUD.lives!==lives){$('lives').innerHTML=Array.from({length:maxLives},(_,i)=>`<svg aria-hidden="true" class="${i>=lives?'lost':''}"><use href="#i-heart${i>=lives?'-empty':''}"/></svg>`).join('');$('lives').setAttribute('aria-label',lives+' lives');shownHUD.lives=lives;}
}
const maxLives=5,lifeMilestones=[20000,100000,1000000];
function lifeProgress(){const next=lifeMilestones.find(mark=>mark>score);
 return next?`${(next-score).toLocaleString('en-US')} points to next extra life`:'All 3 score milestones reached';
}
function gainLife(){lives=Math.min(maxLives,lives+1);}
// Boost durations are fixed, not random. A green aura always runs 4 s -- it is
// the gold clock too, so gold never lasts anything else. Forming gold from
// either order restarts that clock, which is why picking blue over a nearly
// expired green still buys the full 4 s.
const greenSeconds=4,goldSeconds=greenSeconds;
// tweak2 round 13 (user): after the blue shield breaks, after a life is lost and
// at time-up with an aura on, Marcos is immune to EVERYTHING for 2 s (round 16:
// not when gold ends; V5-tweak1: not when green ends either): no ball
// hit, no gull slow, no poop jam (invul > 0). The clock and speed boots do not
// grant it. The protection ring shows whenever no blue/green/gold aura does.
const heroGraceSeconds=2;
function grantHeroGrace(){invul=Math.max(invul,heroGraceSeconds);}
// A clock that lands while a slow-motion is already running does not stack and
// must not be wasted: it refills the countdown instead.
const clockSeconds=3;
function points(n){const before=score;score+=n;for(const mark of lifeMilestones)if(before<mark&&score>=mark)gainLife();if(!devStageTesting&&score>best){best=score;queueBestSave()}updateHUD(true);}
// Preserve the existing player collision bounds and projectile/pickup anchors.
// The 2D artwork is visual only and does not change these gameplay dimensions.
// PopAttackV2NewModels-tweak1: the drawing is 15% bigger (1.1 -> 1.265) and the
// hitbox 10% bigger (1.1 -> 1.21). HERO_SCALE drives the drawing, shadow, walk
// stride and auras; HERO_HIT_SCALE drives every body-extent / collision value.
// tweak7 (user): Marcos 5% smaller, drawing and hitbox alike (1.265 -> 1.20175,
// 1.21 -> 1.1495). Walk/climb speeds are unchanged.
// tweak2: HERO_HAZARD shrinks only what hurts Marcos (balls, gulls) by 5%;
// his drawn size, head clearance and pickup reach are unchanged.
const HERO_HAZARD=.95;
const HERO_SCALE=1.265*.95, HERO_HIT_SCALE=1.21*.95, heroHeight=57.2*HERO_HIT_SCALE, heroHitHalfWidth=11.88*HERO_HIT_SCALE, heroHitHeadInset=5.5*HERO_HIT_SCALE, heroHitFootInset=2.2*HERO_HIT_SCALE;
const auraBallColor=2,normalBallColors=[0,1,3,4,5,6,7],arrowSpeed=289.26;   // tweak2: 10% slower than 321.4 (itself 7% under the original 345.6)
function newBall(x,y,k,dir,c,vy=-10,rate=1,stride=138+20*(3-k)){const b={x,y,k,rate,stride,dx:dir*stride,dy:vy,c:k===0?0:(c!=null&&c!==auraBallColor?c:normalBallColors[Math.floor(Math.random()*normalBallColors.length)]),r:sizes[k]};if(world===0){b.dx=dir*stride*.8;b.dy=-stride*.6;b.hexAngle=0;b.hexSpin=dir*HEX_OMEGA;}return b;}
// Horizontal world units per second. Boots set a cap, not a stacking multiplier.
// Walking: V2 was 20% slower than V1 (123.2 / 154 -> 98.56 / 123.2); tweak1 is
// another 15% slower. The walk animation follows the distance walked.
const playerBaseSpeed=83.776, playerBoostSpeed=104.72, pickupGroundSeconds=5;
const pickupRadius=18, upgradeIcon=$('upgrade-icon');
const speedAuraIcon=$('speed-aura-icon'), auraIcon=$('aura-icon'), breakTime=.54;
let greenCycle=0; // A fresh green pickup opens a new contact-split window.
let bombTwinDue=false;   // a caught bomb still owes one twin-beam drop from its splits
let resumeHold=0,bombIn=0,bombFlash=0,ballStartHold=0,clockLeft=0,greenLeft=0,overtime=false;
let pickups=[], dropPlan, popCount=0, shield=false, breakLeft=0, breakX=0, twinArrows=false, speedBoots=false;
function setTwinArrows(active){
 twinArrows=active;field.dataset.twin=String(active);

}
function updatePickup(dt){
 for(let i=pickups.length-1;i>=0;i--){
   // Items rest on a deck or intact glass under them (deckFloorUnder), else the
   // quay; when that glass is shot, the next frame finds no support and it falls.
   const p=pickups[i],rest=deckFloorUnder(p.x,p.y+pickupRadius)-pickupRadius,grounded=p.y>=rest-1e-6;p.dy+=360*(p.fallFactor??1)*dt;p.y=Math.min(rest,p.y+p.dy*dt);
   if(p.y===rest)p.dy=0;
   if(grounded){p.groundTime+=dt;if(p.groundTime+1e-9>=pickupGroundSeconds){pickups.splice(i,1);continue;}}
   if(Math.abs(p.x-player.x)>10.5+pickupRadius || p.y-pickupRadius>player.feet || p.y+pickupRadius<player.feet-heroHeight)continue;
   // Green on active green is inert: no restart and no +500 (the player asked for
   // +500, see below). Green on GOLD refills the gold clock to a full 4 s and pays
   // nothing. Both decisions have to be made before the generic duplicate test,
   // which would otherwise either skip the timer or award 500 on its own.
   const greenOnGold=p.kind==='green'&&greenLeft>0&&shield;
   if(greenOnGold){greenLeft=goldSeconds;greenCycle++;}   // fresh set of poppable balls
   // Blue arriving while green is still running forms gold -- and gold always gets
   // a full clock, whichever order the two were collected in.
   const blueOnGreen=p.kind==='shield'&&!shield&&greenLeft>0;
   if(blueOnGreen)greenLeft=goldSeconds;
   const duplicate=p.kind==='bomb'?bombIn>0:p.kind==='life'?false:p.kind==='clock'?false
     :p.kind==='green'?greenLeft>0   // green on green: inert, +500, no greenCycle bump
     :p.kind==='shield'?shield:p.kind==='speed'?speedBoots:twinArrows;
   // A green-on-gold refill and a blue-on-green gold formation are neither inert
   // duplicates nor ordinary pickups: they charge the gold clock, nothing else.
   const goldFormed=greenOnGold||blueOnGreen;
   const full=p.kind==='life'&&lives===maxLives;
   let bombNow=false;
   if(duplicate&&!goldFormed)points(500);   // a gold refill pays nothing
   else if(p.kind==='life'){if(full)points(10000);else{gainLife();updateHUD(true);}}
   else if(p.kind==='bomb'){bombNow=balls.some(b=>b.k>0);
     // Only tiny balls left: the bomb pops the one nearest Marcos (normal score).
     if(!bombNow&&balls.length){let n=0;for(let j=1;j<balls.length;j++)if(Math.abs(balls[j].x-player.x)<Math.abs(balls[n].x-player.x))n=j;pop(n);}}
   else if(p.kind==='clock')clockLeft=clockSeconds;
   else if(p.kind==='green'){greenCycle++;greenLeft=greenSeconds;gullSlow=shotLock=0;}
   else if(p.kind==='shield')shield=true;
   else if(p.kind==='speed')speedBoots=true;
   else setTwinArrows(true);
   // A gold refill/formation still sounds like a pickup -- it is the one duplicate
   // case with something to celebrate -- but it shows no label.
   pickups.splice(i,1);if(!duplicate||goldFormed)sfx(({shield:'reload',green:'reload',arrows:'reload',bomb:'blast',clock:'clock',speed:'boots'})[p.kind]||'bark');
   if(bombNow){bombTwinDue=true;bombWave(0);}
   if(!goldFormed&&(duplicate||!['bomb','green','clock'].includes(p.kind)))labels.push({x:player.x,y:player.feet-heroHeight-9.3,t:1,text:duplicate?'+500':full?'+10000':p.kind==='life'?'+1 LIFE':p.kind==='shield'?'SHIELD':p.kind==='speed'?'SPEED BOOTS':'TWIN BEAMS'});
 }
}
// One merged backdrop per stage. The harbour art (1280x720, stretched to the
// field exactly like the CSS background) gets the .scene-shade skylight and
// contact gradients baked in, so the field fill, art and shade no longer
// stack as three full-screen layers. The art URL comes from the stylesheet
// (a file path in the APK, a data URL in the browser build), so the CSS stays
// the single source and the fallback until the canvas is painted.
const backdrop=$('backdrop'),backdropCtx=backdrop.getContext('2d',{alpha:false});let backdropToken=0;
// Paint one stage's harbor art plus its CSS-matching sky key and floor shade
// into a backdrop-sized 2D context. Shared by the live paint and the
// stage-clear pre-render of the next stage (stage-warm.js).
// parts: bit 1 the picture, 2 the sky key, 4 the floor shade. The clear-time
// pre-render (stage-warm.js) paints them on separate frames; 7 is all at once.
function paintBackdropArt(c,w,h,img,config,parts=7){
 const [lx,ly]=config.light,sky=config.sky;
 c.setTransform(1,0,0,1,0,0);if(parts&1)c.drawImage(img,0,0,w,h);
 // .harbor-view applies scaleX(1.02) about its centre, but the shade spanned
 // the unscaled field: pre-shrink the shade so it lands where it did.
 c.translate(w/2,0);c.scale(1/1.02,1);c.translate(-w/2,0);
 // radial-gradient(ellipse 45% 68% at key, sky+30, transparent 85%), with
 // a transparent end of the same colour to match CSS premultiplied blending.
 if(parts&2){const r=parseInt(sky.slice(1,3),16),g=parseInt(sky.slice(3,5),16),b=parseInt(sky.slice(5,7),16);
 c.save();c.translate(lx*w,ly*h);c.scale(.45*w,.68*h);
 const key=c.createRadialGradient(0,0,0,0,0,1);key.addColorStop(0,`rgba(${r},${g},${b},${0x30/255})`);key.addColorStop(.85,`rgba(${r},${g},${b},0)`);
 c.fillStyle=key;c.fillRect(-4,-4,8,8);c.restore();}
 // linear-gradient(0deg,#10112645,transparent 17%,transparent 84%,#2436501a)
 if(parts&4){const floor=c.createLinearGradient(0,h,0,0);floor.addColorStop(0,`rgba(16,17,38,${0x45/255})`);floor.addColorStop(.17,'rgba(16,17,38,0)');
 floor.addColorStop(.84,'rgba(36,54,80,0)');floor.addColorStop(1,`rgba(36,54,80,${0x1a/255})`);
 c.fillStyle=floor;c.fillRect(-w,0,3*w,h);}
 c.setTransform(1,0,0,1,0,0);
}
function finishBackdrop(){
 const w=backdrop.width;tideBase.getContext('2d').drawImage(backdrop,0,TIDE_Y0,w,TIDE_H,0,0,w,TIDE_H);tideDrawn=-1;
 field.classList.add('backdrop-merged');
}
// tweak2 (user): a backdrop pre-rendered during the previous stage's clear is
// copied in synchronously; otherwise decode and paint as before.
let preBackdrop=null;
function paintBackdrop(config){
 const token=++backdropToken;field.classList.remove('backdrop-merged');tideDrawn=null;
 const pre=preBackdrop;preBackdrop=null;
 if(pre&&pre.stage===stage&&pre.canvas.width===backdrop.width&&pre.canvas.height===backdrop.height){
   backdropCtx.setTransform(1,0,0,1,0,0);backdropCtx.drawImage(pre.canvas,0,0);finishBackdrop();return;}
 const url=/url\(["']?(.*?)["']?\)/.exec(getComputedStyle(document.querySelector('.coastal-art')).backgroundImage);
 if(!url)return;const img=new Image();img.src=url[1];
 img.decode().then(()=>{if(token!==backdropToken)return;
   paintBackdropArt(backdropCtx,backdrop.width,backdrop.height,img,config);finishBackdrop();
 }).catch(()=>{});
}
function loadStage(){stageFault=false;resetGulls();resetDog();const config=stages[stage];$('scenery').dataset.clock=stage+1;field.style.setProperty('--key-x',100*config.light[0]+'%');field.style.setProperty('--key-y',100*config.light[1]+'%');field.style.setProperty('--key-color',config.sky+'30');paintBackdrop(config);heartTime=0;lifeGrace=false;cheerTime=0;time=90+9*Math.max(0,stage-4);invul=0;player={x:W/2,feet:ground,climb:null,deck:null,falling:false,dy:0,face:1,moving:false};const bag=[];balls=config.balls.map(([x,y,k,d])=>{
   if(!bag.length)bag.push(...normalBallColors);
   const [color]=bag.splice(Math.floor(Math.random()*bag.length),1);
   return newBall(clamp(x*W,sizes[k],W-sizes[k]),y,k,d,color);});if(!adoptNextBricks())buildBricks();balls.forEach(clearSpawn);dropPlan=planDrops(stage,balls);popCount=0;
 arrowBreaks.length=0;clearAura=0;shownHUD.stage=-1;pickups=[];resumeHold=bombFlash=bombIn=ballStartHold=clockLeft=greenLeft=0;bombTwinDue=false;overtime=false;speedBoots=false;shield=false;breakLeft=0;setTwinArrows(false);shots=[];reels=[];pops=[];labels=[];updateHUD(true);}
function releaseAll(){clearAnalog();for(const key in held)held[key].clear();if(player)player.moving=false;}
// A thrown canvas/WebView error used to kill the only rAF callback while
// the media player kept running. Keep the UI usable without auto-spending a continue.
let stageFault=false,entryScore=0,entryLives=3,pausedFrom='playing';
function recoverStage(error){
 console.error('Stage '+(stage+1)+' / '+mode,error);save('pop-panic-last-fault',JSON.stringify({stage:stage+1,mode,error:String(error),stack:String(error?.stack||'').slice(0,1200)}));
 stageFault=true;setMode('paused');$('action').textContent='Retry stage';$('message').textContent='The stage was interrupted. Retry without using a continue, or return to the main menu.';
}

function canPause(){return mode==='playing'||mode==='countdown'||mode==='clear';}
function setMode(next){if(next==='paused'&&canPause())pausedFrom=mode;mode=next;signSweep=null;$('next-stage').hidden=!(next==='clear'&&canEnterNextStage());syncAudio();resetFPS();field.dataset.mode=next;document.body.dataset.mode=next;releaseAll();$('overlay').hidden=next==='playing'||next==='knockout'||next==='world';$('pause').setAttribute('aria-label',next==='paused'?'Resume game':'Pause game');$('pause-icon').setAttribute('href',next==='paused'?'#i-play':'#i-pause');if(next==='playing'||next==='knockout'||next==='world')return;
 const copy={ready:['','POP <em>ATTACK</em>','','START GAME'],paused:['','GAME <em>PAUSED</em>','','RESUME GAME'],countdown:[`STAGE ${two(stage+1)} · ${stages[stage].name}`,'3','',''],clear:['STAGE COMPLETE','STAGE <em>CLEAR!</em>',stage<stages.length-1?`Up next: ${stages[stage+1].name}`:world<worldKeys.length-1?`Up next: World ${world+2} · ${worldNames[world+1][0]+worldNames[world+1].slice(1).toLowerCase()}`:'All ten stages complete','NEXT STAGE'],over:['','GAME <em>OVER</em>',`${finalMessage} Score: ${num(score)}. ${continuesLeft?`Continues left: ${continuesLeft}.`:'No continues left.'}`,continuesLeft?'Continue?':'Play again'],won:['ALL TEN STAGES CLEAR','Congratulations, you cleared this world',`Current score: ${num(score)}`,'PLAY AGAIN']}[next];
 if(next==='clear'||next==='won')$('life-progress-text').textContent=lifeProgress();
 $('eyebrow').innerHTML=`<i></i> ${copy[0]} <i></i>`;$('headline').innerHTML=copy[1];signSweep=null;if(next!=='countdown'&&next!=='ready'&&next!=='paused'){signSweep=document.createElement('span');signSweep.className='sign-sweep';signSweep.ariaHidden='true';$('headline').append(signSweep);paintShimmer(performance.now(),true);}$('message').textContent=copy[2];$('action').textContent=copy[3];$('main-menu').textContent=next==='paused'?'Quit to main menu':'Main menu';
}
function activity(){
 if(returnModal.open||$('quit-modal').open||$('help-modal').open||$('options-modal').open||$('world-modal').open)return;
 if(mode==='paused'){resumeGame();return;}
 const continuing=mode==='over'&&continuesLeft>0;
 if(continuing)continuesLeft--;
 else if(mode==='ready'||mode==='won'||mode==='over'){devStageTesting=false;continuesLeft=maxContinues;score=0;stage=0;worldGold={};resetRandomBrickLives();setWorld(startWorld());}
 else return;
 // A fresh run or continue also renews the roll for the starting stage.
 kikaHeartDropped=false;kikaHeartRollStage=-1;lives=3;
 if(continuing)beginStage();else{warmEnergyAssets();worldTime=0;briefWarm=0;last=performance.now();setMode('world');sfx('bark');}
}
// V5-tweak1 (user): a fresh run (START GAME, Play again, Enter) shows the
// animated How to play first -- always, skippable -- and the tutorial calls
// activity() itself when it ends. Continues, resume and the other modes go
// straight to activity() exactly as before. tutorial.js owns #help-modal.
// V6-tweak1: a fresh run first opens the pixel travel map (worlds.js), then
// the tutorial as before.
function startOrTutorial(){const fresh=mode==='ready'||mode==='won'||(mode==='over'&&!continuesLeft);
 if(fresh&&WorldMap.wanted()&&!(returnModal.open||$('quit-modal').open||$('help-modal').open||$('options-modal').open||$('world-modal').open)){WorldMap.open({done:startAfterPick});return;}
 startAfterPick();}
function startAfterPick(){const fresh=mode==='ready'||mode==='won'||(mode==='over'&&!continuesLeft);
 if(fresh&&window.PopTutorial&&PopTutorial.wanted()&&!(returnModal.open||$('quit-modal').open||$('help-modal').open||$('options-modal').open||$('world-modal').open)){PopTutorial.open('start',activity);return;}
 activity();}
function resumeGame(){if(stageFault){canvas.width=canvas.width;score=entryScore;lives=entryLives;beginStage();return;}if(pausedFrom==='countdown'||pausedFrom==='clear'){last=performance.now();setMode(pausedFrom);if(mode==='countdown')advanceCountdown(0);return;}resumeHold=1;setMode('playing');}
function togglePause(){if(returnModal.open||$('quit-modal').open||$('help-modal').open||$('options-modal').open||$('world-modal').open)return;if(canPause())setMode('paused');else if(mode==='paused')resumeGame();}
function returnToTitle(){devStageTesting=false;continuesLeft=maxContinues;stage=0;score=0;lives=3;setWorld(2);loadStage();setMode('ready');$('primary').focus();}
$('main-menu').onclick=()=>{if(mode==='paused')returnModal.showModal();else if(mode==='over')returnToTitle();};
$('cancel-return').onclick=()=>returnModal.close();
$('confirm-return').onclick=()=>{if(mode==='paused'&&returnModal.open){returnModal.close();returnToTitle();}};
$('primary').onclick=startOrTutorial;$('pause').onclick=togglePause;
$('help').onclick=()=>{if($('options-modal').open||$('world-modal').open)$('options-modal').close();if(canPause())setMode('paused');if(window.PopTutorial)PopTutorial.open('manual')};
// Android supplies native immersive sticky mode. Browsers only grant real
// fullscreen after a gesture; otherwise the cabinet fills their viewport.
function enterFullscreen(){if(!androidGame&&!document.fullscreenElement&&document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(()=>{});}
$('primary').addEventListener('click',enterFullscreen);


const keys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'fire',KeyW:'fire',ArrowUp:'climb',KeyE:'climb',ArrowDown:'descend',KeyS:'descend'};
const pressed=(axis,id)=>{held[axis].add(id);if(axis==='fire')fire();else if(axis==='climb'&&!resumeHold)useStairs()};
const unpress=(axis,id)=>{held[axis].delete(id);};
window.addEventListener('keydown',e=>{if(returnModal.open||$('quit-modal').open||$('help-modal').open||$('options-modal').open||$('world-modal').open||$('dev-stage-dialog').open)return;
 if(['Enter','KeyP','Escape'].includes(e.code)&&!e.repeat){if(e.code==='Enter'){if(e.target.tagName==='BUTTON')return;if(mode!=='playing'){e.preventDefault();startOrTutorial()}}else if(mode==='paused'||canPause()){e.preventDefault();togglePause()}return;}
 const axis=keys[e.code];if(!axis)return;if(e.code==='Space'&&mode!=='playing'&&e.target.tagName==='BUTTON')return;e.preventDefault();if(!e.repeat&&mode==='playing')pressed(axis,e.code);});
window.addEventListener('keyup',e=>{const axis=keys[e.code];if(axis)unpress(axis,e.code)});
bindAnalog($('cabinet'));
function autoPause(){if(canPause())setMode('paused');else releaseAll()}
window.addEventListener('blur',autoPause);document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden)autoPause()});window.panicPause=autoPause;
// The cap is an upper bound, not an instruction to upscale small screens.
// Apply the same scale on both axes, swapping the limits in portrait, so wide
// or tall viewports retain their layout and never stretch the game world.
// With all art shipped at 720p density, native rendering up to Full HD is
// cheap, so there is no separate performance mode any more.
const maxRenderLong=1920,maxRenderShort=1080;
function renderBufferSize(width,height,density){
 const landscape=width>=height,limitW=landscape?maxRenderLong:maxRenderShort,
       limitH=landscape?maxRenderShort:maxRenderLong;
 const scale=Math.min(density,limitW/width,limitH/height);
 return [Math.max(1,Math.min(limitW,Math.round(width*scale))),
         Math.max(1,Math.min(limitH,Math.round(height*scale)))];
}
function resize(){const r=field.getBoundingClientRect();if(!r.width||!r.height)return;oldW=W;W=H*r.width/r.height;
 // CSS layout and gameplay remain in world units. Follow native DPR until the
 // physical backing buffer reaches the orientation-aware Full HD bounds.
 dpr=window.devicePixelRatio||1;const [fullW,fullH]=renderBufferSize(r.width,r.height,dpr);
 const w=fullW,h=fullH;
 // When rotating, shrink first: growing width while the old portrait height
 // is still allocated could briefly create a 1920x1920 backing surface.
 if(canvas.width>w)canvas.width=w;if(canvas.height>h)canvas.height=h;
 if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
 if(W===oldW)return;
 if(player)player.x=clamp(player.x*W/oldW,14,W-14);if(player)planStairs();for(let $i1=0,$a1=balls,b;$i1<$a1.length&&((b=$a1[$i1]),true);$i1++)b.x=clamp(b.x*W/oldW,b.r,W-b.r);for(let $i2=0,$a2=gulls,g;$i2<$a2.length&&((g=$a2[$i2]),true);$i2++)g.x*=W/oldW;for(let $i3=0,$a3=snacks,p;$i3<$a3.length&&((p=$a3[$i3]),true);$i3++)p.x=clamp(p.x*W/oldW,snackRadius,W-snackRadius);for(let $i4=0,$a4=pickups,p;$i4<$a4.length&&((p=$a4[$i4]),true);$i4++)p.x=clamp(p.x*W/oldW,pickupRadius,W-pickupRadius);breakX*=W/oldW;heartX*=W/oldW;for(const s of [...shots,...reels])s.x*=W/oldW;}
if(window.ResizeObserver)new ResizeObserver(resize).observe(field);else window.addEventListener('resize',resize);
// Some WebViews do not notify ResizeObserver or matchMedia on a density-only
// switch. Read DPR twice a second, without forcing layout when it is unchanged.
let nextDensityCheck=0;
function checkDisplayDensity(now){if(now<nextDensityCheck)return;nextDensityCheck=now+500;if((window.devicePixelRatio||1)!==dpr)resize();}
// Movement-driven shooting (user-confirmed): standing still fires the
// vertical two-hand shot; walking fires a 45-degree diagonal beam in the
// walking direction from the LEADING one-arm pose — moving left uses the
// viewer-left arm (-1, mirrored bake) and an up-left beam, moving right
// the viewer-right arm (+1, unmirrored) and an up-right beam. The value
// is both the visual pose and the beam direction. A latched ladder always
// keeps the back-facing vertical shot.
function aimShotPose(){
 if(player.climb)return 0;
 const x=analog.dirX+Number(held.right.size>0)-Number(held.left.size>0);
 return x?Math.sign(x):0;
}
function fire(){
 // tweak2: a beam frees its slot the moment it makes contact (or leaves the
 // screen); its short retract animation no longer blocks the next shot.
 if(mode!=='playing'||resumeHold>0||player.climb?.transfer)return;
 if(shotLock>0){sfx('error');return;}
 if(shots.length>=(twinArrows?2:1))return;
 const gold=twinArrows&&shots.some(s=>!s.gold);
 const pose=aimShotPose(),origin=heroShotOrigin(pose);
 // The pose doubles as beam direction: vertical shots start at the feet line;
 // walking diagonals keep their raised-leading-palm origin.
 // heroX: where Marcos stood when he fired (tweak1 diagonal light, below).
 // tweak2 round 11 (user): fired from a ladder, the beam rises through that
 // shaft's hatch in the top deck (the 36-unit opening above the rail).
 const climb=player.climb,hatch=climb?{deck:climb.deck,x0:edgeOf(climb.deck,climb.side)-shaftHalf,x1:edgeOf(climb.deck,climb.side)+shaftHalf}:null;
 shots.push({gold,base:player.feet-1,x:origin.x,originY:origin.y,tip:origin.y,travel:0,dir:pose,age:0,heroX:player.x,hatch});
 player.heroShotAt=tick; // The beam has already launched at this fixed origin.
 if(typeof heroReactShot==='function')heroReactShot(pose);
 sfx('bow');
}
// tweak2 (user): an item lands on the deck under the point it was dropped
// from. The deck test used the item's own bottom edge, so an item from a
// small ball resting on a deck (ball bottom on the deck, item 18 tall) began
// below the deck top and fell through to the quay -- most visible with bomb
// splits, which pop balls wherever they bounce. The drop point (ball centre,
// brick, gull) decides the deck now; the item starts sitting on it.
function dropBoost(kind,x,y,fallFactor=1){if(overtime&&kind!=='life')return;
 x=clamp(x,pickupRadius,W-pickupRadius);y=Math.min(y,ground-pickupRadius,deckFloorUnder(x,y+6)-pickupRadius);   // decks at or below the drop point (the helper allows 6 above its probe)
 pickups.push({kind,x,y,dy:0,groundTime:0,fallFactor});}
function pop(i,pulse=false,eaten=false){const b=balls[i];
 // V5.2: Kika's bites get the same pop burst as beam hits (the chew-era
 // ghost overlay that replaced it is gone). She pops and it disappears.
 pops.push({x:b.x,y:b.y,r:b.r,k:b.k,c:pulse&&greenLeft<=0?0:visibleBallColor(b),angle:Math.random()*Math.PI*2,age:0});const value=eaten?150:[80,120,170,250][b.k];if(!pulse){labels.push({x:b.x,y:b.y,t:.65,text:`+${value}`});points(value);sfx('balloon');}
 const kind=dropPlan.get(++popCount);
 // The bite consumes its pop slot but never awards the planned arrow/bomb reward.
 if(eaten){
   if(!overtime&&b.k===0&&!kikaHeartDropped&&kikaHeartRollStage!==stage){
     kikaHeartRollStage=stage; // A miss spends this stage’s chance, not the run’s.
     if(Math.random()<kikaHeartChance){kikaHeartDropped=true;dropBoost('life',b.x,b.y);}
   }
 }
 else if(b.k>0&&!overtime){
   if(kind)dropBoost(kind,b.x,b.y);
   if(bombTwinDue)bombTwinDrop(b,kind,pulse);
 }
 balls.splice(i,1);
 if(b.k===0)return value;
 // Screen Y increases downward. Both children launch upward regardless of
 // the parent velocity or whether an arrow, bomb, or body hit caused the split.
 const child=b.k-1,r=sizes[child],launchY=-bounce[child]*.63;
 for(const dir of [-1,1]){
   const piece=newBall(clamp(b.x+dir*r*.49,r,W-r),b.y,child,dir,b.c,launchY,b.rate*.97,b.stride);
   piece.goldCycle=b.goldCycle;balls.push(piece);
 }
 return value;
}
function moveBall(b,dt){
 dt*=b.rate; // Slow the whole trajectory without flattening its rebound.
 b.dy+=gravity*dt;b.y+=b.dy*dt;b.x+=b.dx*dt;
 if(b.x<b.r||b.x>W-b.r){b.dx=b.x<b.r?Math.abs(b.dx):-Math.abs(b.dx);b.x=clamp(b.x,b.r,W-b.r);}
 if(b.y>=ground-b.r){b.y=ground-b.r;b.dy=-bounce[b.k];}
 if(b.y<b.r){b.y=b.r;b.dy=Math.abs(b.dy)*.8;}
}
function finish(reason){finalMessage=reason;setMode('over');}
// Work backwards over the original balls: children join the *next* wave.
// The initial wave is invoked directly on pickup; later waves keep the same
// one-second interval and compensate for any fractional timer overshoot.
// A caught bomb guarantees one twin beam, from one of the splits it causes.
// Each bomb pop of a bigger ball is a candidate unless the stage already
// planned an item on it (the twin beam is extra, never a replacement). The
// pick is uniform over the bomb's remaining candidates: every bigger ball of
// size k still owes 2^k-1 pops, and the planned slots among them are skipped.
// A planned twin beam among the splits (already dropped or still to come)
// satisfies the guarantee. If the last
// bigger ball goes without the drop (all slots planned, or a beam/aura took
// the final pop), that last pop drops it anyway, beside any planned item.
function bombTwinDrop(b,kind,pulse){
 if(kind==='arrows'){bombTwinDue=false;return;}
 const owed=balls.reduce((n,q)=>q.k>0?n+2**q.k-1:n,0);
 if(owed<=1){bombTwinDue=false;dropBoost('arrows',kind?b.x+(b.x<W/2?1:-1)*pickupRadius*2:b.x,b.y);return;}
 if(!pulse||kind)return;
 let free=owed;
 for(const [slot,k] of dropPlan)if(slot>popCount&&slot<popCount+owed){if(k==='arrows')return;free--;}
 if(Math.random()*free<1){bombTwinDue=false;dropBoost('arrows',b.x,b.y);}
}
function bombWave(overshoot){
 let award=0;for(let i=balls.length-1;i>=0;i--)if(balls[i].k>0)award+=pop(i,true);
 bombFlash=popDuration;points(award);sfx('balloon');bombIn=balls.some(b=>b.k>0)?1+overshoot:0;
}
function advanceBomb(dt){
 bombFlash=Math.max(0,bombFlash-dt);
 if(!bombIn)return;
 if(!balls.some(b=>b.k>0)){bombIn=0;return;}
 bombIn-=dt;if(bombIn>1e-9)return;
 bombWave(bombIn);
}
// Compact short-lived sprites in place; keep their ordering for blending.
function retain(list,alive){let w=0;for(let i=0;i<list.length;i++)if(alive(list[i]))list[w++]=list[i];list.length=w;}
function resolveAuraContact(){
 if(!greenLeft||!shield)return;
 // Only fused gold has offensive contact. Green alone still grants immunity.
 // Work backwards over original balls only. Descendants inherit the stamp
 // even through a later arrow/bomb split; independent balls stay eligible.
 for(let i=balls.length-1;i>=0;i--){const b=balls[i];
   if(b.goldCycle!==greenCycle&&touchesGoldAura(b)){
     b.goldCycle=greenCycle;pop(i);
   }
 }
}
function step(dt){
 if(!lowGraphics){bayTime+=dt;advanceDolphins(dt);}
 if(mode==='playing'&&resumeHold>0){const held=Math.min(dt,resumeHold);resumeHold=Math.max(0,resumeHold-held);dt-=held;if(resumeHold<1e-9)resumeHold=0;if(dt<1e-9)return;}
 tick+=dt;for(let $i5=0,$a5=pops,p;$i5<$a5.length&&((p=$a5[$i5]),true);$i5++)p.age+=dt;if(pops.length)retain(pops,p=>p.age<popDuration);for(let $i6=0,$a6=labels,p;$i6<$a6.length&&((p=$a6[$i6]),true);$i6++){p.t-=dt;p.y-=34*dt}if(labels.length)retain(labels,p=>p.t>0);
 if(mode==='playing'||mode==='knockout'||mode==='clear'){heartTime=Math.max(0,heartTime-dt);advanceRubble(dt);advanceArrowBreaks(dt);}
 if(mode==='knockout'){if(typeof advanceHeroEffects==='function')advanceHeroEffects(dt);const previous=knockoutTime;knockoutTime+=dt;if(previous<.42&&knockoutTime>=.42)syncMusic();if(knockoutTime>=knockoutDuration)finish('Out of lives.');return;}
 if(mode==='playing'||mode==='clear')advanceSnackBreaks(dt);
 if(mode!=='playing')return;
 time=Math.max(0,time-dt);updateHUD();if(!time&&!overtime){if(shield||greenLeft>0)grantHeroGrace();overtime=true;bombTwinDue=false;bombFlash=bombIn=clockLeft=greenLeft=0;shield=speedBoots=false;breakLeft=0;setTwinArrows(false);shots=[];reels=[];retain(pickups,p=>p.kind==='life');}
 invul=Math.max(0,invul-dt);greenLeft=Math.max(0,greenLeft-dt);breakLeft=Math.max(0,breakLeft-dt);
 // V5-tweak1 (user): an aura running out never grants the 2 s any more. Green
 // ending leaves Marcos hittable at once; gold ending leaves the blue shield
 // (round 16). The 2 s still follows a lost life, a broken shield and time-up.
 const oldHeroX=player.x,oldHeroFeet=player.feet,wasHeroClimbing=!!player.climb,wasHeroFalling=!!player.falling;
 // A successful shot locks only player-controlled movement for 50 ms. If
 // recovery ends within this tick, use the remaining fraction for movement;
 // the visual shot pose and the rest of the world continue independently.
 const controlDt=Math.max(0,dt-heroControlLockRemaining());
 // Walking speed is constant: the stick is a direction switch -- its latched
 // sign (analog.dirX) flips only across the center, never through a stop
 // band -- not a throttle. The full analog vector still aims the beam.
 const n=controlDt?clamp(Number(held.right.size>0)-Number(held.left.size>0)+analog.dirX,-1,1):0;
 // Any movement, climb or descent input cuts a vertical shot's pose (after the lock).
if(controlDt&&(n||held.climb.size||held.descend.size||Math.abs(analog.y)>=.25)&&typeof heroCutUpShot==="function")heroCutUpShot();
player.moving=!!n||!!player.climb;if(n)player.face=Math.sign(n);const nextX=clamp(player.x+n*(speedBoots?playerBoostSpeed:playerBaseSpeed)*(overtime?.25:1)*(gullSlow>0?.5:1)*controlDt,15,W-15);
 player.moving=(nextX!==player.x)||!!player.climb;player.x=nextX;moveOnStairs(dt,controlDt);
 if(typeof advanceHeroMotion==='function')advanceHeroMotion(dt,oldHeroX,oldHeroFeet,wasHeroClimbing,wasHeroFalling);
 advanceBomb(dt);updatePickup(dt);
 gullSlow=Math.max(0,gullSlow-dt);advanceGulls(dt);moveSnacks(dt);const heldTime=Math.min(ballStartHold,dt),movingTime=dt-heldTime;
 ballStartHold-=heldTime;const slowed=Math.min(movingTime,Math.max(0,clockLeft-heldTime));const ticks=Math.ceil(clockLeft);clockLeft=Math.max(0,clockLeft-dt);if(clockLeft>0&&Math.ceil(clockLeft)<ticks)sfx('clock');
 if(movingTime>0){const ballDt=stages[stage].pace*(movingTime-.5*slowed),solids=world===0?mercurySolids():null;for(let $i7=0,$a7=balls,b;$i7<$a7.length&&((b=$a7[$i7]),true);$i7++){if(world===0)moveMercuryStone(b,ballDt,solids);else{moveBall(b,ballDt);bounceOnBricks(b);}}deflectBalls();}
 for (const r of reels) r.age+=dt;
 if(reels.length)retain(reels,r=>r.age<reelTime);
 for(let j=shots.length-1;j>=0;j--){const s=shots[j];s.age+=dt;
  // Advance along the ray by distance; the legacy y tip stays in sync for
  // records and tests but the horizontal beam only has a meaningful travel.
  s.travel=(s.travel??0)+arrowSpeed*dt;
  s.tip-=arrowSpeed*dt*(Math.abs(s.dir)===1?beamDiagonalUnit:Math.abs(s.dir)===2?0:1);
  const path=energyPath(s),hit=arrowContact(s);
  if(hit||path.endY<-45||path.endX<-45||path.endX>W+45){
   const distance=hit?hit.distance:beamVisibleDistance(path),stop=beamPoint(path,distance);
   reels.push({gold:s.gold,base:s.base,x:s.x,originY:s.originY,tip:stop.y,travel:distance,dir:s.dir,age:0});shots.splice(j,1);
   if(hit?.kind==='ball')pop(hit.i);else if(hit?.kind==='gull')scatterGull(hit.i);else if(hit?.kind==='snack')resolveSnack(hit.i,true);else if(hit){if(bricks[hit.i].large)breakArrow(s,stop.y,stop.x);else hitBrick(hit.i,stop.x);}
  }
 }
 collectSnacks();
 resolveAuraContact();
 if(balls.length)advanceDog(dt);
 if(!balls.length){clearStage();return}
 if(!greenLeft&&!invul)checkGullTouches();
 const impact=!greenLeft&&!invul&&balls.find(touchesHero);
 if(impact){
   player.heroHitAt=tick;player.heroHitSide=impact.x<player.x?1:-1; // Visual reaction only.
   if(typeof heroReactHit==='function')heroReactHit();
   pop(balls.indexOf(impact)); // Consume the actual hit once, even when a shield takes the damage.
   if(shield){
     shield=false;lifeGrace=false;invul=heroGraceSeconds;breakLeft=breakTime;breakX=player.x;breakY=player.feet;
     sfx('moan');
   }else{speedBoots=false;lives--;heartX=player.x;heartY=player.feet;heartTime=heartDuration;lifeGrace=lives>0;updateHUD(true);sfx('moan');
   if(!lives){knockoutTime=0;setMode('knockout');return}invul=heroGraceSeconds;}
   if(!balls.length)clearStage();
 }
}
// On a ladder Marcos is the back-view climber: legs tucked in (about +-9.5),
// arms out to the rails (about +-12.5) and hands up to 61 above the rung, so
// one standing rectangle hit balls passing beside his legs and missed his
// raised hands. Two boxes follow that outline (measured from the climb art);
// rows are [top, bottom, half-width] in units above the feet, scaled by
// HERO_HAZARD like the standing box.
const ladderHitBoxes=[[36,heroHitFootInset,9.5],[61,36,12.5]];
function touchesBox(b,half,top,bottom){
 if(world===0)return hexBoxOverlap(b,{left:player.x-half,right:player.x+half,top,bottom});
 const x=clamp(b.x,player.x-half,player.x+half),y=clamp(b.y,top,bottom);
 return (b.x-x)**2+(b.y-y)**2<(b.r-1)**2;
}
// tweak2 (user): the gold lightning aura pops balls with its own outline, not
// Marcos's body box. One row every 4 game units above the feet, [top, bottom,
// half-width], measured from the drawn gold flame (aura.mjs/auratune.mjs):
// pixels visible in at least half of the 16 frames x breathing phases
// (alpha > 40), each row's half-width holding 97% of them -- the solid flame,
// leaving out the thin plasma tendrils that flicker past it. 94.5% agreement
// with the drawn aura for all ball sizes (the body box: 27-50%).
const goldAuraBoxes=[[8,0,26.8],[12,8,27.2],[16,12,27.9],[20,16,27.5],[24,20,28.7],[28,24,30.1],[32,28,29.8],
 [36,32,30.2],[40,36,31.3],[44,40,30.5],[48,44,30.2],[52,48,31.3],[56,52,31.3],[60,56,29.8],[64,60,29],
 [68,64,27.5],[72,68,26.1],[76,72,18.2],[80,76,15.3],[84,80,9.3],[88,84,8.6],[92,88,3.7],[96,92,3]];
function touchesGoldAura(b){
 return goldAuraBoxes.some(([top,bottom,half])=>touchesBox(b,half,player.feet-top,player.feet-bottom));
}
function touchesHero(b){
 if(player.climb)return ladderHitBoxes.some(([top,bottom,half])=>touchesBox(b,half*HERO_HAZARD,
   player.feet-top*HERO_HAZARD,player.feet-bottom*HERO_HAZARD));
 // 5% narrower and shorter than before, still standing on the same feet line.
 const half=heroHitHalfWidth*HERO_HAZARD,bottom=player.feet-heroHitFootInset,
       top=bottom-(heroHeight-heroHitHeadInset-heroHitFootInset)*HERO_HAZARD;
 return touchesBox(b,half,top,bottom);
}
// A small, overscanned harbor shift separates the scenery from the gameplay
// canvas; the tide moves more slowly. This is layered 2D parallax, not 3D.
// tweak4: write the transform straight onto the one moving layer instead of
// a custom property on #scenery, which restyled every scenery descendant.
let parallaxLast=null;const harborView=document.querySelector('.harbor-view');
function updateEnergyParallax(){
 const x=lowGraphics||!player||mode==='ready'?0:Math.round((.5-player.x/W)*1200)/1000;
 if(x===parallaxLast)return;parallaxLast=x;
 harborView.style.transform=x?`translateX(${x}%) scaleX(1.02)`:'';
}
let clearAura=0;
function clearAuraOpacity(){const t=clamp(cheerTime/1.8,0,1);return 1-t*t*(3-2*t);}
function clearStage(){
 clearAura=heroAura()===4?0:heroAura();
 shield=speedBoots=lifeGrace=false;greenLeft=breakLeft=invul=0;
 points(Math.ceil(time)*10);clearDeadline=performance.now()+clearLock*1000;clearUnlocked=false;cheerTime=0;shots=[];reels=[];setMode('clear');}
function draw(){if(mode==='world')return;if(mode!=='ready')requestPlayArt();if(mode==='countdown')warmMaterials();else if(mode==='clear')warmNextStage();ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.clearRect(0,0,W,H);
 updateEnergyParallax();if(world===2)drawHarborLife();else drawWorldLife();
 if(mode==='ready')return;
 if(!lowGraphics){drawStructureShadows();for(let $i8=0,$a8=balls,b;$i8<$a8.length&&((b=$a8[$i8]),true);$i8++)drawBallShadow(b);drawPlayerShadow();drawDogShadow();}
 if(!lowGraphics){drawGullShadows();for(let $i9=0,$a9=pickups,p;$i9<$a9.length&&((p=$a9[$i9]),true);$i9++)drawItemShadow(p,pickupRadius,deckFloorUnder(p.x,p.y+pickupRadius));for(let $i10=0,$a10=snacks,p;$i10<$a10.length&&((p=$a10[$i10]),true);$i10++)drawItemShadow(p,snackRadius);}
 drawBricks();drawRubble();for(let $i11=0,$a11=reels,r;$i11<$a11.length&&((r=$a11[$i11]),true);$i11++)drawEnergyReel(r);
 for(let $i12=0,$a12=shots,s;$i12<$a12.length&&((s=$a12[$i12]),true);$i12++)drawEnergyShot(s);drawEnergyImpact();
 const warning=auraWarning(greenLeft);for(let $i13=0,$a13=balls,b;$i13<$a13.length&&((b=$a13[$i13]),true);$i13++)drawBall(b,warning);drawGulls();drawSnacks();drawSnackBreaks();drawDog();
 drawEnergySurfaceLight();
 for(let $i14=0,$a14=pops,f;$i14<$a14.length&&((f=$a14[$i14]),true);$i14++)drawBubblePop(f);
 for(let $i15=0,$a15=pickups,p;$i15<$a15.length&&((p=$a15[$i15]),true);$i15++){
   ctx.save();if(p.groundTime>4)ctx.globalAlpha=.42+.58*Math.abs(Math.cos(10*p.groundTime));
   drawCrate(p);ctx.restore();
 }
 const fading=clearAura&&(mode==='clear'||mode==='paused'&&pausedFrom==='clear'),opacity=fading?clearAuraOpacity():1;
 const aura=fading?clearAura:heroAura();
 if(aura&&opacity>0)drawShieldLayer(player,false,aura,opacity);
 if(!aura&&breakLeft>0)drawShieldBreak(breakX,1-breakLeft/breakTime);
 drawPlayer();drawSpeedBootFire();drawEnergyMuzzle();
 if(aura&&opacity>0)drawShieldLayer(player,true,aura,opacity);
 drawStatus();drawLostHeart();
 ctx.font='bold 7.125px monospace';ctx.textAlign='center';ctx.lineWidth=1.425;ctx.strokeStyle='#261832';ctx.fillStyle='#ffea96';for(let $i16=0,$a16=labels,p;$i16<$a16.length&&((p=$a16[$i16]),true);$i16++){ctx.globalAlpha=Math.min(1,p.t*4);ctx.strokeText(p.text,p.x,p.y);ctx.fillText(p.text,p.x,p.y)}ctx.globalAlpha=1;

}
// Drive the ink from presentation time, not simulation time or the WebView's
// CSS animation setting. Tiled highlights keep moving letters under the band
// even at the loop boundary. Touch only visible surfaces and cap DOM paints.
// tweak4 (from opt2): the 48-frame tide (25 FPS) used to be an animated <img> blended with
// soft-light at 12% over the harbor, which costs an extra full-screen
// compositor pass on every refresh. It is now blended into the band of the
// merged backdrop canvas, same geometry (top 54.07%, height 30.19%, 1.02x
// wide about its centre, slower parallax) and same blend, only when the frame
// or the parallax step changes. The clean band is kept to redraw from.
const TIDE_TOP=.54074074,TIDE_SPAN=.30185185,TIDE_Y0=Math.floor(backdrop.height*TIDE_TOP),
      TIDE_H=Math.ceil(backdrop.height*(TIDE_TOP+TIDE_SPAN))-TIDE_Y0,tideSheet=$('tide-sheet');
const tideBase=Object.assign(document.createElement('canvas'),{width:backdrop.width,height:TIDE_H});
let tideDrawn=null;
function paintTide(now){
 if(tideDrawn===null)return; // band not captured yet (backdrop still loading)
 const on=!lowGraphics&&world===2&&stage<7&&tideSheet.complete&&tideSheet.naturalWidth>0;
 const step=parallaxLast||0,frame=Math.floor(now/40)%48,shift=-step*.32,key=on?frame+48*Math.round(step*1e3):-1e9;
 if(key===tideDrawn)return;tideDrawn=key;
 const c=backdropCtx,w=backdrop.width,h=backdrop.height;
 c.setTransform(1,0,0,1,0,0);c.drawImage(tideBase,0,TIDE_Y0);if(!on)return;
 c.save();c.beginPath();c.rect(0,TIDE_Y0,w,TIDE_H);c.clip();
 c.globalAlpha=.12;c.globalCompositeOperation='soft-light';
 c.drawImage(tideSheet,(frame%8)*480,Math.floor(frame/8)*81,480,81,w*(shift/100-.01),h*TIDE_TOP,w*1.02,h*TIDE_SPAN);
 c.restore();
}
let signSweep=null,lastGlint=-Infinity;
const notices=document.querySelector('.boost-readout');
function paintShimmer(now,force=false){
 if(!force&&now-lastGlint<32)return;
 const notice=mode==='playing'&&(greenLeft>0||clockLeft>0||gullSlow>0||shotLock>0)&&!bombIn&&!bombFlash;
 if(!signSweep&&!notice)return;lastGlint=now;
 if(signSweep)signSweep.style.backgroundPositionX=(now%1400)*112/1400+'px';
 if(notice)notices.style.setProperty('--glint-x',(now%850)*36/850+'px');
}
let last=performance.now();function loop(now){requestAnimationFrame(loop);checkDisplayDensity(now);paintShimmer(now);if(mode!=='ready')paintTide(now);joinStageMusic();if(stageFault){last=now;return;}try{const elapsed=Math.max((now-last)/1000,0);last=now;if(mode==='world')advanceWorld(elapsed);else if(mode==='countdown')advanceCountdown(elapsed);else advanceCheer(elapsed);let dt=Math.min(elapsed,.04);while(dt>0){const s=Math.min(dt,1/120);step(s);dt-=s}
 // Round 17 (FPS): pre-build Marcos's shadow silhouettes outside of play.
 if(!heroShadowsWarm&&(mode==='countdown'||mode==='clear'||mode==='world'))warmHeroShadows(6);
 // Advance physics on every refresh. Skip only presentation slots; carry the
 // fractional deadline to target 60 FPS even on high-refresh displays.
 if(renderDue(now)){draw();if(showFPS&&mode==='playing')countPaint(now);}
 }catch(error){recoverStage(error);}}
resize();loadStage();setMode('ready');requestAnimationFrame(loop);
