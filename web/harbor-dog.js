'use strict';
// The reference dog. Visits are rolled against active time with prey,
// never against rendered frames; at 30 seconds rescue overrides the roll. It has no collision with hero, birds or loot.
let pup=null,pupWait=0;
// One bark per visit, on the first encounter. Each scared gull rolls for a heart once, without awarding kill points.
function barkAtGulls(){
 if(pup.barked)return;const nearby=gulls.filter(g=>!g.scared).sort((a,b)=>Math.abs(a.x-pup.x)-Math.abs(b.x-pup.x));
 if(!nearby.length)return;pup.barked=true;pup.bark=.6;sfx('bark');
 for(const g of nearby.slice(0,2)){dropSourceLoot('gull',g.x,g.y);g.scared=true;g.panic=0;g.fleeSide=g.x<W/2?-1:1;}
}
function resetDog(){pup=null;pupWait=4+Math.random()*12;}
function advanceDog(dt){
 let nearest=null,dist=Infinity,tinyCount=0;for(const b of balls){if(b.k!==0)continue;tinyCount++;const d=Math.abs(b.x-(pup?pup.x:W/2));if(d<dist){dist=d;nearest=b;}}
 const rescue=time<=30||tinyCount>=12;
 if(!pup&&!rescue&&(stage<5||!nearest))return;
 if(!pup){if(!rescue){pupWait-=dt;if(pupWait>0)return;pupWait=4+Math.random()*8;if(Math.random()>=.42)return;}
   const dir=Math.random()<.5?1:-1;pup={x:dir>0?0:W,dir,t:0,age:0,lift:0,vy:0,bite:0,bark:0,barked:false};}
 pup.bark=Math.max(0,pup.bark-dt);barkAtGulls();
 const d=(nearest?nearest.x:clamp(player.x-24,15,W-15))-pup.x;pup.age+=dt;pup.bite=Math.max(0,pup.bite-dt);
 if(Math.abs(d)>2)pup.dir=Math.sign(d);const dx=Math.sign(d)*Math.min(Math.abs(d),dt*162);pup.x+=dx;pup.t+=Math.abs(dx)*.58;
 // Spring from the quay only for reachable tiny prey; the bite must meet it in 2D.
 const height=nearest?ground-nearest.y:0;
 if(nearest&&!pup.lift&&!pup.bite&&Math.abs(d)<47&&height>20&&height<90)pup.vy=Math.sqrt(2*690*clamp(height-10,16,75));
 if(pup.vy||pup.lift){pup.lift=Math.max(0,pup.lift+pup.vy*dt-.5*690*dt*dt);pup.vy=pup.lift?pup.vy-690*dt:0;}
 if(nearest&&!pup.bite&&Math.abs(nearest.x-(pup.x+pup.dir*7))<=12&&Math.abs(height-pup.lift-12)<=nearest.r+7){pop(balls.indexOf(nearest));pup.bite=.35;}
}
const pupAtlas=document.getElementById('pup-art');
const sitAtlas=document.getElementById('pup-sit');
function sitFrame(t){return lowGraphics?8:t<.4?Math.min(7,Math.floor(t*20)):8+Math.floor((t-.4)*27)%16;}
function drawDog(){if(!pup||!pupAtlas.naturalWidth)return;
 const sitting=mode==='clear'&&sitAtlas.naturalWidth;
 const barking=!sitting&&pup.bark>0;
 const f=sitting?sitFrame(cheerTime):lowGraphics?0:barking?32+Math.floor((.6-pup.bark)*48)%16:pup.bite>0?32+Math.min(15,Math.floor((.35-pup.bite)*16/.35)):Math.floor(pup.t)%32;
 const lift=sitting?0:pup.lift;drawGroundShade(pup.x,lift,11+lift*.03,2+lift*.012,.55-lift*.003);ctx.save();ctx.translate(pup.x,ground-lift);ctx.scale(sitting?(Math.sign(player.x-pup.x)||pup.dir):pup.dir,1);
 if(lift&&!lowGraphics)ctx.rotate(clamp(-pup.vy*.00085,-.22,.22));
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 // Crop from the 360px master, anchored at the paws. A little extra display
 // size makes the facial markings readable without enlarging the bite radius.
 const scale=46/360;ctx.drawImage(sitting?sitAtlas:pupAtlas,f%8*288,(f/8|0)*276,288,276,(28-180)*scale,(30-281)*scale,288*scale,276*scale);ctx.restore();
 if(barking){ctx.save();ctx.font='bold italic 8px sans-serif';ctx.textAlign='center';ctx.strokeStyle='#4a322b';ctx.fillStyle='#fff5c0';ctx.lineWidth=1.8;const x=clamp(pup.x+pup.dir*13,14,W-14);ctx.strokeText('Woof!',x,ground-lift-30);ctx.fillText('Woof!',x,ground-lift-30);ctx.restore();}
}

// Comic balloon stays inside the field even on a narrow deck or at the edge.
function drawDogPraise(){
 if(mode!=='clear'||!pup)return;
 const headY=player.feet-(lowGraphics?53:54*(1+.55*Math.min(1,cheerTime/cheerDuration)));
 const side=player.x<W/2?1:-1,cx=clamp(player.x+side*34,33,W-33),cy=clamp(headY-12,16,ground-14);
 ctx.save();ctx.translate(cx,cy);ctx.fillStyle='#fff9dd';ctx.strokeStyle='#332c40';ctx.lineWidth=1.65;
 ctx.beginPath();ctx.ellipse(0,0,30,10.5,-.04,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(-side*14,7);ctx.lineTo(clamp(player.x-cx,-31,31),clamp(headY+4-cy,10,22));ctx.lineTo(-side*5,9);ctx.fill();ctx.stroke();
 ctx.fillStyle='#39283d';ctx.font='bold italic 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Good boy!',0,0);ctx.restore();
}
