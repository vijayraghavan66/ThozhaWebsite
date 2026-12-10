import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const root=process.env.ARTIFACT_DIR||'artifacts/intelligence';mkdirSync(root,{recursive:true});
const url=process.env.URL||'http://127.0.0.1:4200/intelligence.html?measure=1';
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const errors=[];const watch=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(`${m.location().url} ${m.text()}`);});};
const at=(p,n)=>p.waitForFunction(n=>Math.abs(__intelligence.position-n)<.001,n);
const jump=async(p,n)=>{await p.locator('#index').click();await p.locator('#chapters button').nth(n).click();await at(p,n);};
const shot=(p,name)=>p.screenshot({path:`${root}/${name}.jpg`,quality:90});
const p=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});watch(p);
try {
 const start=Date.now();await p.goto(url);await p.waitForFunction(()=>__intelligence.graphics?.last>0);const initialFrameMs=Date.now()-start;await p.waitForTimeout(700);await shot(p,'01-presence');
 await p.locator('#mission-1').click();await p.locator('#send').click();await at(p,1);assert.match(await p.locator('#action').innerText(),/focus timer/i);
 for(const d of [5,9,12,16,39,57,28,16,9,4]){await p.mouse.wheel(0,d);await p.waitForTimeout(12);}
 await at(p,2);assert.equal(await p.evaluate(()=>__intelligence.target),2);
 await p.mouse.wheel(0,95);await p.waitForTimeout(230);await p.mouse.wheel(0,-90);await at(p,2);await shot(p,'03-plan');
 await jump(p,4);await p.waitForTimeout(1800);await shot(p,'05-galaxy');
 await p.locator('#agent-1').click();assert.match(await p.locator('#scene-detail').innerText(),/Builder/);
 const bounds=await p.locator('#agent-1').boundingBox();await p.mouse.move(bounds.x+bounds.width/2,bounds.y-20);await p.mouse.move(970,465,{steps:14});assert.ok(await p.evaluate(()=>__intelligence.graphics.flow)>0);
 await p.evaluate(()=>{__intelligence.frames.length=0;__intelligence.latency.length=0;});await p.locator('#enter-agent').click();await p.waitForTimeout(1820);await shot(p,'06-warp');await at(p,5);await shot(p,'06-agent');
 await p.locator('#open-computer').click();await at(p,6);await p.locator('#open-app').click();await p.locator('#run').click();await at(p,7);await p.locator('#decline').click();assert.match(await p.locator('#scene-detail').innerText(),/no artifact/);await p.locator('#review-approval').click();await p.locator('#approve').click();await shot(p,'08-approval');
 await jump(p,8);await p.locator('#ask').click();assert.match(await p.locator('#action').innerText(),/keep talking/);
 await jump(p,9);await p.locator('#check').click();assert.match(await p.locator('#scene-detail').innerText(),/wrong duration/);await p.locator('#check').click();assert.match(await p.locator('#scene-detail').innerText(),/ready for independent retest/);await p.locator('#check').click();assert.match(await p.locator('#scene-detail').innerText(),/Retest passed/);
 await p.locator('#deliver').click();await at(p,10);await p.locator('#portfolio-check').click();await p.getByText(/Real browser result/).waitFor();
 const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#download').click()]);assert.equal(download.suggestedFilename(),'focus-timer.html');const [out]=await Promise.all([p.waitForEvent('popup'),p.locator('#artifact-open').click()]);await out.locator('#start').click();await out.getByText('00:59',{exact:true}).waitFor();await out.locator('#reset').click();assert.equal(await out.locator('output').textContent(),'01:00');await out.close();await shot(p,'11-delivery');
 await jump(p,11);for(let i=0;i<3;i++)await p.locator('#grow').click();await p.locator('#review').click();assert.match(await p.locator('#scene-detail').innerText(),/NOTHING SAVED/);await jump(p,12);await shot(p,'13-finale');
 const stats=vals=>{const a=[...vals].sort((x,y)=>x-y);return {samples:a.length,median:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],over33:a.filter(n=>n>33.34).length};};
 const m=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});watch(m);await m.goto(url);await m.waitForFunction(()=>__intelligence.graphics?.last>0);await shot(m,'mobile');const cdp=await m.context().newCDPSession(m);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:215,y:355}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:215,y:199}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await at(m,1);await m.evaluate(()=>{document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();});await m.locator('body.still').waitFor();await jump(m,4);await m.locator('#agent-0').click();await m.close();
 const still=await browser.newPage({reducedMotion:'reduce'});await still.goto(`${url}&still`);await still.locator('body.still.free').waitFor();await jump(still,12);await still.close();
 const metrics=await p.evaluate(()=>({frames:[...__intelligence.frames],latency:[...__intelligence.latency],graphics:__intelligence.graphics,heap:performance.memory?.usedJSHeapSize}));const report={chrome:browser.version(),initialFrameMs,desktopMovement:stats(metrics.frames),eventToSubmission:stats(metrics.latency),heapBytes:metrics.heap,render:metrics.graphics,errors};console.log(report);assert.deepEqual(errors,[]);writeFileSync(`${root}/acceptance.json`,JSON.stringify(report,null,2));
 if(process.env.FILM==='1'){await p.close();const c=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:`${root}/record`,size:{width:1440,height:900}}});const f=await c.newPage();await f.goto(url);await f.waitForFunction(()=>__intelligence.graphics?.last>0);await f.locator('#play').click();await f.waitForFunction(()=>__intelligence.position===12 && document.querySelector('#play').textContent.includes('Play'),null,{timeout:115000});await f.waitForTimeout(800);const video=f.video();await c.close();await video.saveAs(`${root}/sequence.webm`);}
}finally{await browser.close();}
