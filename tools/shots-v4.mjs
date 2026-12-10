// Captures one still per scene (and optional mobile set) from the running build in hardware Chrome.
// Usage: node tools/shots-v4.mjs <url> <outdir> [mobile]
import {chromium,devices} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const [base='http://127.0.0.1:4195',dir='artifacts/v4/study',mode]=process.argv.slice(2);mkdirSync(dir,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
const ctx=mode==='mobile'?await b.newContext({...devices['iPhone 13']}):await b.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1.5});
const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.goto(`${base}/?profile`);await page.waitForSelector('html.live',{timeout:20000});await page.waitForTimeout(1200);
const phases=(process.env.PHASES??'.55,.45,.5,.45,.5,.6,.5,.85,.6,.7,.5,.7').split(',').map(Number);const report=[];
for(let i=0;i<phases.length;i++){
 await page.evaluate(([i,p])=>{const bs=[...document.querySelectorAll('.beat')];const s=bs[i];const span=(bs[i+1]?.offsetTop??s.offsetTop+s.offsetHeight-innerHeight)-s.offsetTop;scrollTo({top:s.offsetTop+span*p,behavior:'instant'});},[i,phases[i]]);
 await page.waitForTimeout(i===7?2600:1500);await page.screenshot({path:`${dir}/${String(i).padStart(2,'0')}.png`});
 report.push(await page.evaluate(()=>{const m=window.thozhaProfile;const f=m.frames.slice(-40).sort((a,b)=>a-b);return {pose:+m.pose.toFixed(2),median:+f[20].toFixed(1),draws:m.draws};}));
}
writeFileSync(`${dir}/report.json`,JSON.stringify({report,errors},null,1));console.log(JSON.stringify(report),errors);await b.close();
