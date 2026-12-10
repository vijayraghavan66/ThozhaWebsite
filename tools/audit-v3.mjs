// Reproduces V3 defects in real Chrome before the V4 rebuild. Usage: node tools/audit-v3.mjs <url>
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const base=process.argv[2]??'http://127.0.0.1:4195',dir='artifacts/v4/audit-v3';mkdirSync(dir,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu']});
const page=await b.newPage({viewport:{width:1440,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(`${base}/?profile`);await page.waitForSelector('html.live');await page.waitForTimeout(1500);
const findings=[];
for(let i=0;i<12;i++){
 await page.evaluate(i=>{const s=document.querySelectorAll('.beat')[i];scrollTo({top:s.offsetTop+s.offsetHeight*.6,behavior:'instant'});},i);await page.waitForTimeout(900);
 await page.screenshot({path:`${dir}/s${i}.png`});
 const r=await page.evaluate(i=>{const s=document.querySelector(`.shot-ui[data-shot="${i}"]`);const h=s.querySelector('h1,h2')?.getBoundingClientRect();const w=s.querySelector('.workstation,.plan')?.getBoundingClientRect();return {headingLeft:h?.left,headingRight:h?.right,panel:w?{l:w.left,r:w.right,t:w.top,b:w.bottom}:null,cam:window.thozhaProfile?.camera};},i);
 if(r.headingLeft!==undefined&&r.headingLeft<0)findings.push(`scene ${i}: headline clipped at left (${r.headingLeft.toFixed(0)}px)`);
 if(r.panel&&r.panel.l<900&&r.panel.r>700)findings.push(`scene ${i}: panel covers centre of frame where character stands`);
 findings.push(`scene ${i}: camera ${r.cam?.map(n=>n.toFixed(2)).join(',')}`);
}
// rapid reverse: jump 11 -> 0 and measure camera travel on next frame
await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.waitForTimeout(60);
const cam=await page.evaluate(()=>window.thozhaProfile.camera);findings.push(`rapid reverse first frame camera ${cam.map(n=>n.toFixed(2))}`);
writeFileSync(`${dir}/findings.json`,JSON.stringify({findings,errors},null,1));console.log(findings.join('\n'),errors);await b.close();
