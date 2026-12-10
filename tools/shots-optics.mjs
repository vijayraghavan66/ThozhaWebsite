import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root='artifacts/optics',base=process.env.URL||'http://127.0.0.1:4200/optics.html';
mkdirSync(`${root}/record`,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const errors=[];
const watch=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});};
const url=new URL(base);url.searchParams.set('measure','1');
const ready=p=>p.waitForFunction(()=>window.__optics?.firstFrame);
const at=(p,i,timeout=8000)=>p.waitForFunction(i=>+document.body.dataset.beat===i,i,{timeout});
const end=(p)=>p.waitForFunction(()=>window.__optics?.position===372 && document.querySelector('#play')?.textContent==='Play sequence',null,{timeout:26000});
const target=(p,i)=>p.waitForFunction(i=>window.__optics.target===i,i);
const swipe=async(p,dir)=>{for(const n of [8,13,22,54,43,31,18,7,4,2]) {await p.mouse.wheel(0,n*dir);await p.waitForTimeout(16);}};
const stats=a=>{const s=[...a].sort((a,b)=>a-b),q=x=>s[Math.floor((s.length-1)*x)];return {samples:s.length,median:q(.50),p95:q(.95),p99:q(.99),over33:s.filter(x=>x>33.34).length};};
try{
const p=await browser.newPage({viewport:{width:1440,height:900}});watch(p);
const started=Date.now();await p.goto(url.href);await ready(p);const loadMs=Date.now()-started;
await p.waitForTimeout(500);await p.screenshot({path:`${root}/beat-0.jpg`});
await swipe(p,1);await target(p,1);await at(p,1);await p.screenshot({path:`${root}/beat-1.jpg`});
await p.mouse.move(960,430);await p.mouse.down();await p.waitForTimeout(300);let strongest=0;
for(let x=930;x>690;x-=15){await p.mouse.move(x,440);await p.waitForTimeout(20);strongest=Math.max(strongest,await p.evaluate(()=>__optics.press));}
assert.ok(strongest>.4,`No press response: ${strongest}`);await p.screenshot({path:`${root}/press.jpg`});await p.mouse.up();await p.mouse.move(1410,35);await p.waitForTimeout(600);assert.ok(await p.evaluate(()=>__optics.press)<.05);
await swipe(p,1);await target(p,2);await p.waitForTimeout(1250);await p.screenshot({path:`${root}/warp.jpg`});await swipe(p,-1);await target(p,1);await p.waitForTimeout(1700);assert.ok(Math.abs(await p.evaluate(()=>__optics.position)-96)<1);
await p.locator('[data-beat="0"]').click();await at(p,0);await p.waitForTimeout(500);
await p.locator('#sound').click();assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true');await p.locator('#sound').click();
await p.evaluate(()=>__optics.timing.length=0);await p.locator('#play').click();await end(p);
const metrics=await p.evaluate(()=>({frames:[...__optics.timing],latency:[...__optics.latency],heap:performance.memory?.usedJSHeapSize,render:{...__optics.info.render}}));
await p.screenshot({path:`${root}/beat-3.jpg`});
const m=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,reducedMotion:'reduce'});watch(m);await m.goto(url.href);await ready(m);await m.screenshot({path:`${root}/mobile.jpg`});
const cdp=await m.context().newCDPSession(m);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:220,y:630}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:220,y:420}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await at(m,1);
const f=await browser.newPage({viewport:{width:800,height:500}});await f.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return k.startsWith('webgl')?null:orig.call(this,k,...a);}});await f.goto(url.href);await f.locator('body.failed').waitFor();await f.locator('[data-beat="2"]').click();await at(f,2);await f.locator('#next').click();await at(f,3);await f.locator('#next').click();await at(f,0);
const lost=await m.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');const ext=gl?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true;});
assert.ok(lost,'Context loss extension unavailable');await m.locator('body.failed').waitFor();await m.locator('[data-beat="2"]').click();await at(m,2);await m.locator('#next').click();await at(m,3);
const version=browser.version();const report={chrome:version,loadMs,autoplay:stats(metrics.frames),gestureSubmission:stats(metrics.latency),press:strongest,heapBytes:metrics.heap,mainPass:metrics.render,errors};writeFileSync(`${root}/acceptance.json`,JSON.stringify(report,null,2)+'\n');console.log(report);assert.deepEqual(errors,[]);
await p.close();await m.close();await f.close();
if(process.env.FILM==='1'){
 const context=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:`${root}/record`,size:{width:1440,height:900}}});const page=await context.newPage();await page.goto(url.href);await ready(page);await page.waitForTimeout(700);await page.locator('#play').click();await end(page);await page.waitForTimeout(650);const video=page.video();await context.close();await video.saveAs(`${root}/sequence.webm`);
}
}finally{await browser.close();}
