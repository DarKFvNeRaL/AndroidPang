'use strict';
// Temporary development control. This file can be removed for production;
// it is hidden when DEV_UNLOCK_ALL_WORLDS is disabled.
(()=>{
 const button=$('dev-stage-open'),dialog=$('dev-stage-dialog'),worlds=$('dev-stage-worlds'),list=$('dev-stage-list');
 if(!DEV_UNLOCK_ALL_WORLDS)return;
 button.hidden=false;let chosen=world,wasPlaying=false,launching=false;
 const tables=()=>[worldStageTables.mercury,worldStageTables.venus,earthStages,worldStageTables.mars,worldStageTables.moon];
 function populate(){
  worlds.replaceChildren();list.replaceChildren();
  worldNames.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.setAttribute('aria-pressed',String(chosen===i));b.onclick=()=>{chosen=i;populate();};worlds.append(b);});
  tables()[chosen].forEach((config,i)=>{const b=document.createElement('button');b.type='button';b.dataset.world=String(chosen);b.dataset.stage=String(i);const number=document.createElement('b');number.textContent=two(i+1);b.append(number,document.createTextNode(config.name));b.onclick=()=>launch(chosen,i);list.append(b);});
 }
 function launch(w,i){
  if(w<0||w>=worldKeys.length||i<0||i>=tables()[w].length)return;
  launching=true;dialog.close();devStageTesting=true;score=0;lives=3;continuesLeft=maxContinues;worldGold={};resetRandomBrickLives();
  setWorld(w);if(w<2&&worldGold[w]===undefined)worldGold[w]=Math.floor(Math.random()*10);
  stage=i;nextBricks=null;nextWarm=null;preBackdrop=null;kikaHeartDropped=false;kikaHeartRollStage=-1;
  last=performance.now();beginStage();
 }
 button.addEventListener('pointerdown',e=>e.stopPropagation());
 button.addEventListener('click',e=>{e.stopPropagation();if([...document.querySelectorAll('dialog[open]')].length)return;
  chosen=world;wasPlaying=mode==='playing';launching=false;if(wasPlaying)setMode('paused');populate();dialog.showModal();$('dev-stage-close').focus();});
 $('dev-stage-close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{if(!launching&&wasPlaying&&mode==='paused')resumeGame();wasPlaying=false;button.focus();});
})();
