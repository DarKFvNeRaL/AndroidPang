// Facts-only inventory. Counts cannot establish puzzle quality or reachability.
// Run against a locally running preview: node tools/audit_campaign_puzzles.mjs
import {chromium} from 'playwright-core';import fs from 'node:fs';
const url=process.env.GAME_URL||'http://127.0.0.1:3005/?map';
const chrome=process.env.CHROME_BIN||'/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome';
const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const p=await browser.newPage();await p.goto(url,{waitUntil:'load'});
 const worlds=await p.evaluate(()=>{
  let out=[];for(let w=0;w<5;w++){setWorld(w);for(let i=0;i<10;i++){
   stage=i;loadStage();const m=stageMaps[i],cfg=stages[i];out.push({world:worldKey(),stage:i+1,name:cfg.name,
   pace:cfg.pace,starters:cfg.balls.map(b=>({x:b[0],y:b[1],tier:b[2],dir:b[3]})),
   decks:m.decks.map(d=>({l:d.l,r:d.r,y:d.y,ladder:d.ladder||null,split:!!d.split})),
   glass:m.glass.map(g=>({l:g.l||null,r:g.r||null,c:g.c||null,n:g.n,y:g.y,spot:!!g.spot,gold:!!g.gold})),
   actualGoldCandidates:m.glass.filter(g=>g.gold||(w<2&&g.spot)).length,
   notes:[],verdict:'unreviewed',rationale:'Requires human gameplay and route testing; counts alone do not rate quality.'});
  }}return out;
 });
 fs.mkdirSync('design/campaign-puzzle-audit',{recursive:true});
 fs.writeFileSync('design/campaign-puzzle-audit/inventory.json',JSON.stringify(worlds,null,2)+'\n');
 let md='# 50-stage puzzle audit — factual baseline\n\nThis is an inventory, not a completed playability or quality assessment. Layout counts alone do not show whether geometry is reachable or useful. Pace is a simulation multiplier, not a proven difficulty rating. User identified Moon 2 as lacking logic.\n\n';
 md+='| World | Stage | Name | Starters | Decks (laddered / ladderless) | Glass groups / tiles | Gold candidates | Status |\n|---|---:|---|---:|---:|---:|---:|---|\n';
 for(const r of worlds){const ladder=r.decks.filter(d=>d.ladder).length;md+=`| ${r.world} | ${r.stage} | ${r.name} | ${r.starters.length} | ${r.decks.length} (${ladder} / ${r.decks.length-ladder}) | ${r.glass.length} / ${r.glass.reduce((s,g)=>s+g.n,0)} | ${r.actualGoldCandidates} | ${r.world==='moon'&&r.stage===2?'User flagged for redesign':'Unreviewed'} |\n`;}
 md+='\nGold candidates follow current `buildBricks` rules: explicit gold for any world, random per-world spot only for Mercury and Venus. Count is not a reachability check. Gold placement and reward pickup require direct shot and playthrough testing. See inventory.json for all authored coordinates and starting tiers.\n';
 fs.writeFileSync('design/campaign-puzzle-audit/README.md',md);
 console.log(`Inventoried ${worlds.length} stages; marked Moon 2 user-flagged; no untested stage labeled good.`);
}finally{await browser.close();}
