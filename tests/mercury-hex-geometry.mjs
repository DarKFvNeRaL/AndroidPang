import assert from 'node:assert/strict';
import {hexVertices,hexIntersectsBox,sweepHexBox,rayHexDistance,reflect} from '../design/mercury-hex-geometry.mjs';
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
assert.equal(hexVertices(0,0,10).length,6);
assert(hexIntersectsBox(0,0,10,{left:9,top:-1,right:11,bottom:1}));
assert(!hexIntersectsBox(0,0,10,{left:8,top:7,right:10,bottom:9}));
let hit=sweepHexBox(0,0,10,100,0,{left:50,right:55,top:-20,bottom:20});
close(hit.t,.4);close(hit.nx,-1);close(hit.ny,0);assert.deepEqual(reflect(100,0,hit.nx,hit.ny),[-100,0]);
hit=sweepHexBox(0,0,10,0,100,{left:-30,right:30,top:50,bottom:55});close(hit.t,(50-Math.sqrt(3)*5)/100);close(hit.ny,-1);
assert.equal(sweepHexBox(0,0,10,-10,0,{left:10,right:20,top:-5,bottom:5}),null);
close(rayHexDistance({x:-20,y:0,dx:1,dy:0,length:40},0,0,10),10);
assert.equal(rayHexDistance({x:-20,y:9,dx:1,dy:0,length:40},0,0,10),null);
close(rayHexDistance({x:0,y:0,dx:0,dy:1,length:20},0,0,10),0);
for(const a of [0,.2,.8,1.9]){const v=[Math.cos(a)*123,Math.sin(a)*123];const n=[Math.cos(a+.7),Math.sin(a+.7)];const w=reflect(...v,...n);close(Math.hypot(...v),Math.hypot(...w));}
console.log('PASS: hex outline, swept face impacts, beam ray and speed-preserving reflection');
