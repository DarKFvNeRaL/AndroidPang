'use strict';
// The very same pose definitions feed the live renderer and the offline Low atlas.
const sculptTau=2*Math.PI, sculptBeat=(t,n=8)=>((Math.round(t*n/sculptTau)%n)+n)%n;
function heroSculptPose(turn,phase,move,boots=false){return {yaw:-.54-turn*2.48,phase,move:+move,pose:turn,boots};}
function kikaSculptPose(o){return {yaw:-1.24+1.08*o.turn,phase:o.phase,move:o.move,run:o.run,pose:o.sit,secondary:o.gape,aim:o.aim*.68,jump:o.jump,longCatch:o.longCatch,tail:o.time*5.6,sky:o.sky,light:o.light*o.dir};}
const sculptFrames={hero:96,kika:88};
function bakedSculptPose(k,i){const f=i%8,phase=sculptTau*f/8,t=f/7,row=Math.floor(i/8);
 if(k==='hero'){const pose=row%6,o=heroSculptPose(pose>=2?(pose-1)/4:0,phase,pose===1,row>=6);return o;}
 const o={time:t,move:0,run:0,turn:0,sit:0,gape:.12,jump:0,aim:0,phase,light:-.48,dir:1};
 if(row===1||row===2){o.move=1;o.run=row-1;}if(row===3)o.turn=t;if(row===4||row===5)o.sit=row===4?t:1;
 if(row===6||row===9)o.gape=.5+.5*Math.sin(phase);if([7,8,10].includes(row)){o.jump=Math.sin(Math.PI*t);o.longCatch=row===8;o.gape=o.jump;o.aim=(row===7?-.35:.65)*o.jump;}
 return kikaSculptPose(o);
}
