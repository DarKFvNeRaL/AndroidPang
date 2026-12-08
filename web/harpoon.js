'use strict';
const reelTime=.14;
// The rope/arrow renderer was retired when the energy beam replaced it
// (energy-effects.js draws shots, reels and impacts); only shared timing
// and the reinforced-deck impact state remain here. The intact tether still
// uses its normal reel.
const arrowBreaks=[],breakSpan=.48;
function breakArrow(s,stop,stopX=s.x){
 if(arrowBreaks.length>=4)arrowBreaks.shift();
 arrowBreaks.push({x:stopX,y:stop,t:0,twist:Math.random()*.8+.6,gold:s.gold});sfx('metal');
}
function advanceArrowBreaks(dt){for(const f of arrowBreaks)f.t+=dt;if(arrowBreaks.length)retain(arrowBreaks,f=>f.t<breakSpan);}
