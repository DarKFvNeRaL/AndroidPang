// Run with the same CHROME_BIN / CHROME_ARGS as tests/fullhd.mjs.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'[]')});
try{
 const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(resolve(process.argv[2]||'PopAttack.html')).href);
 const playing=key=>p.waitForFunction(k=>trackKey===k&&!music.paused&&!music.error&&music.currentTime>.05,key,{timeout:8000});
 await p.click('#options');await playing('intro');await p.uncheck('#option-sound');assert(await p.evaluate(()=>music.paused));
 await p.check('#option-sound');await playing('intro');await p.uncheck('#fx-enabled');await playing('intro');assert.equal(await p.evaluate(()=>busLevel('fx')),0);
 await p.uncheck('#music-enabled');assert(await p.evaluate(()=>music.paused));await p.check('#music-enabled');await p.check('#fx-enabled');
 await p.locator('#music-level').fill('68');await p.locator('#fx-level').fill('43');await p.reload();await p.click('#options');await playing('intro');assert.equal(await p.inputValue('#music-level'),'68');assert.equal(await p.inputValue('#fx-level'),'43');
 const trim=10**(-4/20);await p.locator('#music-level').fill('100');assert(Math.abs(await p.evaluate(()=>music.volume)-.499)<1e-6);
 await p.locator('#fx-level').fill('100');assert(Math.abs(await p.evaluate(()=>music.volume)-.499*trim)<1e-6);
 await p.click('#options-done');await p.click('#primary');await playing('play');await p.evaluate(()=>advanceWorld(6));
 await p.click('#pause');assert.equal(await p.evaluate(()=>mode),'paused');
 const frozen=await p.evaluate(()=>[countTime,countEnd,time]);await p.evaluate(()=>advanceCountdown(5));assert.deepEqual(await p.evaluate(()=>[countTime,countEnd,time]),frozen);
 assert(Math.abs(await p.evaluate(()=>mixer.gain.gain.value/fxTrim)-.6)<1e-6);assert(Math.abs(await p.evaluate(()=>music.volume)-.529*trim*.6*10**(-2/20))<1e-6);
 await p.click('#primary');assert.equal(await p.evaluate(()=>mode),'countdown');await p.keyboard.press('p');assert.equal(await p.evaluate(()=>mode),'paused');await p.keyboard.press('p');assert.equal(await p.evaluate(()=>mode),'countdown');
 await p.evaluate(()=>advanceCountdown(3));const vol=await p.evaluate(()=>music.volume);assert(Math.abs(vol-.529*trim)<1e-6);await p.click('#pause');await playing('play');assert(Math.abs(await p.evaluate(()=>music.volume)/vol-.6*10**(-2/20))<1e-6);
 await p.click('#primary');await playing('play');assert(Math.abs(await p.evaluate(()=>mixer.gain.gain.value/fxTrim)-1)<1e-6);assert.equal(await p.evaluate(()=>music.volume),vol);await p.evaluate(()=>{step(resumeHold);balls=[];step(.01);if(trackKey!==null||!music.paused)throw Error('music during clear lead-in');togglePause();advanceCheer(2);if(cheerTime||trackKey)throw Error('paused lead-in advanced');resumeGame();advanceCheer(.99);if(trackKey)throw Error('early clear cue');advanceCheer(.01);});await playing('clear');
 await p.click('#pause');assert.equal(await p.evaluate(()=>[mode,pausedFrom,trackKey].join()),'paused,clear,clear');
 const salute=await p.evaluate(()=>cheerTime);await p.evaluate(()=>advanceCheer(0,clearDeadline));assert.equal(await p.evaluate(()=>mode),'clear');assert((await p.evaluate(()=>cheerTime))-salute<.5);await playing('clear');
 await p.evaluate(()=>advanceCheer(5));await p.click('#next-stage');await playing('play');assert.equal(await p.evaluate(()=>stage),1);
 await p.evaluate(()=>advanceCountdown(3));await p.click('#pause');assert.equal(await p.innerText('#main-menu'),'Quit to main menu');
 await p.click('#main-menu');assert(await p.locator('#return-modal').isVisible());await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>mode),'paused');await p.click('#main-menu');await p.click('#cancel-return');assert.equal(await p.evaluate(()=>mode),'paused');await p.click('#main-menu');await p.click('#confirm-return');await playing('intro');await p.click('#quit-game');assert(await p.locator('#quit-modal').isVisible());await p.click('#cancel-quit');assert(!await p.locator('#quit-modal').isVisible());
 await p.evaluate(()=>window.close=()=>{});await p.click('#quit-game');await p.click('#confirm-quit');assert(await p.evaluate(()=>music.paused&&$('cancel-quit').textContent==='Return to menu'));await p.click('#cancel-quit');await playing('intro');await p.evaluate(()=>{knockoutTime=0;setMode('knockout');step(.419);});assert.equal(await p.evaluate(()=>trackKey),null);await p.evaluate(()=>step(.002));await playing('loss');await p.evaluate(()=>finish('Out of lives.'));assert.equal(await p.evaluate(()=>music.loop),false);await p.click('#main-menu');await playing('intro');assert.deepEqual(errors,[]);console.log('Offline soundtrack: menu, mute, start, pause/resume, clear, next stage and main menu passed.');
}finally{await b.close();}
