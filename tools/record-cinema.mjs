import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const url=process.env.URL||'http://127.0.0.1:4200/cinema.html?measure=1';
const dir='artifacts/cinema'; mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const context=await browser.newContext({viewport:{width:1440,height:900},...(process.env.RECORD==='1'?{recordVideo:{dir:`${dir}/record`,size:{width:1440,height:900}}}:{})});
const p=await context.newPage();const errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
const shot=name=>p.screenshot({path:`${dir}/${name}.jpg`,quality:92});
const at=n=>p.waitForFunction(n=>Math.abs(__intelligence.position-n)<.00001,n,{timeout:45000});
const jump=async n=>{await p.locator('#index').click();await p.locator('#chapters button').nth(n).click();await at(n);};
try{
 await p.goto(url);await p.waitForFunction(()=>__intelligence.graphics?.last>0);
 if(process.env.RECORD==='1'){
  await p.locator('#mission-1').click();
  if(process.env.CLIP==='interaction'){
   await jump(4);await p.locator('#agent-1').click();
   const [x,y]=await p.locator('#agent-1').evaluate(el=>[parseFloat(el.style.getPropertyValue('--x'))*innerWidth/100,parseFloat(el.style.getPropertyValue('--y'))*innerHeight/100]);
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+160,y-65,{steps:23});
   await p.waitForFunction(()=>__intelligence.graphics.displacement>.24);await p.mouse.up();
   await p.waitForFunction(()=>__intelligence.graphics.displacement<.18);
   await p.locator('#enter-agent').click();await at(5);await p.waitForTimeout(720);
   await p.mouse.wheel(0,-90);await at(4);
  }else{const start=Date.now();await p.locator('#signature').click();await at(5);await p.waitForFunction(()=>document.querySelector('#play').textContent.includes('Play'));console.log('signature ms',Date.now()-start);}
  const video=p.video();await context.close();await video.saveAs(`${dir}/${process.env.CLIP==='interaction'?'interaction':'signature'}.webm`);
 }else{
  await p.waitForTimeout(650);await shot('presence');await p.locator('#mission-1').click();await jump(4);await p.waitForTimeout(1500);await shot('galaxy');
  await p.locator('#agent-1').click();const b=await p.locator('#agent-1').boundingBox();await p.mouse.move(b.x+b.width*.5,b.y-12);await p.mouse.move(1025,380,{steps:10});assert.ok(await p.evaluate(()=>__intelligence.graphics.flow)>0);
  await p.evaluate(()=>window.__intelligence.frames.length=0);await p.locator('#enter-agent').click();await p.waitForFunction(()=>__intelligence.position>4.62);await shot('warp');await at(5);await p.waitForTimeout(700);await shot('studio');
  const stats=await p.evaluate(()=>{const a=[...__intelligence.frames].slice(1).sort((a,b)=>a-b);return {frames:a.length,medianMs:a[Math.floor(a.length*.5)],p95Ms:a[Math.floor(a.length*.95)],over33:a.filter(x=>x>33.34).length,heapBytes:performance.memory?.usedJSHeapSize};});
  await jump(4);await p.mouse.wheel(0,80);await p.waitForTimeout(450);await p.mouse.wheel(0,-90);await at(4);
  await p.locator('#index').click();await p.locator('#free').click();await p.keyboard.press('Escape');await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight*.28));await p.waitForTimeout(180);await p.locator('#index').click();await p.locator('#free').click();assert.ok(await p.evaluate(()=>__intelligence.target<6));
  const report={chrome:browser.version(),viewport:'1440 × 900',renderer:'ANGLE Metal requested',warpAndHold:stats,errors};assert.deepEqual(errors,[]);writeFileSync(`${dir}/signature-acceptance.json`,JSON.stringify(report,null,2));console.log(report);
 }
}finally{await browser.close();}
