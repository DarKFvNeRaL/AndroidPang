// CHROME_BIN=/path/to/chromium node tools/bake_sculpt_poses.mjs (playwright-core)
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root=fileURLToPath(new URL('../variants/sculpt/',import.meta.url));
const dir=mkdtempSync(join(tmpdir(),'sculpt-bake-'));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 let html='<!doctype html><body>';
 for(const actor of ['hero','kika'])for(const layer of ['rough','color']){
  const id=`${actor}-${layer}`,image=readFileSync(join(root,`assets/${id}.webp`));
  html+=`<img hidden id="${id}" src="data:image/webp;base64,${image.toString('base64')}">`;
 }
 for(const file of ['renderer','assets/hero-lod','assets/kika-lod','poses'])html+=`<script>${readFileSync(join(root,file+'.js'))}</script>`;
 const index=join(dir,'index.html');writeFileSync(index,html);const page=await browser.newPage();await page.goto(pathToFileURL(index).href);
 for(const actor of ['hero','kika']){
  const image=await page.evaluate(k=>{
   const tile=k==='hero'?176:144,c=document.createElement('canvas');c.width=12*tile;c.height=tile*Math.ceil(sculptFrames[k]/12);
   const g=c.getContext('2d');for(let i=0;i<sculptFrames[k];i++){
    const src=Sculpt.render(k,bakedSculptPose(k,i));if(!src)throw Error('Cannot render '+k);
    g.drawImage(src,(i%12)*tile,Math.floor(i/12)*tile,tile,tile);
   }return c.toDataURL('image/webp',.91);
  },actor);
  writeFileSync(join(root,`assets/${actor}-poses.webp`),Buffer.from(image.split(',')[1],'base64'));
 }
}finally{await browser.close();rmSync(dir,{recursive:true,force:true});}
