// Pixel-level contact test: gameplay art bottom vs the hero's physics ground.
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1280,height:720}}), errors=[];p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto('http://127.0.0.1:3004/',{waitUntil:'load'});
 for(const world of [0,1,2,3,4]){
  await p.evaluate(w=>{setWorld(w);stage=0;beginStage();lowGraphics=true;requestPlayArt()},world);
  await p.waitForFunction(()=>snackArt.complete&&snackArt.naturalWidth>0);
  const info=await p.evaluate(async()=>{
   for(const id of ['bomb-icon','clock-icon','green-icon','aura-icon','speed-aura-icon','upgrade-icon']){let im=document.getElementById(id);if(im.decode)await im.decode().catch(()=>{});}
   const bottom=()=>{const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;for(let y=Math.min(canvas.height-1,ground+40);y>=0;y--)for(let x=420;x<580;x++)if(data[(y*canvas.width+x)*4+3]>16)return y+1;return -1;};
   const fresh=()=>{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height)};
   let results={ground};
   for(const kind of ['life','bomb','clock','green','shield','speed','arrows']){fresh();drawCrate({x:500,y:ground-pickupRadius,kind});results['crate '+kind]=bottom();}
   for(let k=0;k<4;k++){fresh();snacks=[{kind:k,x:500,y:ground-snackRadius,age:0}];drawSnacks();results['drop '+k]=bottom();}
   for(const [k,r] of [[0,5],[1,10],[2,20],[3,40]]){fresh();drawBall({x:500,y:ground-r,r,k,c:1},0);results['ball '+k]=bottom();}
   // Check a crate resting on a raised platform with the same alpha anchor.
   fresh();drawCrate({x:500,y:220-pickupRadius,kind:'life'});results.deckGround=220;results.deckCrate=bottom();
   let translations=[],oldTranslate=ctx.translate.bind(ctx);ctx.translate=(x,y)=>{translations.push([x,y]);oldTranslate(x,y)};
   try{drawShieldLayer({x:500,feet:ground},false,1,1);}finally{ctx.translate=oldTranslate;}
   results.auraAnchor=translations[0]?.[1]??-1;
   return results;
  });
  for(const [name,value] of Object.entries(info)){if(name==='ground'||name==='deckGround'||name==='deckCrate'||name==='auraAnchor')continue;assert(Math.abs(value-info.ground)<=1,`world ${world} ${name}: painted edge ${value} vs ${info.ground}`);}
  assert(Math.abs(info.deckCrate-info.deckGround)<=1,`world ${world}: deck crate ${info.deckCrate} vs ${info.deckGround}`);
  assert.equal(info.auraAnchor,info.ground+3,`world ${world}: aura is shifted down 3 game units`);
  console.log('world',world+1,'item/drop/ball contact, deck crate and aura anchor pass');
 }
 assert.deepEqual(errors,[]);
}finally{await b.close();}
