import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const MIME={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const browser=await puppeteer.launch({executablePath:'/opt/meta-chromium/chrome',headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox','--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt','--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e']});
const out=[];
for(let stage=1;stage<=7;stage++){
 const page=await browser.newPage(); const errs=[];
 page.on('pageerror',e=>errs.push(String(e).slice(0,300)));
 page.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,300))});
 await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true});
 await page.setRequestInterception(true);
 page.on('request',req=>{const u=new URL(req.url()); if(u.hostname!=='example.com')return req.continue();
  const p=path.join(ROOT,decodeURIComponent(u.pathname));
  if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory())return req.respond({status:404,body:'nf'});
  req.respond({status:200,contentType:MIME[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)});});
 await page.goto(`http://example.com/index.html?shot=boss&stage=${stage}&q=medium&weather=sunny`,{waitUntil:'load',timeout:60000});
 await page.waitForFunction('window.__game&&window.__game.G.state==="fight"&&window.__game.fxDetail&&window.__game.sceneDetail',{timeout:90000}).catch(()=>{});
 await sleep(1800);
 const probe=await page.evaluate(()=>{const g=window.__game,r={state:g.G.state,stage:g.G.stage,bossHp:g.bossState?.hp,bossMax:g.bossState?.max,
   crates:g.stage?.ammoCrates?.length,explosives:g.stage?.explosives?.length,colliders:g.stage?.colliders?.length,
   fx:!!g.fxDetail,detail:g.sceneDetail?.userData?.stats||null,stats:window.__stats||null};
  try{g.G.fireCD=0;g.G.nextShotAt=0;const m0=g.G.mag[g.G.weapon];g.fire();r.fired=m0-g.G.mag[g.G.weapon];}catch(e){r.fireErr=String(e)}
  try{g.summonMinions(1);r.minions=g.minions.length;r.minionHp=g.minions[0]?.hp;}catch(e){r.summonErr=String(e)}
  try{const b=g.stage.explosives.find(x=>!x.userData.dead);if(b)g.explodeBarrel(b);r.exploded=!!b?.userData.dead;}catch(e){r.boomErr=String(e)}
  return r;}).catch(e=>({evalErr:String(e).slice(0,400)}));
 await sleep(700);
 await page.screenshot({path:path.join(ROOT,'shots',`phase3456-stage${stage}.png`)});
 out.push({stage,probe,errs}); console.log(JSON.stringify(out[out.length-1]));
 await page.close();
}
await browser.close();
console.log('ALL',JSON.stringify(out.map(x=>({s:x.stage,state:x.probe.state,hp:x.probe.bossHp,fired:x.probe.fired,minions:x.probe.minions,exploded:x.probe.exploded,errs:x.errs.length}))));
