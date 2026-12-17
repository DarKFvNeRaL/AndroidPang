// Static duplicate audit of current layouts and unconnected Mars/Moon drafts.
// This is not a reachability, gameplay or difficulty proof.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const bricks=fs.readFileSync('web/bricks.js','utf8');
const worlds=fs.readFileSync('web/worlds.js','utf8');
const earthDecl=bricks.slice(bricks.indexOf('const earthStageMaps='),bricks.indexOf('// V6-tweak1: the current world'));
const worldDecl=worlds.slice(worlds.indexOf('const worldMaps='),worlds.indexOf('// New layouts are kept'));
const {earth,world}=vm.runInNewContext(`${earthDecl}\n${worldDecl}\n({earth:earthStageMaps,world:worldMaps})`);
const drafts=JSON.parse(fs.readFileSync('design/mars-moon-stages.json','utf8'));
const groups={mercury:world.mercury,venus:world.venus,earth,mars:drafts.mars,moon:drafts.moon};
// Compare geometry and ladder placement, ignoring names, gold flags and order.
const p=a=>a?`${a[0]},${a[1]}`:'';
const signature=m=>JSON.stringify({
 decks:m.decks.map(d=>[p(d.l),p(d.r),d.y,d.ladder||'',!!d.split].join(':')).sort(),
 glass:m.glass.map(g=>[p(g.l),p(g.r),p(g.c),g.n,g.y].join(':')).sort()
});
const seen=new Map();let total=0, priorPace=0;
for(const [name,stages] of Object.entries(groups)){
 assert.equal(stages.length,10,`${name} should have 10 stages`);
 for(const [i,s] of stages.entries()){
  const sig=signature(s), id=`${name} ${i+1}`;
  assert(!seen.has(sig),`${id} duplicates ${seen.get(sig)}`);seen.set(sig,id);total++;
  if(name==='mars'||name==='moon'){
   assert.equal(s.difficulty_rank,i+1);
   assert(s.proposed_ball_pace>priorPace, 'proposed pace must increase across Mars and Moon');
   priorPace=s.proposed_ball_pace;
   assert(s.decks.length&&s.glass.length);
   for(const d of s.decks){assert(!d.ladder||d.ladder==='L'||d.ladder==='R'||d.ladder==='LR');assert(d.l[1]<d.r[1]);assert(d.y>=110&&d.y<=300);assert(d.l[1]>=-260&&d.r[1]<=260);}
   for(const g of s.glass){assert(g.n>0&&g.n<=10);assert(g.y>=90&&g.y<=350);assert(g.c && g.c[0]>=0 && g.c[0]<=1);if(g.c[0]===.5)assert(Math.abs(g.c[1])+g.n*21.25/2<=260);}
  }
 }
}
console.log(`${total} stage layouts: no exact geometry-and-ladder duplicates. Mars/Moon: basic draft bounds and difficulty ranks pass.`);
