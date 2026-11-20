'use strict';
// Separate from kill loot: these fall from living birds and expire five
// active-play seconds after release (not five seconds after landing).
const snackArt=document.getElementById('gull-drop-art'),snackRadius=7;
let snacks=[],shotLock=0;
function tryGullDrop(g,dt){
 if(g.scared||g.y>H*.30||g.y<0||g.x<0||g.x>W)return;
 g.dropWait-=dt;if(g.dropWait>0)return;
 g.dropWait=1.2+Math.random()*1.8;
 if(Math.random()<.56)snacks.push({kind:Math.floor(Math.random()*4),x:clamp(g.x,snackRadius,W-snackRadius),y:g.y,vy:15,age:0});
}
function moveSnacks(dt){
 shotLock=Math.max(0,shotLock-dt);
 for(const p of snacks){p.age+=dt;p.vy+=235*dt;p.y=Math.min(ground-snackRadius,p.y+dt*p.vy);}
 if(snacks.length)retain(snacks,p=>p.age+1e-9<5);
}
function resolveSnack(i,shot){
 const [p]=snacks.splice(i,1),poop=p.kind===3,value=poop?(shot?1000:0):75;
 if(value)points(value);else shotLock=2;
 if(!lowGraphics){labels.push({x:p.x,y:p.y-snackRadius,t:.85,text:value?'+'+value:'JAMMED'});if(shot)burst(p.x,p.y,['#ffad37','#f34357','#ffe04e','#a47250'][p.kind],7);}
 sfx(shot?'pop':poop?'hurt':'start');
}
function collectSnacks(){for(let i=snacks.length-1;i>=0;i--){const p=snacks[i];if(Math.abs(p.x-player.x)<=9+snackRadius&&p.y+snackRadius>=player.feet-heroHeight&&p.y-snackRadius<=player.feet)resolveSnack(i,false);}}
function drawSnacks(){if(!snackArt.naturalWidth)return;for(const p of snacks){ctx.save();ctx.translate(p.x,p.y);if(!lowGraphics&&p.y<ground-snackRadius)ctx.rotate(.16*Math.sin(p.age*6));ctx.drawImage(snackArt,p.kind*64,0,64,64,-9,-9,18,18);ctx.restore();}}
