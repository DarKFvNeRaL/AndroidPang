'use strict';
// V6-tweak1 (user): Worlds 1 and 2, Mercury and Venus, before Earth (World 3).
// A run plays Mercury 01-10 -> Venus 01-10 -> Earth 01-10. `stage` stays the
// 0-9 index inside the current world, so everything Earth does by stage number
// (tide, lantern, gull limits, drop rates, timers) is unchanged; `world` picks
// the stage table, maps, backdrops and life. Earth (world 2) is the default,
// so the title screen and every existing test see exactly V6.
const worldKeys=['mercury','venus','earth'],worldNames=['MERCURY','VENUS','EARTH'];
// Mercury 10% gentler, Venus 5% (user decision 3). Balls take it through the
// stage pace below; gulls/UFOs read worldPace in play-gulls.js.
const worldPaceScale=[.90,.95,1];
let world=2,worldPace=1;
let worldGold={}; // per run: world index -> stage whose 'spot' glass is gold (one extra life per world)
// Earth's raw stage paces (game.js) before the shared campaign scaling.
const earthRawPace=[0.56,0.611,0.64188,0.67006,0.70025,0.72256,0.74488,0.76719,0.7895,0.81163];
// Earth's per-stage ball sets, unchanged (user: same puzzle logic, same numbers).
const earthBallSets=[
 [[.23,140,3,1]],
 [[.77,115,3,-1],[0.27,80,1,1]],
 [[.22,85,3,1],[.80,86,1,-1],[0.52,203,1,-1]],
 [[.19,115,3,1],[.79,205,1,-1],[0.42,65,2,1],[0.62,207,1,-1]],
 [[.16,105,3,1],[.54,76,1,-1],[.84,178,2,-1],[0.36,185,1,1],[0.7,47,1,-1]],
 [[.17,94,2,1],[.46,120,3,1],[.82,110,2,-1],[0.3,215,1,-1],[0.66,54,1,1],[0.92,196,1,-1]],
 [[.12,104,3,1],[.36,215,1,-1],[.64,71,2,1],[.87,125,3,-1],[0.23,240,1,1],[0.5,122,2,-1],[0.76,52,1,-1]],
 [[.12,96,3,1],[.36,77,2,-1],[.65,85,3,-1],[.88,99,2,-1],[0.24,221,1,1],[0.49,114,2,-1],[0.77,45,1,-1],[0.95,212,1,-1]],
 [[.10,90,3,1],[.30,160,2,1],[.51,69,3,-1],[.71,160,2,1],[.90,88,3,-1],[0.19,226,1,1],[0.42,123,2,-1],[0.61,180,1,-1],[0.81,41,2,1]],
 [[.10,94,3,1],[.30,105,3,-1],[.50,70,3,1],[.70,105,3,1],[.90,85,3,-1],[0.18,232,1,1],[0.38,46,2,-1],[0.58,180,1,-1],[0.8,44,2,1],[0.95,230,1,-1]]];
// Light keys baked by tools/world_clock.py (same numbers it prints). ballRow
// picks the Earth lit-ball row whose sky tint is closest, so no new 5 MB sheet.
const worldStageKeys={
 mercury:[['Dawn Crater','#ffa375',[.848,.562],6],['Caloris Steps','#ffc785',[.809,.461],7],['Twin Craters','#ffebb2',[.754,.35],0],
  ['Scarp Wall','#fffae0',[.672,.244],1],['Sunshade','#fffff5',[.58,.186],1],['Ice Pocket','#fff2cc',[.487,.222],0],
  ['Meteor Lanes','#ffd18f',[.453,.328],7],['Hollows','#ff9466',[.457,.489],6],['Terminator Line','#c7c7ff',[.37,.52],8],['Solar Fortress','#a8c2ff',[.7,.12],9]],
 venus:[['Ash Plain','#fff5d6',[.844,.181],1],['Lava Bridge','#ffedc2',[.781,.167],1],['Pancake Domes','#ffe69e',[.703,.146],0],
  ['Maat Mons','#ffdb99',[.609,.139],7],['Sulfur Clouds','#ffc780',[.516,.167],7],['Caldera','#ffad70',[.406,.222],6],
  ['Lightning Rods','#ff8f61',[.297,.319],6],['Acid Shelters','#ff805c',[.486,.4],6],['Ishtar Terra','#ff7a4c',[.486,.4],6],['Venus Citadel','#ff6b3d',[.486,.4],6]]};
const worldStageTables={};
for(const [w,key] of [[0,'mercury'],[1,'venus']])
 worldStageTables[key]=worldStageKeys[key].map(([name,sky,light,ballRow],i)=>({name,sky,light,ballRow,
   pace:earthRawPace[i]*worldPaceScale[w],balls:earthBallSets[i].map(b=>b.slice())}));
const worldHours={
 mercury:['DAWN RIM','SUNRISE','MORNING GLARE','HIGH SUN','NOON BLAZE','AFTERNOON','LONG SHADOWS','SUNSET RIM','TERMINATOR','NIGHT SIDE'],
 venus:['PALE HAZE','MORNING VEIL','SULFUR GLOW','HIGH HAZE','AMBER','COPPER','EMBER DUSK','RED TWILIGHT','ASH NIGHT','LAVA NIGHT']};
// The 20 maps: generated from tools/world_maps.py (static checks at 5 widths).
// spot:true marks each stage's gold spot (lit gold on one random stage per
// world in a run; ordinary glass otherwise).
const worldMaps=(()=>{const C=px=>[.5,px],Lw=px=>[0,px],Rw=px=>[1,px];return {
mercury:[
 // 1 Dawn Crater - Two low crater rims on the walls, a glass lintel between. Gold: over the left rim.
 {decks:[{l:Lw(8),r:Lw(178),y:250,ladder:'R'},{l:Rw(-178),r:Rw(-8),y:250,ladder:'L'}],
  glass:[{c:C(0),n:6,y:195},{c:Lw(70),n:1,y:179,spot:true}]},
 // 2 Caloris Steps - One ladder to the top step, then drop down the steps to the left. Gold: over the lowest step.
 {decks:[{l:C(120),r:C(205),y:140,ladder:'R'},{l:C(-45),r:C(125),y:210},{l:C(-215),r:C(-30),y:280}],
  glass:[{l:C(221),n:2,y:140},{r:C(-223),n:2,y:280},{c:C(-90),n:3,y:170},{c:C(-170),n:1,y:209,spot:true}]},
 // 3 Twin Craters - Two bowls joined by a glass bridge you can lose. Gold: hangs inside the left bowl.
 {decks:[{l:C(-234),r:C(-64),y:240,ladder:'L'},{l:C(64),r:C(234),y:240,ladder:'R'}],
  glass:[{c:C(0),n:5,y:240},{c:C(-170),n:3,y:170},{c:C(170),n:3,y:170},{c:C(-95),n:1,y:169,spot:true}]},
 // 4 Scarp Wall - A tall cliff with a glass ledge; walk the ledge (or drop through a gap in it) onto the ladderless shelf. Gold: over the shelf.
 {decks:[{l:C(-255),r:C(-85),y:130,ladder:'R'},{l:C(-40),r:C(130),y:240}],
  glass:[{l:C(-69),n:6,y:130},{r:C(255),n:4,y:180},{c:C(88),n:1,y:169,spot:true}]},
 // 5 Sunshade - A wide glass canopy on two posts; shoot windows in it to reach the balls above. Gold: over the left post.
 {decks:[{l:C(-260),r:C(-176),y:200,ladder:'R'},{l:C(176),r:C(260),y:200,ladder:'L'}],
  glass:[{c:C(0),n:15,y:200},{c:C(0),n:6,y:130},{c:C(-218),n:1,y:129,spot:true}]},
 // 6 Ice Pocket - A ladderless centre deck reached only over a glass bridge; break it and the pocket is lost. Gold: over the pocket.
 {decks:[{l:C(-250),r:C(-165),y:160,ladder:'L'},{l:C(-64),r:C(106),y:160},{l:C(165),r:C(250),y:275,ladder:'R'}],
  glass:[{l:C(-157),n:4,y:160},{r:C(149),n:3,y:275},{c:C(20),n:1,y:89,spot:true}]},
 // 7 Meteor Lanes - A zigzag of four short decks, each on its own ladder, with glass lintels. Gold: over the third deck.
 {decks:[{l:C(-243),r:C(-158),y:170,ladder:'L'},{l:C(-113),r:C(-28),y:250,ladder:'R'},{l:C(28),r:C(113),y:170,ladder:'L'},{l:C(158),r:C(243),y:250,ladder:'R'}],
  glass:[{c:C(-70),n:4,y:180},{c:C(200),n:4,y:180},{c:C(70),n:1,y:99,spot:true}]},
 // 8 Hollows - A low roof over the floor: end decks with ladders, glass skylights, and a ladderless centre plate. Gold: over the plate.
 {decks:[{l:C(-255),r:C(-170),y:285,ladder:'L'},{l:C(-34.5),r:C(34.5),y:285},{l:C(170),r:C(255),y:285,ladder:'R'}],
  glass:[{l:C(-162),n:6,y:285},{r:C(162),n:6,y:285},{c:C(-110),n:4,y:170},{c:C(110),n:4,y:170},{c:C(0),n:1,y:214,spot:true}]},
 // 9 Terminator Line - A tower and a long glass bridge on the day side; two ladderless islands step down on the night side. Gold: over the low island.
 {decks:[{l:C(-255),r:C(-170),y:135,ladder:'L'},{l:C(-15),r:C(105),y:200},{l:C(85),r:C(255),y:280}],
  glass:[{l:C(-162),n:8,y:135},{c:C(-120),n:4,y:250},{c:C(200),n:1,y:209,spot:true}]},
 // 10 Solar Fortress - A ring of decks round a thick glass core: a top bar, a ladderless west deck, a laddered east deck and a ladderless floor plate. Gold: under the core.
 {decks:[{l:C(-85),r:C(110),y:135,ladder:'R'},{l:C(-235),r:C(-65),y:215},{l:C(135),r:C(255),y:245,ladder:'R'},{l:C(-85),r:C(85),y:285}],
  glass:[{c:C(0),n:4,y:193},{c:C(0),n:4,y:199},{c:C(0),n:4,y:205},{c:C(0),n:1,y:214,spot:true}]}
],
venus:[
 // 1 Ash Plain - One high shelf on a single ladder with a long glass wing. Gold: over the shelf.
 {decks:[{l:C(-200),r:C(-115),y:160,ladder:'L'}],
  glass:[{l:C(-107),n:8,y:160},{r:C(-224),n:2,y:160},{c:C(-160),n:1,y:89,spot:true}]},
 // 2 Lava Bridge - A long bridge with ladders at both ends over two low glass islands. Gold: over the bridge.
 {decks:[{l:C(-170),r:C(170),y:160,ladder:'LR',split:true}],
  glass:[{c:C(-90),n:3,y:280},{c:C(90),n:3,y:280},{c:C(120),n:1,y:89,spot:true}]},
 // 3 Pancake Domes - Three short decks stacked on one central ladder (step off halfway), glass domes either side. Gold: over the top pancake.
 {decks:[{l:C(-42.5),r:C(42.5),y:140,ladder:'R'},{l:C(-42.5),r:C(42.5),y:215},{l:C(-42.5),r:C(42.5),y:290}],
  glass:[{c:C(-150),n:4,y:200},{c:C(150),n:4,y:200},{c:C(-10),n:1,y:69,spot:true}]},
 // 4 Maat Mons - A stepped volcano: two laddered shoulders, a ladderless summit reached by walking the glass bridge from the tower. Gold: over the summit.
 {decks:[{l:C(-255),r:C(-170),y:130,ladder:'L'},{l:C(-42.5),r:C(42.5),y:200},{l:C(-150),r:C(-60),y:265,ladder:'L'},{l:C(60),r:C(150),y:265,ladder:'R'}],
  glass:[{l:C(-162),n:7,y:130},{r:C(255),n:4,y:130},{c:C(22),n:1,y:129,spot:true}]},
 // 5 Sulfur Clouds - Wall ladders at two heights and floating glass clouds at four. Gold: over the left wall deck.
 {decks:[{l:Lw(8),r:Lw(93),y:170,ladder:'R'},{l:Rw(-93),r:Rw(-8),y:230,ladder:'L'}],
  glass:[{c:C(-90),n:5,y:140},{c:C(40),n:4,y:200},{c:C(120),n:3,y:150},{c:C(-30),n:3,y:270},{c:Lw(40),n:1,y:99,spot:true}]},
 // 6 Caldera - Two tall rims with wall ladders, a floating glass crust, and a ladderless bowl below (drop in past the crust). Gold: hangs over the bowl.
 {decks:[{l:C(-255),r:C(-140),y:150,ladder:'L'},{l:C(140),r:C(255),y:150,ladder:'R'},{l:C(-155),r:C(155),y:265,split:true}],
  glass:[{c:C(0),n:8,y:150},{c:C(-60),n:1,y:194,spot:true}]},
 // 7 Lightning Rods - Three narrow towers with glass caps; the middle cap holds the spot. Gold: in the middle cap.
 {decks:[{l:C(-230),r:C(-145),y:170,ladder:'L'},{l:C(-42.5),r:C(42.5),y:215,ladder:'R'},{l:C(145),r:C(230),y:170,ladder:'R'}],
  glass:[{c:C(-187.5),n:2,y:99},{c:C(187.5),n:2,y:99},{r:C(-10.625),n:2,y:144},{l:C(10.625),n:2,y:144},{c:C(0),n:1,y:144,spot:true},{c:C(-100),n:2,y:290},{c:C(100),n:2,y:290}]},
 // 8 Acid Shelters - High and low shelter roofs alternate; the low ones are ladderless (drop from the high ones), the west one has a glass window. Gold: over the east shelter.
 {decks:[{l:C(-255),r:C(-170),y:190,ladder:'L'},{l:C(-185),r:C(-130),y:270},{l:C(-87.5),r:C(-60),y:270},{l:C(-75),r:C(40),y:190,ladder:'R'},{l:C(60),r:C(185),y:270},{l:C(170),r:C(255),y:190,ladder:'R'}],
  glass:[{l:C(-130),n:2,y:270},{c:C(100),n:1,y:199,spot:true}]},
 // 9 Ishtar Terra - A big glass-edged plateau; walk off the west edge to two ladderless terraces below. Gold: over the low terrace.
 {decks:[{l:C(-85),r:C(170),y:140,ladder:'R',split:true},{l:C(-255),r:C(-165),y:220},{l:C(-175),r:C(-20),y:290}],
  glass:[{l:C(186),n:3,y:140},{r:C(-93),n:4,y:140},{c:C(80),n:4,y:265},{c:C(-60),n:1,y:219,spot:true}]},
 // 10 Venus Citadel - A raised keep with ladders both ends, two thick glass hatches out to ladderless side pens, a roof and a low shelf. Gold: in the west pen.
 {decks:[{l:C(-85),r:C(85),y:165,ladder:'LR'},{l:C(-255),r:C(-170),y:285},{l:C(170),r:C(255),y:285}],
  glass:[{r:C(-101),n:4,y:165},{r:C(-101),n:4,y:171},{l:C(101),n:4,y:165},{l:C(101),n:4,y:171},{c:C(0),n:4,y:94},{c:C(0),n:6,y:280},{c:C(-225),n:1,y:214,spot:true}]}
]
};})();

// ---------------------------------------------------------------- switching
const worldKey=()=>worldKeys[world];
// Gull (Earth) or UFO (Mercury, Venus) sheets. The UFO sheets sit in hidden
// <img data-src> tags so the browser build inlines them like every other image.
const flyerSheets=[['gull-atlas','ufo-atlas-src'],['gull-shadow-art','ufo-shadow-src'],['gull-drop-art','ufo-drop-src']];
const earthFlyerSrc={};
function swapFlyerSheets(){
 for(const [id,alt] of flyerSheets){const im=document.getElementById(id),other=document.getElementById(alt);if(!im||!other)continue;
   earthFlyerSrc[id]??=im.dataset.src;const want=world===2?earthFlyerSrc[id]:other.dataset.src;
   if(im.dataset.src!==want){im.dataset.src=want;if(im.getAttribute('src'))im.src=want;}}
}
function setWorld(w){
 w=Math.max(0,Math.min(2,w|0));const changed=w!==world;world=w;worldPace=worldPaceScale[w];
 const key=worldKeys[w];
 stages=w===2?earthStages:worldStageTables[key];
 stageMaps=w===2?earthStageMaps:worldMaps[key];
 masonry=w===2?earthMasonry:worldMasonry(key);
 document.body.dataset.world=key;document.getElementById('scenery').dataset.world=key;
 if(changed){
   if(w<2&&worldGold[w]===undefined)worldGold[w]=Math.floor(Math.random()*worldStageTables[key].length);
   // Every per-stage cache is keyed by the 0-9 stage index: drop them so
   // stage N of the new world never reuses stage N of the old one.
   ballTileSets.clear();ballReady=false;sunSpots.clear();prisms.clear();prismStage=-1;ladderKey='';brickWarmStage=-1;
   stageArtCache.clear();preBackdrop=null;nextBricks=null;nextWarm=null;
 }
 swapFlyerSheets();paintBriefing();
}
// ---------------------------------------------------------------- briefing
function paintBriefing(){
 const intro=document.getElementById('world-intro');if(!intro)return;
 const n=String(world+1),name=worldNames[world],nice=name[0]+name.slice(1).toLowerCase();
 intro.setAttribute('aria-label',`World ${n} — ${nice}. Stages 01 to 10.`);
 const num=intro.querySelectorAll('h2 small .pa-word')[1],big=intro.querySelector('h2>.pa-word');
 if(num){num.dataset.t=n;num.textContent=n;}if(big){big.dataset.t=name;big.textContent=name;}
}
// ---------------------------------------------------------------- unlocks
// Reaching a world's stage 01 unlocks it (saved). A phone that already has a
// V5/V6 high score has played Earth, so Earth starts unlocked there.
const worldSaveKey='pop-attack-worlds';
function unlockedWorlds(){
 let v=saved(worldSaveKey,null);
 if(v==null){v=best>0?'mercury,earth':'mercury';save(worldSaveKey,v);}
 const set=new Set(String(v).split(',').filter(k=>worldKeys.includes(k)));set.add('mercury');return set;
}
function unlockWorld(w){const set=unlockedWorlds();if(!set.has(worldKeys[w])){set.add(worldKeys[w]);save(worldSaveKey,[...set].join(','));}}
// Start world: the picker's choice; ?world=mercury|venus|earth for testing.
// Automated browsers skip the picker and start on Earth, as V6 did, unless
// the URL asks for ?picker or ?world.
const worldQuery=new URLSearchParams(location.search);
let pickedWorld=null;
function startWorld(){
 const q=worldKeys.indexOf(worldQuery.get('world'));if(q>=0)return q;
 if(pickedWorld!=null)return pickedWorld;
 return navigator.webdriver?2:0;
}
const WorldPicker={
 wanted(){return !worldQuery.has('world')&&(!navigator.webdriver||worldQuery.has('picker'));},
 open(done){
   const dlg=document.getElementById('world-modal');if(!dlg){done();return;}
   const open=unlockedWorlds();
   let sel=Number(saved('pop-attack-world-last',0));if(!open.has(worldKeys[sel]))sel=0;
   const cards=[...dlg.querySelectorAll('.wp-card')];
   const paint=()=>cards.forEach((c,i)=>{const lock=!open.has(worldKeys[i]);c.classList.toggle('lock',lock);c.classList.toggle('sel',i===sel);
     c.setAttribute('aria-disabled',lock?'true':'false');c.setAttribute('aria-pressed',i===sel?'true':'false');
     c.querySelector('.wp-st').textContent=lock?'REACH IT TO UNLOCK':'STAGES 01 — 10';});
   const go=()=>{close();pickedWorld=sel;save('pop-attack-world-last',sel);sfx('bark');done();};
   const pick=i=>{if(!open.has(worldKeys[i])){cards[i].classList.remove('nope');void cards[i].offsetWidth;cards[i].classList.add('nope');return false;}sel=i;paint();return true;};
   const key=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const d=e.key==='ArrowRight'?1:-1;
       for(let k=1;k<3;k++){const i=(sel+d*k+3)%3;if(open.has(worldKeys[i])){sel=i;break;}}paint();cards[sel].focus();}};
   cards.forEach((c,i)=>{c.onclick=()=>{const was=sel===i;if(pick(i)&&was)go();};});
   const close=()=>{dlg.removeEventListener('keydown',key);dlg.onclose=null;cards.forEach(c=>{c.onclick=null;});if(dlg.open)dlg.close();};
   dlg.querySelector('.wp-go').onclick=go;
   dlg.addEventListener('keydown',key);
   dlg.onclose=()=>{close();document.getElementById('primary')?.focus();};
   paint();
   dlg.showModal();dlg.querySelector('.wp-go').focus();
 }
};
// ---------------------------------------------------------------- materials
// Decks, glass and ladders re-skinned per world (user decision 6): Mercury
// riveted metal with blue-grey glass, Venus basalt with ember cracks and teal
// glass. Same canvas sizes as Earth's masonry, so prism() bakes them the same.
const worldMasonryCache={};
function worldMasonry(key){
 if(worldMasonryCache[key])return worldMasonryCache[key];
 const list=earthMasonry.map((pair,k)=>[null,(()=>{const c=surface(300,24),g=c.getContext('2d'),w=c.width;
   if(key==='venus'){
     const gr=g.createLinearGradient(0,1,0,22);gr.addColorStop(0,'#5a4450');gr.addColorStop(.3,'#3a2a33');gr.addColorStop(.85,'#2a1d25');gr.addColorStop(1,'#140c12');
     g.fillStyle='#140c12';g.fillRect(0,1,w,23);g.fillStyle=gr;g.fillRect(1,1,w-2,20);
     g.strokeStyle='#ff8a2a';g.lineWidth=1.1;for(let x=20+k*9;x<w-10;x+=46+k*3){g.beginPath();g.moveTo(x,2);g.lineTo(x+4,9);g.lineTo(x-2,14);g.lineTo(x+3,21);g.stroke();}
     g.fillStyle='#ff9b3d';g.fillRect(1,19.6,w-2,1.2);g.fillStyle='#ffd27a88';g.fillRect(1,1,w-2,.9);
   }else{
     const gr=g.createLinearGradient(0,1,0,22);gr.addColorStop(0,'#e4e2ef');gr.addColorStop(.25,'#a9a7bd');gr.addColorStop(.8,'#85839c');gr.addColorStop(1,'#4c4a62');
     g.fillStyle='#34324a';g.fillRect(0,1,w,23);g.fillStyle=gr;g.fillRect(1,1,w-2,20);
     for(let x=(k*13)%50;x<w;x+=50){g.fillStyle='#4c4a62';g.fillRect(x,1,1.2,20);g.fillStyle='#f4f2ff';g.fillRect(x+1.2,1,.8,20);
       for(const y of [4.5,16.5])for(const dx of [5,45]){g.fillStyle='#55536b';g.beginPath();g.arc(x+dx,y,1.6,0,7);g.fill();g.fillStyle='#ffffff';g.fillRect(x+dx-.8,y-.9,.8,.8);}}
   }
   return c;})()]);
 return worldMasonryCache[key]=list;
}
// Glass keeps Earth's shader and is recoloured once per cached swatch.
function worldGlassTint(c){
 if(world===2)return;const g=c.getContext('2d');
 g.save();g.globalCompositeOperation='color';g.globalAlpha=world===1?.7:.55;g.fillStyle=world===1?'#5fe0cf':'#d4e4ff';g.fillRect(0,0,c.width,c.height);g.restore();
 if(world===0){g.save();g.globalCompositeOperation='screen';g.fillStyle='#3a4258';g.fillRect(0,0,c.width,c.height);g.restore();}
}
// Venus ladders: Earth's steel darkened to iron, alpha kept.
function worldLadderTint(tile){
 if(world!==1)return;const keep=surface(tile.width,tile.height);keep.getContext('2d').drawImage(tile,0,0);
 const g=tile.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='multiply';g.fillStyle='#7a6470';g.fillRect(0,0,tile.width,tile.height);
 g.globalCompositeOperation='destination-in';g.drawImage(keep,0,0);g.restore();
}
// ---------------------------------------------------------------- planet life
// Drawn in code like the harbor's boat and dolphins (Earth keeps those):
// Mercury's corona, comets, meteors and a drifting probe; Venus's racing cloud
// bands, volcano smoke, lava glow, lightning and a balloon probe. Positions use
// the same narrow-screen art mapping as the harbor (narrowHarbor).
const artX=fx=>W*(narrowHarbor.matches?fx*1.16-.09:fx);
function lifeGlow(x,y,r,col,a){if(a<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');ctx.globalAlpha=Math.min(1,a);ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);}
function drawProbe(t,venus){
 // One slow crossing every 70 s (Mercury) / 85 s (Venus), like the harbor boat.
 const per=venus?85:70,p=((t+per*.35)%per)/per,x=-40+(W+80)*p,y=H*(venus?.30:.15)+Math.sin(t*.7)*3;
 ctx.save();ctx.translate(x,y);ctx.globalAlpha=.9;
 if(venus){ctx.strokeStyle='#5b3d3a';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(-4,4);ctx.lineTo(-2,13);ctx.moveTo(4,4);ctx.lineTo(2,13);ctx.stroke();
   const g=ctx.createRadialGradient(-2,-3,1,0,0,8);g.addColorStop(0,'#fff6e0');g.addColorStop(1,'#d79a74');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,7.5,0,7);ctx.fill();
   ctx.fillStyle='#4a3434';ctx.fillRect(-3,12.5,6,4);ctx.fillStyle='#ffd27a';ctx.fillRect(-1,13.5,2,1.4);}
 else{ctx.rotate(Math.sin(t*.4)*.15);ctx.fillStyle='#3b5a96';ctx.fillRect(-14,-2.2,9,4.4);ctx.fillRect(5,-2.2,9,4.4);ctx.strokeStyle='#9bb7e8';ctx.lineWidth=.5;ctx.strokeRect(-14,-2.2,9,4.4);ctx.strokeRect(5,-2.2,9,4.4);
   ctx.fillStyle='#d8d4c8';ctx.fillRect(-5,-3.5,10,7);ctx.fillStyle='#c79a3b';ctx.fillRect(-5,-3.5,10,2);ctx.strokeStyle='#d8d4c8';ctx.beginPath();ctx.moveTo(0,-3.5);ctx.lineTo(0,-8);ctx.stroke();
   if(Math.sin(t*3)>.6){ctx.fillStyle='#ff4a3a';ctx.beginPath();ctx.arc(0,-8.5,1.2,0,7);ctx.fill();}}
 ctx.restore();
}
function mercuryLife(t){
 const night=stage>=8,light=stages[stage].light,sx=artX(light[0]),sy=H*light[1];
 if(!night){
   // Soft corona pulse and slow rays round the big Sun (it is 3x Earth's).
   lifeGlow(sx,sy,150,'#fff3c0ff',.20+.08*Math.sin(t*1.7));
   ctx.save();ctx.translate(sx,sy);ctx.rotate(t*.05);
   for(let i=0;i<12;i++){ctx.rotate(Math.PI/6);ctx.globalAlpha=.10+.06*Math.sin(t*2+i*1.3);const g=ctx.createLinearGradient(60,0,120+10*Math.sin(t+i),0);
     g.addColorStop(0,'#fff8d8ff');g.addColorStop(1,'#fff8d800');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(58,-5);ctx.lineTo(125,0);ctx.lineTo(58,5);ctx.fill();}
   ctx.restore();
 }else{
   // Night side: a few bright stars twinkle.
   for(let i=0;i<14;i++){const x=W*((i*.137+.05)%1),y=H*(.03+((i*.211)%1)*.3),a=.35+.35*Math.sin(t*(1.3+i*.17)+i*2.1);
     ctx.globalAlpha=Math.max(0,a);ctx.fillStyle='#ffffff';ctx.fillRect(x-.6,y-2.2,1.2,4.4);ctx.fillRect(x-2.2,y-.6,4.4,1.2);}
 }
 // Comets: head and long tail, two lanes.
 for(const [per,off,y0,len] of [[11,.15,.10,150],[17,.6,.22,110]]){const p=((t/per+off)%1);if(p>.75)continue;const x=W*(1.1-1.4*p/.75),y=H*(y0+.18*p/.75);
   const tail=ctx.createLinearGradient(x,y,x+len,y-len*.32);tail.addColorStop(0,'#ffffffee');tail.addColorStop(.25,'#bfe4ffaa');tail.addColorStop(1,'#bfe4ff00');
   ctx.globalAlpha=1;ctx.strokeStyle=tail;ctx.lineWidth=3.2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+len,y-len*.32);ctx.stroke();lifeGlow(x,y,10,'#ffffffff',1);}
 // Meteors with small impact flashes and dust on the far plain.
 for(let i=0;i<3;i++){const p=(t/(2.6+i*.7)+i*.33)%1;
   if(p<.22){const q=p/.22,x0=W*(.18+.27*i),y0=H*(.08+.05*i);ctx.globalAlpha=1-q;ctx.strokeStyle='#fff3d0';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x0+40*q,y0+52*q);ctx.lineTo(x0+40*q-14,y0+52*q-18);ctx.stroke();}
   else if(p<.40){const q=(p-.22)/.18,x=W*(.25+.27*i),y=H*.6;lifeGlow(x,y,16,'#ffe2a0ff',(1-q)*.8);
     ctx.globalAlpha=.35*(1-q);ctx.fillStyle='#d9d2c6';ctx.beginPath();ctx.ellipse(x,y-4*q,6+10*q,2+3*q,0,0,7);ctx.fill();}}
}
function venusLife(t){
 const late=stage>=7;
 // Venus's super-fast winds: cloud bands race across the upper sky.
 for(let i=0;i<4;i++){const y=H*(.06+.07*i),x=((t*(24+9*i)+i*260)%(W+500))-250;ctx.globalAlpha=late?.12:.20;ctx.fillStyle=late?'#ffb48a':'#fff0c8';ctx.beginPath();ctx.ellipse(x,y,170-i*18,10+i*2,0,0,7);ctx.fill();}
 // Volcano smoke puffs rise and swell from the crater; the lava glow pulses.
 const vx=artX(.486),vy=H*.385;
 for(let i=0;i<8;i++){const p=(t/6+i/8)%1;const x=vx+Math.sin(p*5+i)*6+p*22,y=vy-p*90,r=5+p*17;ctx.globalAlpha=(late?.30:.42)*(1-p);
   const g=ctx.createRadialGradient(x-r*.3,y-r*.3,0,x,y,r);g.addColorStop(0,late?'#ffb08a':'#fff4e6');g.addColorStop(.7,late?'#7a4a44':'#d8bfae');g.addColorStop(1,late?'#7a4a4400':'#d8bfae00');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();}
 lifeGlow(vx,vy+3,30,'#ff7a1cff',(late?.55:.35)+.15*Math.sin(t*3.1));
 // An occasional lava spurt from the crater.
 const s=t%7.3;if(s<1.1){const q=s/1.1;for(let k=0;k<5;k++){const a=-1.2-k*.18,v=36+k*5,x=vx+Math.cos(a)*v*q*.6,y=vy+Math.sin(a)*v*q+50*q*q;ctx.globalAlpha=1-q;ctx.fillStyle='#ffb347';ctx.beginPath();ctx.arc(x,y,1.6,0,7);ctx.fill();}}
 // Lightning inside the clouds, with a brief sky flash.
 const L=t%(late?3.9:5.2);if(L<.28){ctx.globalAlpha=(.28-L)*1.6;ctx.fillStyle='#fff6dc';ctx.fillRect(0,0,W,H*.45);ctx.globalAlpha=1;ctx.strokeStyle='#fffbe8';ctx.lineWidth=2.2;ctx.beginPath();
   let x=W*(.15+.6*((Math.floor(t/5.2)*.37)%1)),y=H*.05;ctx.moveTo(x,y);for(let k=0;k<6;k++){x+=(k%2?14:-10);y+=H*.035;ctx.lineTo(x,y);}ctx.stroke();}
 // A light acid drizzle on the last stages.
 if(stage>=7){ctx.globalAlpha=.22;ctx.strokeStyle='#ffe0a8';ctx.lineWidth=.7;ctx.beginPath();
   for(let i=0;i<40;i++){const x=((i*97.3+t*40)%(W+40))-20,y=((i*53.1+t*260)%(H*.9));ctx.moveTo(x,y);ctx.lineTo(x-3,y+9);}ctx.stroke();}
}
function drawWorldLife(){
 const t=bayTime;ctx.save();
 if(!lowGraphics){if(world===0)mercuryLife(t);else venusLife(t);}
 drawProbe(t,world===1);
 ctx.restore();
}
