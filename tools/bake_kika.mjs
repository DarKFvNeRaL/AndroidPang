// Render the no-WebGL / Low atlas from the live skeleton and shader.
import {chromium} from 'playwright-core';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import{writeFileSync}from'node:fs';import{execFileSync}from'node:child_process';
const root=resolve(process.argv[2]||'.'),browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage();await page.goto(pathToFileURL(resolve(root,'web/index.html')).href);const img=await page.evaluate(()=>{
 prepareKika();const lips=[],sheet=surface(16*192,Math.ceil(kikaClips.length*24/16)*168),g=sheet.getContext('2d');g.imageSmoothingQuality='high';
 for(const [row,clip] of kikaClips.entries())for(let f=0;f<24;f++){
 const t=f/23,phase=f/24*2*Math.PI,high=clip==='highCatch'||clip==='shortHop',bite=high||clip==='lowCatch'||clip==='chew';
 const e=clip==='chew'?.46+1.54*t:.46*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 const sit=clip==='wag'?1:clip==='sitDown'?t:0;
 const o={longCatch:clip!=='shortHop',phase,move:+['walk','run'].includes(clip),run:+(clip==='run'),time:phase/(clip==='wag'?10:6),sit,turn:clip==='turn'?t:sit*.32,
 bite:bite?smooth(e/.13)*(1-smooth((e-.42)/1.4)):0,jump:high?smooth(e/.18)*(1-smooth((e-.26)/.20)):0,
 aim:bite?(high?.58:-.84)*smooth(e/.13)*(1-smooth((e-.37)/1.4)):0,gape:bite?(e<.23?smooth(e/.18):e<.36?1-smooth((e-.23)/.13):e<1.32?(e<.84?.60:.35)*Math.sin(Math.PI*(e-.36)/.48)**2:0):clip==='bark'?.4+.4*Math.sin(phase):.05,
 dir:1,light:-.45,sky:[1,.93,.85]};const k=row*24+f;g.drawImage(kikaRenderer(o),0,0,320,280,k%16*192,Math.floor(k/16)*168,192,168);lips.push(...o.lip.map(n=>+n.toFixed(2)));
 }return [sheet.toDataURL().split(',')[1],lips];});writeFileSync(resolve(root,'web/kika-lips.js'),'// Generated with the fallback atlas. Projected jaw-tip attachment points.\nconst kikaLips='+JSON.stringify(img[1])+';\n');execFileSync('python3',['-c',"import io,sys;from PIL import Image;Image.open(io.BytesIO(sys.stdin.buffer.read())).save(sys.argv[1],lossless=True)",resolve(root,'web/assets/kika-motions.webp')],{input:Buffer.from(img[0],'base64')});}finally{await browser.close()}
