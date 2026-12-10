import {chromium,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';

const base=process.env.THOZHA_URL??'http://127.0.0.1:4196';
const dir='artifacts/v4/acceptance';mkdirSync(dir,{recursive:true});
const external=Boolean(process.env.THOZHA_URL);
const server=external?undefined:spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4196','--strictPort','--bypass-lock'],{stdio:'ignore',detached:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const failures=[];const errors=[];
const profile={};
const scene=async(page,i,p=0)=>{
 await page.evaluate(([i,p])=>{const beats=[...document.querySelectorAll('.beat')];let s=beats[i];let span=(beats[i+1]?.offsetTop??s.offsetTop+s.offsetHeight)-s.offsetTop;scrollTo({top:s.offsetTop+Math.round(span*p),behavior:'instant'});},[i,p]);
 await page.waitForFunction(i=>document.documentElement.dataset.shot===String(i),i);
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
};
const settle=(p,ms=800)=>p.waitForTimeout(ms);
function captureErrors(page,label){page.on('pageerror',e=>errors.push(`${label}: ${e.message}`));page.on('console',m=>{if(m.type()==='error')errors.push(`${label}: ${m.text()}`);});page.on('response',r=>{if(r.status()>=400)errors.push(`${label}: ${r.status()} ${r.url()}`);});}
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 const ctx=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
 await ctx.addInitScript(()=>{window.voiceStarts=[];const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(...args){window.voiceStarts.push(this.src);return play.apply(this,args);};});
 const page=await ctx.newPage();captureErrors(page,'desktop');await page.goto(`${base}/?profile`);await page.waitForSelector('html.live');await page.waitForFunction(()=>document.querySelector('canvas').dataset.resonator==='loaded');
 assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false');
 await scene(page,0,.4);await page.locator('#sound').click();await page.waitForFunction(()=>window.voiceStarts.some(x=>x.endsWith('/0-0.mp3')));await page.waitForFunction(()=>[...document.querySelectorAll('.subtitle .wave i')].some(b=>parseFloat(b.style.getPropertyValue('--amp'))>.22));
 await settle(page,1300);await page.locator('#sound').click();
 const phases=[.37,.69,.61,.61,.56,.83,.65,.82,.42,.8,.43,0];
 for(let i=0;i<12;i++){await scene(page,i,phases[i]);await settle(page,980);await page.screenshot({path:`${dir}/shot-${String(i+1).padStart(2,'0')}.png`});const detail=await page.evaluate(()=>{const m=window.thozhaProfile;const a=m.frames.slice(-45).sort((a,b)=>a-b);return {frameMedian:+a[Math.floor(a.length/2)].toFixed(2),p95:+a[Math.floor(a.length*.95)].toFixed(2),fps:+(1000/a[Math.floor(a.length/2)]).toFixed(1),draws:m.draws,particles:m.particles,dpr:m.dpr,triangles:m.triangles,pose:m.pose};});profile[i]=detail;}
 for(let i=11;i>=0;i--)await scene(page,i,0);
 await scene(page,1,.40);await page.waitForFunction(()=>document.querySelector('.subtitle .said').textContent.includes('build me'));await scene(page,1,.71);await page.waitForFunction(()=>document.querySelector('.subtitle .said').textContent.includes('Tell me'));await scene(page,1,.10);await page.waitForFunction(()=>document.querySelector('.subtitle .said').textContent.includes('working on'));
 await scene(page,5,.10);await page.locator('#replay-cursor').click();await page.waitForFunction(()=>document.querySelector('#remote-status').textContent.includes('Draft loaded'));await page.frameLocator('#ghost-frame').getByRole('heading',{name:/Field notes/i}).waitFor();
 await scene(page,6,.1);assert.match(await page.locator('#concurrent-2').textContent(),/Sizing/);await scene(page,6,.66);await page.waitForFunction(()=>document.querySelector('#concurrent-2').textContent.includes('Checking'));
 await scene(page,7,.24);await page.waitForFunction(()=>document.querySelector('#check-before').textContent==='FAIL');assert.equal(await page.locator('#check-after').textContent(),'Queued');await scene(page,7,.82);await page.waitForFunction(()=>document.querySelector('#check-after').textContent==='PASS');
 await scene(page,8,.4);await page.locator('#show-site').click();await page.frameLocator('#artifact-frame').getByRole('heading',{name:/Field notes/i}).waitFor();await page.keyboard.press('Escape');await page.locator('#show-code').click();await page.locator('[data-editor="code"][data-file="menu.js"]').click();await page.waitForFunction(()=>document.querySelector('#code').textContent.includes('menu.addEventListener'));await page.keyboard.press('Escape');
 await page.locator('#show-check').click();assert.match(await page.locator('#verification-report').textContent(),/Draft: FAIL.*Final: PASS/);await page.keyboard.press('Escape');
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Download ZIP'}).first().click()]);assert.equal(download.suggestedFilename(),'field-notes.zip');assert.equal(await download.failure(),null);
 await scene(page,9,.7);for(let k=0;k<5;k++)await page.locator(`[data-step="${k}"]`).click();await page.locator('#approve').click();assert.match(await page.locator('#approval').textContent(),/approved/);await page.locator('#unapprove').click();assert.match(await page.locator('#approval').textContent(),/Review each step/);
 await scene(page,2,.22);await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.shot==='2');await page.setViewportSize({width:1230,height:760});await page.waitForFunction(()=>document.querySelector('canvas').width>1000);
 await scene(page,0,0);await page.locator('#play').click();await settle(page,450);assert(await page.evaluate(()=>scrollY)>10);await page.locator('#play').click();const paused=await page.evaluate(()=>scrollY);await settle(page,130);assert.equal(await page.evaluate(()=>scrollY),paused);
 await scene(page,1,.11);await settle(page,800);await page.mouse.move(855,360);await page.mouse.down();await page.waitForFunction(()=>window.thozhaProfile.hold>.55);await page.mouse.move(930,392,{steps:4});await page.mouse.up();await page.waitForFunction(()=>window.thozhaProfile.hold<.2);
 await page.evaluate(()=>{document.querySelector('canvas').dispatchEvent(new Event('webglcontextlost',{cancelable:true}));});await page.waitForSelector('html.graphics-fallback');
 const mobile=await browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'});const phone=await mobile.newPage();captureErrors(phone,'mobile');await phone.goto(base);await phone.waitForSelector('html.live');await scene(phone,6,.61);await settle(phone,1700);await phone.screenshot({path:`${dir}/mobile-portrait.png`});await scene(phone,8,.3);await settle(phone,800);await phone.screenshot({path:`${dir}/mobile-handoff.png`});await phone.locator('#show-site').tap();await phone.frameLocator('#artifact-frame').getByRole('button',{name:'Menu'}).tap();await phone.frameLocator('#artifact-frame').getByRole('link',{name:'Work'}).tap();assert.equal(await phone.frameLocator('#artifact-frame').getByRole('button',{name:'Menu'}).getAttribute('aria-expanded'),'false');
 const flat=await browser.newPage({reducedMotion:'reduce'});await flat.goto(base);await flat.waitForSelector('html.still');await scene(flat,7,.86);await flat.waitForFunction(()=>document.querySelector('#check-after').textContent==='PASS');await flat.screenshot({path:`${dir}/reduced-motion.png`});
 assert.deepEqual(errors,[]);console.log('V4 passed: 12 forward/reverse beats, waveform, dialogue, concurrent task, ghost desktop, actual fail/fix/retest, download, workflow, touch, resize, reload, playback, pointer, reduced motion, context loss.');
}catch(e){for(const ctx of browser.contexts())for(const p of ctx.pages())console.log(await p.evaluate(()=>({scroll:scrollY,shot:document.documentElement.dataset.shot, checks:['check-before','check-after','check-detail','verification-report'].map(id=>document.getElementById(id)?.textContent), tops:[...document.querySelectorAll('.beat')].map(e=>e.offsetTop)})).catch(()=>null));failures.push(String(e));throw e;}finally{writeFileSync(`${dir}/report.json`,JSON.stringify({browser:browser.version(),base,errors,failures,profile},null,2));await browser.close();if(server?.pid)try{process.kill(-server.pid,'SIGTERM');}catch{}}
