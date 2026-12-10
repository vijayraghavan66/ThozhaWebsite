import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const base=process.env.BASE_URL??'http://127.0.0.1:4173';
const dir='artifacts/acceptance';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL??'chrome',headless:!process.env.HEADED});
const errors=[];const stages=[];const stage=(name)=>{stages.push(name);console.log('PASS',name);};
const wire=(p)=>{p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});};
const sec=i=>`#chapter-${String(i).padStart(2,'0')}`;
const shot=async(p,n)=>{await p.screenshot({path:`${dir}/${n}.png`,timeout:15000});};
const go=async(p,i,wait=850)=>{const s=sec(i);await p.evaluate(s=>{window.scrollTo({top:document.querySelector(s).offsetTop,behavior:'instant'});},s);await p.waitForFunction(s=>document.documentElement.dataset.chapter===s.slice(-2),s);await p.waitForTimeout(wait);};
try{
 const desktop=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2});wire(desktop);
 const cdp=await desktop.context().newCDPSession(desktop);await cdp.send('Performance.enable');
 await desktop.goto(`${base}/?profile`);
 await desktop.waitForFunction(()=>document.querySelector('#world')?.dataset.resonator==='loaded'&&document.documentElement.classList.contains('live'));
 await desktop.waitForTimeout(1350);await shot(desktop,'00-before');
 const gpu=await desktop.evaluate(()=>{const gl=document.querySelector('#world').getContext('webgl2');const ext=gl?.getExtension('WEBGL_debug_renderer_info');return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER),dpr:devicePixelRatio,userAgent:navigator.userAgent};});
 stage('WebGL2, portrait and Sculta GLB');
 await desktop.getByRole('link',{name:'Begin the experience'}).click();await desktop.waitForURL(/#chapter-01$/);await desktop.waitForTimeout(850);assert.equal(await desktop.locator('html').getAttribute('data-chapter'),'01');
 for(let i=1;i<9;i++){await go(desktop,i);await shot(desktop,`${String(i).padStart(2,'0')}-chapter`);}
 assert.equal(await desktop.locator('#chapter-08 .links a').count(),3);
 for(const link of await desktop.locator('#chapter-08 .links a').all())assert.match(await link.getAttribute('href'),/^https:\/\/github\.com\/vijayraghavan66\/markthozha/);
 await go(desktop,2,350);await go(desktop,8,50);await go(desktop,1,700);stage('All chapters, forward/reverse, rapid seek, closing links');
 const fingerprint=async()=>createHash('sha256').update(await desktop.screenshot({clip:{x:759,y:194,width:455,height:365}})).digest('hex');
 const idle=await fingerprint();await desktop.mouse.move(1000,335,{steps:8});await desktop.mouse.down();await desktop.mouse.move(1055,410,{steps:7});await desktop.waitForTimeout(165);const held=await fingerprint();assert.notEqual(idle,held);await desktop.mouse.up();await desktop.waitForTimeout(500);assert.notEqual(held,await fingerprint());stage('Pointer movement, hold, drag and release change rendered frames');
 await go(desktop,4);await desktop.locator('[data-agent="2"]').click();assert.match(await desktop.locator('#agent-description').innerText(),/separately/);
 await go(desktop,5);await desktop.locator('#simulate').click();await desktop.waitForFunction(()=>document.querySelector('#result').textContent.includes('open'));assert.equal(await desktop.locator('.aperture').getAttribute('aria-pressed'),'true');
 await go(desktop,6);await desktop.locator('[data-node="0"]').click();await desktop.locator('[data-node="2"]').click();await desktop.locator('[data-node="3"]').click();await desktop.waitForTimeout(760);await shot(desktop,'06-grown');assert.match(await desktop.locator('#path-result').innerText(),/2 connections/);await desktop.locator('#reset-path').click();assert.match(await desktop.locator('#path-result').innerText(),/Connect any/);stage('Agent selection, Action simulation, Teaching connections and reset');
 await desktop.locator('#index-toggle').click();await desktop.screenshot({path:`${dir}/index.png`});await desktop.locator('#index a').nth(0).click();await desktop.waitForTimeout(800);assert.equal(await desktop.locator('#index-toggle').getAttribute('aria-expanded'),'false');
 await desktop.locator('#sound').click();await desktop.waitForFunction(()=>document.querySelector('#sound').getAttribute('aria-pressed')==='true');await desktop.locator('#sound').click();assert.equal(await desktop.locator('#sound').getAttribute('aria-pressed'),'false');stage('Chapter index and audio opt-in/mute');
 await desktop.setViewportSize({width:1100,height:720});await desktop.waitForFunction(()=>document.querySelector('#world').clientWidth===1100);await desktop.setViewportSize({width:1440,height:900});
 await desktop.goto(`${base}/?profile#chapter-03`);await desktop.waitForFunction(()=>document.documentElement.classList.contains('live'));await desktop.waitForFunction(()=>document.documentElement.dataset.chapter==='03');
 await desktop.reload();await desktop.waitForFunction(()=>document.documentElement.classList.contains('live')&&document.documentElement.dataset.chapter==='03');stage('Resize and reload at a chapter');
 await go(desktop,1);await desktop.waitForTimeout(700);await desktop.evaluate(()=>window.thozhaProfile.frames.length=0);await desktop.waitForTimeout(5500);
 const metrics=await desktop.evaluate(()=>({profile:window.thozhaProfile,navigation:performance.getEntriesByType('navigation')[0]?.toJSON(),resources:performance.getEntriesByType('resource').filter(e=>e.name.includes('/models/')).map(e=>({name:new URL(e.name).pathname,ms:+e.duration.toFixed(2),transfer:e.transferSize,decoded:e.decodedBodySize})),heap:performance.memory?.usedJSHeapSize}));
 const perf=(await cdp.send('Performance.getMetrics')).metrics.filter(k=>['JSHeapUsedSize','TaskDuration','ScriptDuration','JSHeapTotalSize'].includes(k.name));
 const context=await desktop.evaluate(()=>{const gl=document.querySelector('#world').getContext('webgl2');const e=gl.getExtension('WEBGL_lose_context');e?.loseContext();return !!e;});
 if(context)await desktop.waitForFunction(()=>!document.documentElement.classList.contains('live')&&document.querySelector('#status').textContent==='STILL MODE');
 stage('WebGL loss falls back to the portrait');await desktop.close();
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});wire(mobile);await mobile.goto(base);await mobile.waitForFunction(()=>document.documentElement.classList.contains('live'));await mobile.waitForTimeout(1200);await shot(mobile,'mobile-hero');await go(mobile,6);await mobile.locator('[data-node="0"]').tap();await mobile.locator('[data-node="1"]').tap();assert.match(await mobile.locator('#path-result').innerText(),/1 connection/);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth),390);await mobile.close();stage('Mobile layout and touch controls');
 for(const [name,url,options] of [['reduced',base,{reducedMotion:'reduce'}],['graphics-off',`${base}/?graphics=off`,{}]]){
  const page=await browser.newPage({viewport:{width:1440,height:900},...options});wire(page);await page.goto(url);await page.waitForFunction(()=>document.querySelector('#status').textContent==='STILL MODE');await page.keyboard.press('Tab');assert.match(await page.locator(':focus').innerText(),/Skip prologue/);await page.keyboard.press('Enter');await page.waitForURL(/#chapter-01$/);await shot(page,name);await page.close();
 }
 stage('Reduced motion, explicit fallback and keyboard skip');
 assert.deepEqual(errors,[]);
 const frames=metrics.profile.frames.sort((a,b)=>a-b);const pct=p=>frames[Math.min(frames.length-1,Math.round((frames.length-1)*p))];
 await writeFile(`${dir}/report.json`,JSON.stringify({browser:browser.version(),gpu,viewport:{width:1440,height:900},stages,frameTimes:{samples:frames.length,p50:pct(.5),p95:pct(.95),p99:pct(.99),medianFps:1000/pct(.5),p1Fps:1000/pct(.99)},...metrics,cdp:perf},null,2));
}catch(e){console.error(errors);throw e;}finally{await browser.close();}
