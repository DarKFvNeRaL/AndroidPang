'use strict';
// Test-only presentation adapter. No writes to the collision, score, bite or time state.
(()=>{
 const legacyPlayer=drawPlayer,legacyShadow=drawPlayerShadow;
 const last={};
 function paint(k,o,cell,x,y,size,dir){let g=last[k];if(!g){const tile=document.createElement('canvas');tile.width=tile.height=224;g=last[k]={tile,c:tile.getContext('2d')};}
  const baked=lowGraphics||Sculpt.unavailable();
  const key=baked?'low:'+cell:JSON.stringify(o);if(g.key!==key){const source=!baked&&Sculpt.render(k,o);const c=g.c;
   if(source){c.clearRect(0,0,224,224);c.drawImage(source,0,0);g.key=key;}
   else{const im=document.getElementById(k+'-poses');if(!im.naturalWidth)return false;const w=im.naturalWidth/12;c.clearRect(0,0,224,224);c.drawImage(im,(cell%12)*w,Math.floor(cell/12)*w,w,w,0,0,224,224);g.key=baked||Sculpt.unavailable()?'low:'+cell:null;}
  }
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.drawImage(g.tile,-size/2,-size*.945,size,size);ctx.restore();return true;
 }
 // Keep the hand-authored peace sign and pet interaction until those bespoke
 // hand poses are rigged on the single-piece uploaded hero.
 const legacyClear=()=>clearScene()&&cheerTime>clearLeadIn;
 drawPlayer=function(x,face,moving,turn,phase,kick,aura,victory,hurt,pet){if(legacyClear())return legacyPlayer.apply(null,arguments);
  const o=heroSculptPose(turn,phase,moving,speedBoots);if(victory<0)o.yaw*=1+victory;o.secondary=kick;o.climb=!!player.climb;o.jam=shotLock>0;o.aura=aura;o.sky=channels(stages[stage].sky).map(c=>.79+.21*c/255);o.light=(stages[stage].light[0]-.5)*1.4*face;
  const row=(speedBoots?6:0)+(turn>.12?Math.min(5,1+Math.round(turn*4)):moving?1:0),cell=row*8+sculptBeat(phase);
  if(!paint('hero',o,cell,x,player.feet,63,face))legacyPlayer.apply(null,arguments);
 };
 drawPlayerShadow=function(){if(legacyClear()||!last.hero)return legacyShadow();let h=Math.max(0,ground-player.feet),f=shadowFraction(h),s=groundSlope(player.x);drawGroundShade(player.x,h,10+9*f,2.7+2*f,.58*(1-f)**2);
  ctx.save();ctx.translate(player.x+h*s,ground+1+4*f);ctx.transform(player.face,0,-s,-.16-.10*f,0,0);ctx.globalAlpha=.30-.14*f;ctx.drawImage(last.hero.tile,-31.5,-59.535,63,63);ctx.restore();};
 // Keep the game's own path, catch, bark bubble, ground contact and ball logic.
 // The baseline calls drawKikaAtlas inside its correctly mirrored/lifted transform.
 prepareKika=()=>{kikaRenderer=null;};const oldDog=drawKikaAtlas;
 drawKikaAtlas=function(o){let i=kikaCell(o);const cell=Math.floor(i/24)*8+Math.min(7,Math.floor((i%24)/3));if(!paint('kika',kikaSculptPose(o),cell,0,0,44,1))oldDog(o);};
})();
