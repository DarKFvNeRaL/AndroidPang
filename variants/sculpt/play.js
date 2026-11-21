'use strict';
// Test-only presentation adapter. No writes to the collision, score, bite or time state.
(()=>{
 const heroSize=63*1.25,kikaSize=44*.8;
 let yaw=-.66,at=-1,previousStage=-1,shadowDir=1,pace=0;
 const last={};
 function paint(k,o,cell,x,y,size,dir){let g=last[k];if(!g){const tile=document.createElement('canvas');tile.width=tile.height=224;g=last[k]={tile,c:tile.getContext('2d')};}
  const baked=lowGraphics||Sculpt.unavailable();
  const key=baked?'low:'+cell:JSON.stringify(o);if(g.key!==key){const source=!baked&&Sculpt.render(k,o);const c=g.c;
   if(source){c.clearRect(0,0,224,224);c.drawImage(source,0,0);g.key=key;}
   else{const im=document.getElementById(k+'-poses');if(!im.naturalWidth)return false;const w=im.naturalWidth/12;c.clearRect(0,0,224,224);c.drawImage(im,(cell%12)*w,Math.floor(cell/12)*w,w,w,0,0,224,224);g.key=baked||Sculpt.unavailable()?'low:'+cell:null;}
  }
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.drawImage(g.tile,-size/2,-size*.945,size,size);ctx.restore();return true;
 }
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){
  const o=heroSculptPose(turn,phase*Math.PI/4,moving,speedBoots),climbing=!!player.climb&&!clearScene(),transfer=climbing&&player.climb.transfer;
  const now=performance.now(),dt=Math.min(.1,(now-at)/1000);let dir=1,target=face*(moving?-1.14:-.66),row=moving?1:0,frame=sculptBeat(o.phase);
  if(turn>.01){target=face*(-.66-turn*2.36);row=1+Math.max(1,Math.round(turn*4));}
  if(climbing){target=-Math.PI;o.climb=1;o.pose=0;o.arm='climb';row=transfer?7:6;if(transfer){o.phase=Math.PI*(transfer.down?1-transfer.t:transfer.t);frame=Math.round(o.phase/Math.PI*7);o.move=1;}}
  else if(player.falling&&!clearScene()){target=face*-.4;o.fall=1;o.arm='fall';row=8;o.phase=player.dy*.022;frame=sculptBeat(o.phase);}
  if(victory<0){target*=1+victory;row=13;}
  if(victory>0||pet){dir=face;target=.12;o.arm=pet?'pet':'peace';o.amount=pet?clamp((pet.sitTime+.28)/.55,0,1):victory;o.move=0;o.pose=0;
   o.phase=pet?Math.max(0,pet.sitTime)*5.3:0;row=pet?(o.amount>=1?11:10):9;frame=row===11?sculptBeat(o.phase):Math.round(7*o.amount);}
  if(at<0||previousStage!==stage){yaw=target;pace=o.move;}
  else if(mode!=='paused'){const delta=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));yaw+=delta*(1-Math.exp(-18*dt));pace+=(o.move-pace)*(1-Math.exp(-15*dt));}at=now;previousStage=stage;
  if(!o.arm)o.move=Math.abs(pace-o.move)<.012?o.move:pace;
  o.yaw=yaw;o.secondary=kick;o.jam=shotLock>0;o.aura=aura;o.sky=channels(stages[stage].sky).map(c=>.79+.21*c/255);o.light=(stages[stage].light[0]-.5)*1.4*dir;
  // Mirroring is only used for the baked views and paired choreography. Live
  // locomotion physically yaws through the reversal; the boots turn with it.
  const baked=lowGraphics||Sculpt.unavailable();if(baked){if(row===1&&Math.abs(Math.sin(yaw))<.46)row=12;if(!pet&&victory<=0)dir=climbing?1:(Math.sin(yaw)>0?-1:1);}
  let bank=row+(speedBoots?14:0);if([1,6,12].includes(row)){const half=sculptBeat(o.phase,16);frame=half>>1;if(half%2)bank=28+(speedBoots?3:0)+(row===1?0:row===12?1:2);}
  shadowDir=dir;paint('hero',o,8*bank+frame,x,player.feet,heroSize,dir);
 };
 drawPlayerShadow=function(){let h=Math.max(0,ground-player.feet),f=shadowFraction(h),s=groundSlope(player.x),zoom=celebrationScale();drawGroundShade(player.x,h,(10+9*f)*zoom,2.7+2*f,.58*(1-f)**2);
  if(!last.hero)return;ctx.save();ctx.translate(player.x+h*s,ground+1+4*f);ctx.transform(shadowDir*zoom,0,-s,-(.16+.10*f)*zoom,0,0);ctx.globalAlpha=.30-.14*f;ctx.drawImage(last.hero.tile,-heroSize/2,-heroSize*.945,heroSize,heroSize);ctx.restore();};
 // Keep the game's own path, catch, bark bubble, ground contact and ball logic.
 // The baseline calls drawKikaAtlas inside its correctly mirrored/lifted transform.
 prepareKika=()=>{kikaRenderer=null;};
 drawKikaAtlas=function(o){let i=kikaCell(o);const cell=Math.floor(i/24)*8+Math.min(7,Math.floor((i%24)/3));paint('kika',kikaSculptPose(o),cell,0,0,kikaSize,1);};
})();
