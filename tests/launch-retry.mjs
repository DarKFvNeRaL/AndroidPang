// The recovery URL is a one-launch override, never a stored settings reset.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const url=pathToFileURL(resolve(process.argv[2]||'Pop-Attack.html')).href;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:JSON.parse(process.env.CHROME_ARGS||'[]')});
try {
 const p=await browser.newPage();
 await p.goto(url); await p.evaluate(()=>localStorage.setItem('pop-panic-low','off'));
 await p.goto(url+'#recovery'); await p.reload();
 assert.equal(await p.evaluate(()=>mode==='ready'&&lowGraphics&&document.documentElement.classList.contains('recovery')),true);
 await p.click('#primary'); await p.waitForFunction(()=>mode==='playing');
 assert.equal(await p.evaluate(()=>localStorage.getItem('pop-panic-low')),'off');
 await p.goto(url); await p.reload();
 assert.equal(await p.evaluate(()=>mode==='ready'&&!lowGraphics&&!document.documentElement.classList.contains('recovery')),true);
 console.log('Recovery title, Stage 1 and subsequent normal launch passed.');
}finally{await browser.close()}
