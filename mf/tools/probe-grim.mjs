import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'};
async function serve(page){await page.setRequestInterception(true);page.on('request',req=>{const u=new URL(req.url());
 if(u.hostname!=='example.com')return req.continue();const p=path.join(ROOT,decodeURIComponent(u.pathname));
 if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory())return req.respond({status:404,body:'nf'});
 req.respond({status:200,contentType:MIME[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)});});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const browser=await puppeteer.launch({executablePath:'/opt/meta-chromium/chrome',headless:true,
 args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox',
 '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
 '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e']});
for(const st of (process.argv[2]?process.argv[2].split(",").map(Number):[1,2,3,4,5])){
 const page=await browser.newPage();const errs=[];
 page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
 await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true});
 await serve(page);
 await page.goto(`http://example.com/index.html?shot=boss&stage=${st}&q=high&weather=overcast`,{waitUntil:'load',timeout:60000});
 await page.waitForFunction('window.__ready===true',{timeout:120000}).catch(()=>{});
 await page.evaluate(()=>{const g=window.__game;g.G.pos.set(5,1.5,-20);g.G.yaw=0.24;g.G.pitch=0.14;
   g.bossState.entranceT=0;g.bossState.pos.set(0,0,-38);g.bossState.weakT=3.5;});
 await sleep(1300);
 console.log('stage',st,'errs',JSON.stringify(errs),await page.evaluate(()=>JSON.stringify(window.__stats||null)));
 await page.screenshot({path:path.join(ROOT,'shots',`grim-stage${st}.png`)});
 await page.close();
}
await browser.close();
