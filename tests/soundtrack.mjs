// Run with the same CHROME_BIN / CHROME_ARGS as tests/fullhd.mjs.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'[]')});
try{
 const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(resolve(process.argv[2]||'Pop-Panic.html')).href);
 const playing=key=>p.waitForFunction(k=>trackKey===k&&!music.paused&&!music.error&&music.currentTime>.05,key,{timeout:8000});
 await p.click('#options');await playing('intro');await p.uncheck('#option-sound');assert(await p.evaluate(()=>music.paused));
 await p.check('#option-sound');await playing('intro');await p.click('#options-done');await p.click('#primary');await playing('play');
 await p.evaluate(()=>advanceCountdown(3));await p.click('#pause');assert(await p.evaluate(()=>trackKey==='play'&&music.paused));
 await p.click('#primary');await playing('play');await p.evaluate(()=>{step(resumeHold);balls=[];step(.01);});await playing('clear');
 await p.evaluate(()=>advanceCheer(3));await playing('play');assert.equal(await p.evaluate(()=>stage),1);
 await p.evaluate(()=>finish('Out of lives.'));assert(await p.evaluate(()=>trackKey===null&&music.paused));
 await p.click('#main-menu');await playing('intro');assert.deepEqual(errors,[]);console.log('Offline soundtrack: menu, mute, start, pause/resume, clear, next stage and main menu passed.');
}finally{await b.close();}
