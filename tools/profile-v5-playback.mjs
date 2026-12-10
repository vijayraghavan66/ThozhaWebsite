import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const dir='artifacts/v5/acceptance';
const base=process.env.THOZHA_URL??'http://127.0.0.1:4197';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[]; page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${base}/?profile`);
 await page.waitForSelector('html.live');
 await page.locator('#sound').click();
 assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');
 await page.locator('#play').click();
 const report=await page.evaluate(async()=>{
  const shots={},start=performance.now();
  let lastSample;
  await new Promise((resolve,reject)=>{
   function loop(now){
    const s=document.documentElement.dataset.shot;
    const prof=window.thozhaProfile;
    if(prof?.frames.length&&prof.msSinceWorldCreated!==lastSample){
     const row=shots[s]??={frames:[],cpu:[]};lastSample=prof.msSinceWorldCreated;
     row.frames.push(prof.frames.at(-1));row.cpu.push(prof.submitted.render.at(-1));
    }
    if(s==='11'&&document.querySelector('#play').getAttribute('aria-pressed')==='false')resolve();
    else if(now-start>160000)reject(Error('Playback timeout'));
    else requestAnimationFrame(loop);
   }
   requestAnimationFrame(loop);
  });
  function stats(a){const s=a.sort((x,y)=>x-y);return {n:s.length,p50:s[Math.floor(s.length*.5)],p95:s[Math.floor(s.length*.95)],over33ms:s.filter(x=>x>33.3).length};}
  return {durationMs:performance.now()-start,shots:Object.fromEntries(Object.entries(shots).map(([k,v])=>[k,{frames:stats(v.frames),cpuSubmission:stats(v.cpu)}]))};
 });
 assert.equal(Object.keys(report.shots).length,12);
 assert.deepEqual(errors,[]);
 await writeFile(`${dir}/playback.json`,JSON.stringify({browser:browser.version(),...report,errors},null,2));
 console.log(report);
}finally{await browser.close();}
