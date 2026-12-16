'use strict';
// V6-tweak1 (user): Worlds 1 and 2, Mercury and Venus, before Earth (World 3).
// A run plays Mercury 01-10 -> Venus 01-10 -> Earth 01-10. `stage` stays the
// 0-9 index inside the current world, so everything Earth does by stage number
// (tide, lantern, gull limits, drop rates, timers) is unchanged; `world` picks
// the stage table, maps, backdrops and life. Earth (world 2) is the default,
// so the title screen and every existing test see exactly V6.
const worldKeys=['mercury','venus','earth','mars','moon'],worldNames=['MERCURY','VENUS','EARTH','MARS','MOON'];
// Mercury 10% gentler, Venus 5% (user decision 3). Balls take it through the
// stage pace below; gulls/UFOs read worldPace in play-gulls.js.
const worldPaceScale=[.90,.95,1,1.03,1.08];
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
// Development integration: new stages use the authored draft maps, the
// established ball mechanics, and steadily increasing raw pace. Subject to playtesting.
for(const key of ['mars','moon']){
 worldStageTables[key]=nextWorldDrafts[key].map((s,i)=>({name:s.name,sky:key==='mars'?'#ffd2af':'#d7e3ff',light:key==='mars'?[.76,.25]:[.72,.18],ballRow:key==='mars'?6:8,
  pace:s.proposed_ball_pace/(i>=2?1-.01*i:1),balls:earthBallSets[i].map(b=>b.slice())}));
}
const worldHours={
 mercury:['DAWN RIM','SUNRISE','MORNING GLARE','HIGH SUN','NOON BLAZE','AFTERNOON','LONG SHADOWS','SUNSET RIM','TERMINATOR','NIGHT SIDE'],
 venus:['PALE HAZE','MORNING VEIL','SULFUR GLOW','HIGH HAZE','AMBER','COPPER','EMBER DUSK','RED TWILIGHT','ASH NIGHT','LAVA NIGHT'],
 mars:nextWorldDrafts.mars.map(s=>s.name.toUpperCase()),moon:nextWorldDrafts.moon.map(s=>s.name.toUpperCase())};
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

// New layouts are kept separately from the existing world data.
worldMaps.mars=nextWorldDrafts.mars;worldMaps.moon=nextWorldDrafts.moon;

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
 w=Math.max(0,Math.min(worldKeys.length-1,w|0));const changed=w!==world;world=w;worldPace=worldPaceScale[w];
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
 if(w>=3){const prefix=w===3?'mars':'moon';for(const id of [prefix+'-rock-art',...[2,3,4,5].map(i=>prefix+'-rock-art-'+i),...(w===3?['mars-dust-devil-art']:[])]){const im=document.getElementById(id);if(im&&!im.getAttribute('src')){im.src=im.dataset.src;if(im.decode)im.decode().catch(()=>{});}}}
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
// Local development override: turn off before a production build.
// It only exposes implemented worlds and does not alter saved progress.
const DEV_UNLOCK_ALL_WORLDS=true;
function savedUnlockedWorlds(){
 let v=saved(worldSaveKey,null);
 if(v==null){v=best>0?'mercury,earth':'mercury';save(worldSaveKey,v);}
 const set=new Set(String(v).split(',').filter(k=>worldKeys.includes(k)));set.add('mercury');return set;
}
function unlockedWorlds(){return DEV_UNLOCK_ALL_WORLDS?new Set(worldKeys):savedUnlockedWorlds();}
function unlockWorld(w){const set=savedUnlockedWorlds();if(!set.has(worldKeys[w])){set.add(worldKeys[w]);save(worldSaveKey,[...set].join(','));}}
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
// ---------------------------------------------------------------- travel map
// Pixel solar system in Super Mario Land 2 style, replacing the card picker
// (user, 2026-12-06; layout re-done same day: the four planets circle the sun).
// Everything — font included — is drawn in code on a 640x360 HD-pixel canvas
// (2x the original 320x180; user wants modern, still-pixel art) scaled with
// image-rendering:pixelated, so no new assets. Planets drift along dotted
// elliptical orbits and pass behind the sun on the far side; the ship flies to
// a planet's live position. The Moon node circles the Earth and stays hidden
// until the other four worlds are cleared (user directive same day).
const WorldMap=(()=>{
 const MW=640,MH=360,CX=320,CY=180,TAU=Math.PI*2;
 const cv=()=>document.getElementById('map-canvas');
 const FONT={A:[2,5,7,5,5],B:[6,5,6,5,6],C:[3,4,4,4,3],D:[6,5,5,5,6],E:[7,4,6,4,7],F:[7,4,6,4,4],G:[3,4,5,5,3],
 H:[5,5,7,5,5],I:[7,2,2,2,7],J:[1,1,1,5,2],K:[5,5,6,5,5],L:[4,4,4,4,7],M:[5,7,7,5,5],N:[6,5,5,5,5],O:[2,5,5,5,2],
 P:[6,5,6,4,4],Q:[2,5,5,6,3],R:[6,5,6,5,5],S:[3,4,2,1,6],T:[7,2,2,2,2],U:[5,5,5,5,7],V:[5,5,5,5,2],W:[5,5,7,7,5],
 X:[5,5,2,5,5],Y:[5,5,2,2,2],Z:[7,1,2,4,7],'0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[7,1,7,4,7],'3':[7,1,3,1,7],
 '4':[5,5,7,1,1],'5':[7,4,7,1,7],'6':[7,4,7,5,7],'7':[7,1,2,2,2],'8':[7,5,7,5,7],'9':[7,5,7,1,7],
 '-':[0,0,7,0,0],'.':[0,0,0,0,2],'!':[2,2,2,0,2],' ':[0,0,0,0,0]};
 function text(g,str,x,y,s,col,center){str=[...String(str).toUpperCase()];const w=str.length*4*s-s;
  let cx=Math.round(center?x-w/2:x);g.fillStyle=col;
  for(const ch of str){const gl=FONT[ch];if(gl)for(let r=0;r<5;r++)for(let c=0;c<3;c++)if(gl[r]>>(2-c)&1)g.fillRect(cx+c*s,y+r*s,s,s);cx+=4*s;}return w;}
 function pixCircle(g,cx,cy,r,col){g.fillStyle=col;for(let dy=-r;dy<=r;dy++){const dx=Math.floor(Math.sqrt(r*r-dy*dy));g.fillRect(cx-dx,cy+dy,dx*2+1,1);}}
 function pixRing(g,cx,cy,r,col){g.fillStyle=col;const n=Math.max(10,Math.round(r*4));for(let i=0;i<n;i++){const a=i/n*6.283;g.fillRect(Math.round(cx+Math.cos(a)*r),Math.round(cy+Math.sin(a)*r),1,1);}}
 function paintMercury(g,x,y,r){pixCircle(g,x,y,r,'#a49ec2');pixCircle(g,x-Math.round(r*.3),y-Math.round(r*.35),Math.round(r*.62),'#c8c3dd');
  for(const[a,b,cr]of[[.32,-.18,.30],[-.42,.28,.24],[.12,.5,.19],[-.2,-.55,.17],[.55,.3,.13]]){
   const cx2=x+Math.round(a*r),cy2=y+Math.round(b*r),cr2=Math.max(2,Math.round(cr*r));
   pixCircle(g,cx2,cy2,cr2,'#6f687f');pixCircle(g,cx2,cy2-Math.max(1,cr2>>2),Math.max(1,cr2-2),'#8d87a6');}
}
 function paintVenus(g,x,y,r){pixCircle(g,x,y,r,'#dca765');
  for(let i=0;i<6;i++){const dy=Math.round(-r+(i+.5)*r/3);g.fillStyle=i%2?'#f2d494':'#b87c38';
   const dx=Math.floor(Math.sqrt(Math.max(0,r*r-dy*dy)));if(dx<=0)continue;
   g.fillRect(x-dx,y+dy,dx*2+1,1);g.fillRect(x-dx+((i*7)%9),y+dy+1,Math.max(2,dx-((i*7)%9)-2),1);}
  pixCircle(g,x-Math.round(r*.28),y-Math.round(r*.3),Math.round(r*.34),'#f7dfa8');
}
 function paintEarth(g,x,y,r){pixCircle(g,x,y,r,'#3f7dd0');
  for(const[a,b,cr]of[[-.42,-.28,.42],[.38,.12,.34],[-.12,.5,.30],[.52,-.44,.24],[.05,-.62,.18]])pixCircle(g,x+Math.round(a*r),y+Math.round(b*r),Math.round(cr*r),'#57a14b');
  pixCircle(g,x,y-Math.round(r*.8),Math.max(2,Math.round(r*.2)),'#eaf2ff');
  for(const[a,b,w]of[[-.25,-.45,3],[.32,-.05,4],[-.5,.28,3],[.15,.45,2]]){g.fillStyle='#f2f8ff';
   g.fillRect(x+Math.round(a*r),y+Math.round(b*r),w*2,2);g.fillRect(x+Math.round(a*r)+1,y+Math.round(b*r)-1,w*2-2,1);}
}
 function paintMars(g,x,y,r){pixCircle(g,x,y,r,'#c25a36');pixCircle(g,x-Math.round(r*.3),y-Math.round(r*.35),Math.round(r*.55),'#e08a5a');
  for(const[a,b,cr]of[[.25,-.08,.28],[-.4,.32,.22],[.45,.4,.18]])pixCircle(g,x+Math.round(a*r),y+Math.round(b*r),Math.round(cr*r),'#7a2a18');
  g.fillStyle='#8a341f';g.fillRect(x-Math.round(r*.1),y+Math.round(r*.05),Math.round(r*.75),1);
  g.fillStyle='#efe7db';g.fillRect(x-Math.round(r*.28),y-Math.round(r*.82),Math.round(r*.56),Math.max(1,Math.round(r*.14)));
}
 function paintMoon(g,x,y,r){pixCircle(g,x,y,r,'#c9c9d4');pixCircle(g,x-Math.round(r*.3),y-Math.round(r*.35),Math.round(r*.55),'#e4e4ee');
  for(const[a,b,cr]of[[-.3,-.25,.28],[.35,.3,.22],[-.1,.55,.16]]){const cx2=x+Math.round(a*r),cy2=y+Math.round(b*r),cr2=Math.max(2,Math.round(cr*r));
   pixCircle(g,cx2,cy2,cr2,'#84849a');pixCircle(g,cx2,cy2-Math.max(1,cr2>>2),Math.max(1,cr2-1),'#a5a5b8');}
}
 function padlock(g,x,y){g.fillStyle='#c3cad8';g.fillRect(x-5,y-6,10,2);g.fillRect(x-5,y-4,2,4);g.fillRect(x+3,y-4,2,4);
  g.fillRect(x-7,y,14,12);g.fillStyle='#3a4052';g.fillRect(x-1,y+4,2,4);}
 function flag(g,x,y){g.fillStyle='#e8e4da';g.fillRect(x,y-14,2,14);g.fillStyle='#e94f24';g.fillRect(x+2,y-14,8,4);g.fillRect(x+2,y-10,6,2);}
 // Ship sprite (15x7): w hull, r red, y stripe, d window, s skin, h hair.
 const SHIP=['.....wwwwww....','..r.wwwwwwwrr..','.rr.ywddwwrrrr.','rrrywshdwwrrrrr','.rr.ywddwwrrrr.','..r.wwwwwwwrr..','.....wwwwww....'];
 const SHIPCOL={w:'#f4f6fb',r:'#e94f24',y:'#ffd21a',d:'#101832',s:'#ffd9a8',h:'#5b3b2a'};
 function drawShip(g,x,y,dir,flame,t){for(let r=0;r<SHIP.length;r++)for(let c=0;c<15;c++){const ch=SHIP[r][dir<0?14-c:c];if(SHIPCOL[ch]){g.fillStyle=SHIPCOL[ch];g.fillRect(x-15+c*2,y-7+r*2,2,2);}}
  if(flame){const f=(t*11|0)%2;g.fillStyle='#ffd21a';g.fillRect(x-19-f*2,y-2,4,2);g.fillRect(x-19-f*2,y,4,2);
   g.fillStyle='#ff8a1e';g.fillRect(x-21-f*2,y,2,2);if(f)g.fillRect(x-23,y,2,2);}}
 // Nodes: planets ride elliptical orbits around the sun (slow, period in
 // seconds). The Moon circles Earth and stays hidden until revealed, except
 // when the local development unlock override is enabled.
 // HD layout: rings differ by 10-12px at their closest points and Mercury
 // clears the corona by a real gap of space (user: more room between planets).
 const nodes=[
  {key:'mercury',w:'WORLD 1',rx:120,ry:94, a0:-0.55,spd:TAU/34, r:14,paint:paintMercury},
  {key:'venus',  w:'WORLD 2',rx:180,ry:102,a0:2.2,  spd:TAU/58, r:20,paint:paintVenus},
  {key:'earth',  w:'WORLD 3',rx:236,ry:112,a0:0.35, spd:TAU/88, r:22,paint:paintEarth},
  {key:'mars',   w:'WORLD 4',rx:288,ry:122,a0:3.55, spd:TAU/126,r:18,paint:paintMars},
  {key:'moon',   w:'WORLD 5',moonOrbit:true,rx:38,ry:14,a0:1.1,spd:TAU/40,r:12,paint:paintMoon,final:true,hidden:true},
 ];
 const nodeOf=key=>nodes.find(n=>n.key===key);
 const cleared=i=>i+1<worldKeys.length&&savedUnlockedWorlds().has(worldKeys[i+1]);
 let openT=0;
 function posOf(n,lt){
  if(n.moonOrbit){const e=posOf(nodeOf('earth'),lt);
   return{x:e.x+Math.cos(n.a0+lt*n.spd)*n.rx,y:e.y+Math.sin(n.a0+lt*n.spd)*n.ry};}
  return{x:CX+Math.cos(n.a0+lt*n.spd)*n.rx,y:CY+Math.sin(n.a0+lt*n.spd)*n.ry};}
 // ---- mutable scene state (one map open at a time) ----
 let dock='mercury',sel='mercury',flight=null,shake=null,flash=null,toast=null,puffs=[],stars=[],s=9,cancelGoOn=false;
 const rnd=()=>((s=Math.imul(s,48271)%2147483647)>>>0)/2147483647;
 for(let i=0;i<150;i++)stars.push({x:rnd()*MW|0,y:rnd()*MH|0,ph:rnd()*6.28,sp:.5+rnd()*1.4,b:rnd()<.3,a:rnd()<.08,g:rnd()<.12});
 const T=()=>performance.now()/1000,easeIO=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
 let raf=0,dlg=null,doneCb=null,autoKey=null,clickH=null;
 const C={bg0:'#0a0d26',bg1:'#111638',star:'#e8eeff',star2:'#9aa6ff',starA:'#ffd9a0',path:'#333c6e',lit:'#ffd21a'};
 const CLOSE={x:MW-40,y:4,w:36,h:36};
 function bez(sx,sy,cx2,cy2,ex,ey,u){const i=1-u;return{x:i*i*sx+2*i*u*cx2+u*u*ex,y:i*i*sy+2*i*u*cy2+u*u*ey};}
 function flightCurve(lt){const A=posOf(nodeOf(dock),lt),B=posOf(nodeOf(flight.toKey),lt);
  let px=-(B.y-A.y),py=B.x-A.x;const l=Math.hypot(px,py)||1;px/=l;py/=l;
  const mx=(A.x+B.x)/2,my=(A.y+B.y)/2;
  if(px*(mx-CX)+py*(my-CY)<0){px=-px;py=-py;} // bow the route away from the sun
  return{A,B,cx:mx+px*44,cy:my+py*44};}
 const HALO=[...Array(120)].map((_,i)=>i/120*TAU);
 function ditherRing(g,cx,cy,r,col){g.fillStyle=col;const n=Math.round(r*7);
  for(let i=0;i<n;i+=2){const a=i/n*TAU;g.fillRect(Math.round(cx+Math.cos(a)*r),Math.round(cy+Math.sin(a)*r),1,1);}}
 function drawSun(g,t){const pul=.5+.5*Math.sin(t*1.7);
  g.fillStyle=`rgba(255,150,40,${(.08+.06*pul).toFixed(3)})`;
  for(let i=0;i<HALO.length;i++){const a=HALO[i],rr=58+(i*7)%8+pul*2.5;
   g.fillRect(Math.round(CX+Math.cos(a)*rr),Math.round(CY+Math.sin(a)*rr),1,1);}
  for(let i=0;i<16;i++){const a=t*.05+i*TAU/16,len=(i%2?12:7)+Math.sin(t*2+i)*2;
   for(let d=58;d<58+len;d++){g.fillStyle=d<63?'#ff9a1e':'#ffb524';
    g.fillRect(Math.round(CX+Math.cos(a)*d),Math.round(CY+Math.sin(a)*d),2,1);}}
  for(let i=0;i<5;i++){const a=-t*.03+i*TAU/5+.4;
   for(let d=58;d<72;d++){g.fillStyle='rgba(255,181,36,.5)';
    g.fillRect(Math.round(CX+Math.cos(a)*d),Math.round(CY+Math.sin(a)*d),2,1);}}
  pixCircle(g,CX,CY,52,'#ff6a12');pixCircle(g,CX,CY,46,'#ff8a1e');pixCircle(g,CX,CY,39,'#ffb524');
  pixCircle(g,CX,CY,30,'#ffd21a');pixCircle(g,CX,CY,20,'#ffe97a');pixCircle(g,CX,CY,11,'#fff3b0');pixCircle(g,CX,CY,5,'#fffbe0');
  ditherRing(g,CX,CY,45,'#ff6a12');ditherRing(g,CX,CY,38,'#ff8a1e');ditherRing(g,CX,CY,29,'#ffb524');
  ditherRing(g,CX,CY,19,'#ffd21a');ditherRing(g,CX,CY,10,'#ffe97a');
  for(let i=0;i<7;i++){const a=t*.25+i*2.4,rr=(i*11)%34+4;
   g.fillStyle=i%2?'#fff7c8':'#ffe97a';g.fillRect(Math.round(CX+Math.cos(a)*rr),Math.round(CY+Math.sin(a)*rr),3,2);}}
 function drawNode(g,p,lt,t){if(p.hidden)return;
  const pos=posOf(p,lt),px=Math.round(pos.x),py=Math.round(pos.y);
  const unl=unlockedWorlds().has(p.key)||p.key===autoKey;
  const shX=shake&&shake.key===p.key?Math.round(Math.sin((t-shake.t0)*40)*7*Math.max(0,1-(t-shake.t0)/.45)):0;
  const x=px+shX;
  g.globalAlpha=.7;pixCircle(g,x,py,p.r+1,'#0d1026');g.globalAlpha=1; // soft outline
  p.paint(g,x,py,p.r);
  // Terminator dithers across the side away from the sun; rim light on the lit edge.
  {const sdx=x-CX,sdy=py-CY,sl=Math.hypot(sdx,sdy)||1,ox=Math.round(sdx/sl*p.r*.42),oy=Math.round(sdy/sl*p.r*.42);
   g.globalAlpha=.28;pixCircle(g,x+ox,py+oy,p.r,'#10142a');
   g.globalAlpha=.28;g.fillStyle='#10142a';
   for(let dy=-p.r;dy<=p.r;dy++){const dx=Math.floor(Math.sqrt(p.r*p.r-dy*dy));
    for(let gx=x+ox-dx;gx<=x+ox+dx;gx++)if((gx+py+dy)&1)g.fillRect(gx,py+dy,1,1);}
   g.globalAlpha=1;
   const sa=Math.atan2(py-CY,x-CX);g.fillStyle='rgba(255,244,214,.5)';
   for(let a=-1;a<=1.01;a+=.125)g.fillRect(x+Math.round(Math.cos(sa+a)*(p.r-1)),py+Math.round(Math.sin(sa+a)*(p.r-1)),1,1);}
  if(!unl){g.globalAlpha=.55;pixCircle(g,x,py,p.r+1,'#0d1026');g.globalAlpha=1;padlock(g,x-2,py-6);}
  const ci=worldKeys.indexOf(p.key);
  if(ci>=0&&cleared(ci))flag(g,x+p.r+2,py-p.r+2);
  if(p.key===sel){const blink=Math.sin(t*6)>0;pixRing(g,x,py,p.r+4,blink?C.lit:'#7a6410');}
  if(flash&&flash.key===p.key){const a=(t-flash.t0)/.8;if(a<1)pixRing(g,x,py,p.r+5+a*24,`rgba(255,210,26,${1-a})`);}
  return{x,y:py};}
 function drawDockedShip(g,lt,t,front){const p=nodeOf(dock);if(p.hidden)return;
  const far=Math.sin(p.moonOrbit?p.a0+lt*p.spd:p.a0+lt*p.spd)<-.05;
  if(far===front)return;
  const pos=posOf(p,lt);
  drawShip(g,Math.round(pos.x+p.r*.9+Math.sin(t*2)*2),Math.round(pos.y-p.r*.9+Math.sin(t*1.4)*2),1,!!flight,t);}
 function draw(){const c=cv();if(!c)return;const g=c.getContext('2d');const t=T(),lt=t-openT;
  g.fillStyle=C.bg0;g.fillRect(0,0,MW,MH);g.fillStyle=C.bg1;g.fillRect(0,0,MW,184);
  g.fillStyle=C.bg0;for(let x=0;x<MW;x+=2)g.fillRect(x+(x%4?0:1),184,1,1);g.fillStyle=C.bg1;for(let x=1;x<MW;x+=4)g.fillRect(x,185,1,1);
  for(const st of stars){const tw=Math.sin(t*st.sp+st.ph)>.2?1:.4;g.fillStyle=st.a?C.starA:st.b?C.star:C.star2;g.globalAlpha=tw;g.fillRect(st.x,st.y,st.g?2:1,st.g?2:1);}g.globalAlpha=1;
  const cc=((t*1.2)%14);if(cc<3.2){const u=cc/3.2,cx=-20+u*(MW+40),cy=92-u*16;g.fillStyle='#ffffff';g.fillRect(cx|0,cy|0,2,2);g.fillStyle=C.lit;for(let i=1;i<8;i++){g.globalAlpha=1-i/8;g.fillRect(cx-i*4|0,cy+i*2|0,2,2);}g.globalAlpha=1;}
  g.strokeStyle='#232a55';g.strokeRect(1.5,1.5,MW-3,MH-3);
  const unlocked=unlockedWorlds();
  // dotted orbit rings (the Moon's own ring appears around the Earth with it)
  for(const p of nodes){if(p.hidden)continue;
   const ring=(a,rx,ry,ox,oy)=>{const n=Math.max(40,Math.round(rx*.9));g.fillStyle=C.path;
    for(let i=0;i<n;i++){const an=i/n*TAU;g.fillRect(Math.round(ox+Math.cos(an)*rx),Math.round(oy+Math.sin(an)*ry),1,1);}};
   if(p.moonOrbit){const e=posOf(nodeOf('earth'),lt);ring(0,p.rx,p.ry,e.x,e.y);}
   else ring(0,p.rx,p.ry,CX,CY);}
  // flight route: live curve dock -> target, dots light up one by one
  if(flight){const F=flightCurve(lt),u=easeIO(Math.min(1,(t-flight.t0)/flight.dur));
   for(let i=0;i<=36;i++){const uu=i/36,q=bez(F.A.x,F.A.y,F.cx,F.cy,F.B.x,F.B.y,uu);
    g.fillStyle=uu<=u?C.lit:'#3a4470';g.fillRect(Math.round(q.x),Math.round(q.y),1,1);}}
  // planets: far side behind the sun, near side in front
  const far=[],near=[];
  for(const p of nodes){if(p.hidden)continue;const sn=Math.sin(p.a0+lt*p.spd);(sn<-.05?far:near).push(p);}
  for(const p of far)drawNode(g,p,lt,t);
  drawSun(g,t);
  for(const p of near)drawNode(g,p,lt,t);
  drawDockedShip(g,lt,t,false);
  // engine puffs + the flying ship above everything
  for(let i=puffs.length-1;i>=0;i--){const p=puffs[i];p.life-=.05;if(p.life<=0){puffs.splice(i,1);continue;}
   g.fillStyle=`rgba(200,210,240,${p.life*.5})`;g.fillRect(p.x,p.y,p.life>.5?3:2,p.life>.5?3:2);}
  if(flight){const F=flightCurve(lt),raw=Math.min(1,(t-flight.t0)/flight.dur),u=easeIO(raw);
   const q0=bez(F.A.x,F.A.y,F.cx,F.cy,F.B.x,F.B.y,Math.max(0,u-.02)),q=bez(F.A.x,F.A.y,F.cx,F.cy,F.B.x,F.B.y,u);
   if(Math.random()<.45)puffs.push({x:Math.round(q.x)-(q.x>=q0.x?18:-18),y:Math.round(q.y)+2,life:1});
   drawShip(g,Math.round(q.x),Math.round(q.y+Math.sin(t*9)),q.x>=q0.x?1:-1,true,t);
   if(raw>=1){const tgt=nodeOf(flight.toKey);dock=tgt.key;sel=tgt.key;flash={key:tgt.key,t0:T()};flight=null;puffs.length=0;
    sfx('bark');setToast(`DOCKED AT ${tgt.w} - ${tgt.key.toUpperCase()}`,1.4);
    const idx=nodes.indexOf(tgt);if(idx>=0&&idx<worldKeys.length){pickedWorld=idx;save('pop-attack-world-last',idx);}
    setTimeout(()=>{const d=doneCb;doneCb=null;close();d&&d();},900);}}
  else drawDockedShip(g,lt,t,true);
  text(g,'SOL SYSTEM',12,6,1,C.lit);
  text(g,'CHOOSE YOUR ROUTE',12,13,2,'#ffffff');
  // Touch-first: phones have no Esc key — a pixel close button top right.
  g.fillStyle='rgba(11,16,48,.85)';g.fillRect(MW-36,8,28,28);
  g.strokeStyle='#3a4470';g.strokeRect(MW-35.5,8.5,27,27);
  g.fillStyle='#c9d2ea';for(let i=0;i<4;i++){g.fillRect(MW-28+i*3,14+i*3,2,2);g.fillRect(MW-28+i*3,23-i*3,2,2);}
  const ht=toast&&T()-toast.t0<toast.d;
  const sp=nodeOf(sel)||nodeOf(dock),sunl=unlockedWorlds().has(sp.key)||sp.key===autoKey,sci=worldKeys.indexOf(sp.key);
  const state=sunl?(cleared(sci)?'CLEARED':'STAGES 01-10'):(sp.final?'FINAL - LOCKED':'LOCKED');
  const hint=sel===dock?'TAP TO ENTER':'TAP A PLANET TO FLY';
  const msg=ht?toast.m:flight?'EN ROUTE...':`${sp.w} - ${sp.key.toUpperCase()} - ${state}   |   ${hint}`;
  if(msg){const mw=msg.length*8+16;g.fillStyle=ht?'#0b1030ee':'#0b1030a8';g.fillRect(MW/2-mw/2|0,MH-27,mw,23);
   g.strokeStyle=ht?C.lit:'#232a55';g.strokeRect(MW/2-mw/2+.5|0,MH-26.5,mw-1,22);
   text(g,msg,MW/2,MH-21,2,ht?C.lit:'#c9d2ea',true);}}
 function setToast(m,d){toast={m,t0:T(),d}}
 function enter(){const idx=nodes.findIndex(n=>n.key===dock);
  if(idx<0||idx>=worldKeys.length){setToast('COMING SOON',1.5);return;}
  pickedWorld=idx;save('pop-attack-world-last',idx);sfx('bark');
  const d=doneCb;doneCb=null;close();d&&d();}
 function launch(node){if(!node||node.hidden||flight)return;
  if(node.key===dock){enter();return;}
  const unlocked=unlockedWorlds();
  if(!(unlocked.has(node.key)||node.key===autoKey)){shake={key:node.key,t0:T()};setToast(node.key==='mars'?'MARS IS LOCKED - REACH IT TO UNLOCK':`${node.key.toUpperCase()} IS LOCKED - REACH IT TO UNLOCK`,2.2);return;}
  sfx('bark');flight={toKey:node.key,t0:T(),dur:1.3+.25*Math.hypot(node.rx||0,node.ry||0)/120};sel=node.key;}
 function loop(){if(!dlg||!dlg.open)return;draw();raf=requestAnimationFrame(loop);}
 // Esc on a fresh run returns to the title; after a world clear the map was
 // reached from the clear screen, so it must go on to the briefing. The
 // on-screen close button runs the same path (phones have no Esc).
 function doCancel(){const d=doneCb,goOn=cancelGoOn;doneCb=null;close();if(goOn)d&&d();}
 function canvasClick(e){const c=cv();if(!c)return;const r=c.getBoundingClientRect();
  const x=(e.clientX-r.left)*MW/r.width,y=(e.clientY-r.top)*MH/r.height,lt=T()-openT;
  if(x>=CLOSE.x&&x<CLOSE.x+CLOSE.w&&y>=CLOSE.y&&y<CLOSE.y+CLOSE.h){doCancel();return;}
  const n=nodes.find(n=>{if(n.hidden)return false;const q=posOf(n,lt);return Math.hypot(x-q.x,y-q.y)<n.r+16;});
  if(!n)return;sel=n.key;launch(n);}
 function close(){cancelAnimationFrame(raf);raf=0;
  if(clickH){const c=cv();c&&c.removeEventListener('click',clickH);clickH=null;}
  if(dlg){dlg.onkeydown=null;dlg.oncancel=null;dlg.onclose=null;if(dlg.open)dlg.close();}
  dlg=null;flight=null;shake=null;flash=null;toast=null;puffs.length=0;autoKey=null;}
 return{
  _debug(){const lt=T()-openT;return {dock,sel,flight:!!flight,autoKey,close:[CLOSE.x+CLOSE.w/2,CLOSE.y+CLOSE.h/2],pos:nodes.map(n=>{const q=n.hidden?null:posOf(n,lt);return{key:n.key,x:q&&q.x,y:q&&q.y};})};},
  wanted(){return !worldQuery.has('world')&&(!navigator.webdriver||worldQuery.has('map')||worldQuery.has('picker'));},
  open(opts={}){
   const c=cv();if(!c){opts.done&&opts.done();return;}
   doneCb=opts.done||null;cancelGoOn=opts.to!=null;openT=T();
   nodeOf('moon').hidden=!(DEV_UNLOCK_ALL_WORLDS||saved('pop-attack-mars-cleared','0')==='1'||opts.to===4);
   const unlocked=unlockedWorlds();
   // Dock at the last world played; fall back to Mercury. autoKey marks the
   // world the campaign is flying to next (its stage 1 unlocks it on arrival).
   dock=worldKeys[Number(saved('pop-attack-world-last',0))]||'mercury';
   if(!unlocked.has(dock))dock=unlocked.has('venus')?'venus':'mercury';
   sel=dock;
   if(opts.to!=null)autoKey=worldKeys[opts.to];
   dlg=document.getElementById('world-modal');
   dlg.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();
     const un=nodes.filter(n=>!n.hidden&&(unlocked.has(n.key)||n.key===autoKey));
     let k=un.findIndex(n=>n.key===sel);if(k<0)k=0;k=(k+(e.key==='ArrowRight'?1:-1)+un.length)%un.length;sel=un[k].key;}
    else if(e.key==='Enter'){e.preventDefault();launch(nodeOf(sel));}};
   dlg.oncancel=e=>{e.preventDefault();doCancel();};
   dlg.onclose=()=>{document.getElementById('primary')?.focus();};
   clickH=canvasClick;c.addEventListener('click',clickH);
   dlg.showModal();c.focus();
   loop();
   if(opts.to!=null){const to=nodeOf(autoKey);
     // The ship anchors at the world just cleared, then flies on to the new one.
     dock=worldKeys[Math.max(0,opts.to-1)]||'mercury';sel=dock;
     setToast(`WORLD ${opts.to} CLEARED - COURSE SET FOR ${worldKeys[opts.to].toUpperCase()}`,1.8);
     setTimeout(()=>{if(dlg&&!flight)launch(to);},1400);}}
 };
})();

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
 if(world>=3){if(!lowGraphics)drawNewWorldLife(t,world===3);}
 else{if(!lowGraphics){if(world===0)mercuryLife(t);else venusLife(t);}
 drawProbe(t,world===1);}
 ctx.restore();
}

const rockShadowCache=new WeakMap();
function rockShadow(im){
 let shadow=rockShadowCache.get(im);if(shadow)return shadow;
 shadow=surface(im.naturalWidth,im.naturalHeight);const g=shadow.getContext('2d');
 g.drawImage(im,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#282131';g.fillRect(0,0,shadow.width,shadow.height);
 rockShadowCache.set(im,shadow);return shadow;
}
// Three independent small dust devils stay near the horizon. Their distinct
// periods and start times keep them from appearing or moving in sync.
const DISTANT_DUST_ROUTES=[
 {duration:23,delay:0,left:.18,right:.34,y:.55,baseScale:.30,growth:.10},
 {duration:31,delay:8,left:.43,right:.57,y:.575,baseScale:.30,growth:.10},
 {duration:37,delay:4,left:.63,right:.77,y:.55,baseScale:.23,growth:.08}
];
function distantDustDevilMotion(t,index){
 const cfg=DISTANT_DUST_ROUTES[index],elapsed=t-cfg.delay;if(elapsed<0)return null;
 const cycle=Math.floor(elapsed/cfg.duration),p=(elapsed-cycle*cfg.duration)/cfg.duration;
 const x=cycle%2===0?cfg.left+(cfg.right-cfg.left)*p:cfg.right-(cfg.right-cfg.left)*p;
 const depth=Math.sin(Math.PI*p),reveal=depth*depth,y=cfg.y+.025*depth;
 return {offset:x-.69+.0015*Math.sin(elapsed*1.8+index),y,scale:cfg.baseScale+cfg.growth*depth,opacity:.26+.10*depth,reveal,cycle};
}

let dustRevealCanvas=null,dustRevealSource=null;
function dustDevilMasked(im,reveal,at=0){
 if(!dustRevealCanvas||dustRevealSource!==im){dustRevealCanvas=surface(im.naturalWidth,im.naturalHeight);dustRevealSource=im;}
 const c=dustRevealCanvas,g=c.getContext('2d'),w=c.width,h=c.height;
 g.clearRect(0,0,w,h);g.globalCompositeOperation='source-over';g.drawImage(im,0,0);
 // Soft moving colour bands crossfade between red dust and earthy brown.
 // source-atop retains the painted funnel's texture and exact alpha silhouette.
 const colours=g.createLinearGradient(0,0,w*.45,h);
 for(let i=0;i<=18;i++){
  const red=.5+.22*Math.sin(at*.85-i*1.18),r=Math.round(120+100*red),green=Math.round(66-24*red),blue=Math.round(44-12*red);
  colours.addColorStop(i/18,`rgba(${r},${green},${blue},.48)`);
 }
 g.globalCompositeOperation='source-atop';g.fillStyle=colours;g.fillRect(0,0,w,h);
 if(reveal>=.999){g.globalCompositeOperation='source-over';return c;}
 // White alpha gradually uncovers bottom to top; reversing reveal hides the
 // top first. The feathered transition avoids a visible hard horizontal line.
 const cut=1.12-1.24*reveal,lo=Math.max(0,Math.min(1,cut-.12)),hi=Math.max(0,Math.min(1,cut+.12));
 const grad=g.createLinearGradient(0,0,0,h);
 if(lo>=hi){const v=cut>=1?0:1;grad.addColorStop(0,`rgba(255,255,255,${v})`);grad.addColorStop(1,`rgba(255,255,255,${v})`);}
 else{grad.addColorStop(0,'rgba(255,255,255,0)');grad.addColorStop(lo,'rgba(255,255,255,0)');grad.addColorStop(hi,'rgba(255,255,255,1)');grad.addColorStop(1,'rgba(255,255,255,1)');}
 g.globalCompositeOperation='destination-in';g.fillStyle=grad;g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';return c;
}
// Each world has its own reproducible random sequence, kept separate from the
// game's random number stream. Smoothstep rolls start/stop at zero speed and
// the angle is derived from distance; idle intervals keep both x and angle fixed.
const rollingRockTracks=new Map();
function rollingBackgroundRock(t,width,r,key){
 let track=rollingRockTracks.get(key);
 if(!track){
  let seed=key==='mars'?0x59a23d:key==='moon'?0x7e84c1:2166136261;
  if(key!=='mars'&&key!=='moon')for(const char of key)seed=Math.imul(seed^char.charCodeAt(0),16777619)>>>0;
  track={seed,events:[],x:0,direction:1,time:0};rollingRockTracks.set(key,track);
 }
 const rand=()=>{track.seed=(Math.imul(track.seed,1664525)+1013904223)>>>0;return track.seed/4294967296;};
 while(!track.events.length||track.time<=t){
  if(rand()<.25)track.direction*=-1;
  if(track.x<.001)track.direction=1;else if(track.x>.999)track.direction=-1;
  const from=track.x,to=Math.max(0,Math.min(1,from+track.direction*(.08+rand()*.30)));
  const duration=1.8+Math.abs(to-from)*18+rand()*2.3,pause=.8+rand()*3.5;
  track.events.push({start:track.time,end:track.time+duration,holdEnd:track.time+duration+pause,from,to});
  track.time+=duration+pause;track.x=to;
 }
 let event=track.events[track.events.length-1];
 for(const candidate of track.events){if(t<candidate.holdEnd){event=candidate;break;}}
 const u=Math.max(0,Math.min(1,(t-event.start)/(event.end-event.start))),ease=u*u*(3-2*u);
 const normalized=event.from+(event.to-event.from)*ease,travel=Math.max(0,width-2*r),x=r+travel*normalized;
 return {x,angle:(x-r)/r,moving:u<1};
}
// Cache alpha-silhouette support at multiple rotations, so a rolling rock's
// lowest painted edge stays near its background ground plane as it turns.
const rockRollSupportCache=new WeakMap();
function rockRollBottom(im,angle){
 let data=rockRollSupportCache.get(im);
 if(!data){
  const n=48,steps=128,c=surface(n,n),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,n,n);
  const rgba=g.getImageData(0,0,n,n).data,points=[],aspect=im.naturalHeight/im.naturalWidth;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(rgba[(y*n+x)*4+3]>32)points.push([(x+.5-n/2)*2/n,(y+.5-n/2)*2/n*aspect]);
  const support=new Float32Array(steps);
  for(let i=0;i<steps;i++){let a=i*Math.PI*2/steps,si=Math.sin(a),co=Math.cos(a),bottom=0;for(const [x,y] of points)bottom=Math.max(bottom,x*si+y*co);support[i]=bottom;}
  data={support,steps};rockRollSupportCache.set(im,data);
 }
 const cycle=((angle%(Math.PI*2))+Math.PI*2)%(Math.PI*2),f=cycle/(Math.PI*2)*data.steps,i=Math.floor(f),u=f-i;
 return data.support[i]*(1-u)+data.support[(i+1)%data.steps]*u;
}
// Environmental animation uses full-resolution artwork and vector gradients.
// Motion is scenery only; it does not affect the collision system.
function drawNewWorldLife(t,isMars){
 ctx.save();
 const groundY=H*.79;
 if(isMars){
  // Warm layered red/brown dust puffs fade in and out at loop boundaries.
  for(let i=0;i<10;i++){
   const u=(t/8+i/10)%1, a=Math.sin(Math.PI*u)**2*.30;
   const x=artX(.61+i*.006)+Math.sin(u*Math.PI*2+i)*W*.012;
   const y=groundY-u*H*.13, r=H*(.018+.035*u);
   const g=ctx.createRadialGradient(x-r*.18,y-r*.2,0,x,y,r);
   g.addColorStop(0,`rgba(207,117,87,${a})`);g.addColorStop(.48,`rgba(157,79,62,${a*.72})`);g.addColorStop(1,'rgba(119,64,53,0)');
   ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  // One continuous painted image avoids horizontal seams. It sways gently
  // around its base while remaining on the same distant scenery plane.
  const vortex=document.getElementById('mars-dust-devil-art');
  if(vortex&&vortex.complete&&vortex.naturalWidth){
   // Soft, low-opacity motion echoes give the funnel a little smear without
   // changing its path or revealing it during the hidden route reset.
   function paintDustLayer(at,strength,blur,motion){
    if(!motion||motion.reveal<=0)return;
    const x=artX(.69)+motion.offset*W,base=H*motion.y,h=H*.24*motion.scale,w=h*vortex.naturalWidth/vortex.naturalHeight;
    ctx.save();ctx.globalAlpha=motion.opacity*strength;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.filter=`blur(${blur}px)`;
    ctx.translate(x,base);ctx.transform(1,0,Math.sin(at*.75)*.05+Math.sin(at*8.7)*.012,1,0,0);
    ctx.drawImage(dustDevilMasked(vortex,motion.reveal,at),-w/2,-h,w,h);ctx.restore();
   }
   for(let i=0;i<DISTANT_DUST_ROUTES.length;i++){
    const distant=distantDustDevilMotion(t,i);if(!distant)continue;
    // Retain soft ghosting without carrying a trail across a hidden reset.
    for(const [delay,strength] of [[.55,.07],[.23,.15]]){
     const prior=distantDustDevilMotion(t-delay,i);
     if(prior&&prior.cycle===distant.cycle)paintDustLayer(t-delay,strength,3,prior);
    }
    paintDustLayer(t,1,2,distant);
   }
  }
 }else{
  // Small, visible meteor impacts on the distant lunar plain. Ejecta follow
  // low-gravity arcs and settle; there is no wind-driven smoke or tornado.
  for(let hit=0;hit<2;hit++){
   const u=(t/9+hit*.5)%1, x=artX(hit?.72:.34), y=H*(hit?.69:.72);
   if(u<.10){
    const q=u/.10, alpha=Math.sin(Math.PI*q)*.78;
    ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle='#f4f0db';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(x+35*(1-q),y-55*(1-q));ctx.lineTo(x+35*(1-q)+10,y-55*(1-q)-15);ctx.stroke();ctx.restore();
   }else if(u<.58){
    const q=(u-.10)/.48, fade=Math.sin(Math.PI*q)**1.25;
    for(let i=0;i<10;i++){
     const spread=(i-4.5), px=x+spread*H*.012*q,py=y-H*(.035+.004*(i%3))*4*q*(1-q),r=H*(.008+.015*q);
     const g=ctx.createRadialGradient(px,py,0,px,py,r);
     g.addColorStop(0,`rgba(226,230,237,${.42*fade})`);g.addColorStop(.5,`rgba(168,178,194,${.22*fade})`);g.addColorStop(1,'rgba(150,160,178,0)');
     ctx.fillStyle=g;ctx.fillRect(px-r,py-r,r*2,r*2);
    }
   }
  }
 }
 // Five unique painted silhouettes per world. Large stones barely shift;
 // smaller ones move more. Their positions remain in the background plane.
 const prefix=isMars?'mars':'moon';
 const specs=[
  {x:.21,y:.79,r:.034,move:.004},
  {x:.78,y:.758,r:.030,move:.005},
  {x:.34,y:.735,r:.015,move:.018},
  {x:.57,y:.765,r:.021,move:.010},
  {x:.91,y:.728,r:.012,move:.022}
 ];
 for(let i=0;i<specs.length;i++){
  const spec=specs[i],im=document.getElementById(prefix+'-rock-art'+(i?'-'+(i+1):''));
  if(!im||!im.complete||!im.naturalWidth)continue;
  const r=H*spec.r,span=W*spec.move*2;
  const roll=rollingBackgroundRock(t,span+2*r,r,prefix+'-scenery-'+i);
  const x=artX(spec.x)-span/2+(roll.x-r),y=H*spec.y;
  const h=2*r*im.naturalHeight/im.naturalWidth,shadow=rockShadow(im),support=rockRollBottom(im,roll.angle),center=-r*support;
  // Both the art and its silhouette-derived shadow use the same rotation.
  ctx.save();ctx.translate(x,y);ctx.globalAlpha=.34;ctx.transform(1,0,isMars?.64:-.55,.19,0,0);
  ctx.translate(0,center);ctx.rotate(roll.angle);ctx.drawImage(shadow,-r,-h/2,2*r,h);ctx.restore();
  ctx.save();ctx.translate(x,y+center);ctx.rotate(roll.angle);ctx.globalAlpha=.96;
  ctx.drawImage(im,-r,-h/2,2*r,h);ctx.restore();
 }
 // One additional tiny round rock makes a full left/right trip. This is
 // background scenery only; it never enters the collision system.
 const rolling=document.getElementById(prefix+'-rock-art-3');
 if(rolling&&rolling.complete&&rolling.naturalWidth){
  const r=H*.0116,h=2*r*rolling.naturalHeight/rolling.naturalWidth;
  const travel=rollingBackgroundRock(t,W,r,prefix),floor=H*.79,shadow=rockShadow(rolling);
  ctx.save();ctx.translate(travel.x,floor);ctx.globalAlpha=.28;ctx.transform(1,0,isMars?.64:-.55,.19,0,0);
  ctx.translate(0,-r);ctx.rotate(travel.angle);ctx.drawImage(shadow,-r,-h/2,2*r,h);ctx.restore();
  ctx.save();ctx.translate(travel.x,floor-r);ctx.rotate(travel.angle);ctx.globalAlpha=.96;
  ctx.drawImage(rolling,-r,-h/2,2*r,h);ctx.restore();
 }

 ctx.restore();
}
