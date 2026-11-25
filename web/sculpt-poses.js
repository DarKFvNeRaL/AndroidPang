'use strict';
// The very same pose definitions feed the live renderer and the offline Low atlas.
const sculptTau=2*Math.PI, sculptBeat=(t,n=8)=>((Math.round(t*n/sculptTau)%n)+n)%n;
// ANIM-FREEZE (temporary): every locomotion channel is pinned so Marco renders
// in one fixed stance. phase 0 puts the legs at the contact frame, move 0 kills
// the gait weights, run 0 kills the run-weighted terms, pose 0 keeps him on the
// idle row, and the yaw sits at the plain side-on view he stands at.
const HERO_ANIM_FREEZE=false;
function heroSculptPose(turn,phase,move,boots=false){
 if(HERO_ANIM_FREEZE)return {yaw:-.66,phase:0,move:0,pose:0,boots};
 return {yaw:-.66-turn*2.36,phase,move:+move,pose:turn,boots};
}
function hatchPose(o,t){const ease=t*t*(3-2*t);Object.assign(o,{mount:t,arm:'hatch',climb:1,move:1,yaw:-Math.PI+ease*1.30,phase:Math.PI*t});return o;}
const petYaw=-1.12;
function kikaSculptPose(o){return {yaw:-1.24+1.08*o.turn,phase:o.phase,move:o.move,run:o.run,pose:o.sit,secondary:o.gape+.30*(o.run||0)*Math.sin(o.phase*2),aim:o.aim*.68,jump:o.jump,longCatch:o.longCatch,tail:o.time*5.6,sky:o.sky,light:o.light*o.dir};}
const bakedN=16;
function bakedSculptPose(k,i){const f=i%bakedN,phase=sculptTau*f/bakedN,t=f/(bakedN-1),row=Math.floor(i/bakedN);
 if(k==='hero'){
  // ANIM-FREEZE: the atlas has to hold the same frozen stance, or the
  // low-graphics path would still cycle through the gait and the turn rows.
  if(HERO_ANIM_FREEZE)return {yaw:-.66,phase:0,move:0,pose:0,boots:false};
  if(row>=28){const bank=row-28,climb=bank%3===2;return {...heroSculptPose(0,phase+Math.PI/8,true,bank>=3),yaw:climb?-Math.PI:bank%3===1?.12:-1.14,climb:+climb,arm:climb?'climb':null};}
  const pose=row%14,o=heroSculptPose(0,phase,pose===1,row>=14);
  if(pose===1)o.yaw=-1.14;
  if(pose>=2&&pose<=5){o.pose=(pose-1)/4;o.yaw=-.66-2.36*o.pose;}
  if(pose===6||pose===7){o.yaw=-Math.PI;o.move=1;o.climb=1;o.arm='climb';if(pose===7)hatchPose(o,t);}
  if(pose===8){o.yaw=-.4;o.fall=1;o.arm='fall';}
  if(pose===9||pose===10){o.yaw=.12;o.arm=pose===9?'peace':'pet';o.amount=t;if(pose===10)o.yaw=petYaw;}
  if(pose===11){o.yaw=petYaw;o.arm='pet';o.amount=1;}
  if(pose===12){o.yaw=.12;o.move=1;}
  if(pose===13){o.yaw=.12;}
  return o;
 }
 const o={time:t,move:0,run:0,turn:0,sit:0,gape:.12,jump:0,aim:0,phase,light:-.48,dir:1};
 if(row===1||row===2){o.move=1;o.run=row-1;}if(row===3)o.turn=t;if(row===4||row===5)o.sit=row===4?t:1;
 if(row===6||row===9)o.gape=.5+.5*Math.sin(phase);if([7,8,10].includes(row)){o.jump=Math.sin(Math.PI*t);o.longCatch=row===8;o.gape=o.jump;o.aim=(row===7?-.35:.65)*o.jump;}
 return kikaSculptPose(o);
}
