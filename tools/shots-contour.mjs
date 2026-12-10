// Contour acceptance: beat stills, dense transition frame strips, real wheel gestures, spring response, frame timing, mobile.
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'fs';
const URL=process.env.URL||'http://127.0.0.1:4200/contour.html';
const out='docs/evidence/contour';mkdirSync(out+'/frames',{recursive:true});
const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const p=await b.newPage({viewport:{width:1440,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.goto(URL);await p.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:30000});await p.waitForTimeout(2200);
const res={transitions:[]};const idx=()=>p.evaluate(()=>__contour.nav.index);
const swipe=async(dir=1)=>{for(const d of [6,18,38,62,50,34,22,12,7,4,2])await p.mouse.wheel(0,d*dir),await p.waitForTimeout(16);};
await p.screenshot({path:`${out}/beat0.jpg`,quality:90,type:'jpeg'});
for(let k=1;k<=4;k++){
 const t0=Date.now();await swipe(1);
 // dense frames through the transition (~every 200 ms)
 const fr=[];for(let i=0;i<22;i++){await p.screenshot({path:`${out}/frames/t${k}-${String(i).padStart(2,'0')}.jpg`,quality:70,type:'jpeg'});fr.push(await p.evaluate(()=>__contour.pos));await p.waitForTimeout(140);
  if(await p.evaluate(()=>__contour.nav.state!=='transition'))break;}
 await p.waitForTimeout(600);
 res.transitions.push({to:await idx(),ms:Date.now()-t0,positions:fr.map(x=>+x.toFixed(1))});
 await p.screenshot({path:`${out}/beat${k}.jpg`,quality:90,type:'jpeg'});
}
// reverse one swipe mid-flight test: from bloom go back, interrupt with forward
await swipe(-1);await p.waitForTimeout(500);res.reverseMidIndex=await idx();await swipe(1);await p.waitForTimeout(3800);res.afterRetarget=await idx();
// presence beat: press and hold on the sculpture
await p.keyboard.press('Home');await p.waitForTimeout(4500);await p.keyboard.press('ArrowDown');await p.waitForTimeout(3300);await p.keyboard.press('ArrowDown');await p.waitForTimeout(2800);
res.atPresence=await idx();
await p.mouse.move(720,450);for(let i=0;i<12;i++){await p.mouse.move(690+i*6,420+i*4);await p.waitForTimeout(16);}
res.hoverHit=await p.evaluate(()=>__contour.hit);res.hoverOffset=await p.evaluate(()=>__contour.maxOff);
await p.mouse.down();await p.waitForTimeout(450);res.pressOffset=await p.evaluate(()=>__contour.maxOff);
await p.screenshot({path:`${out}/press.jpg`,quality:90,type:'jpeg'});
await p.mouse.up();await p.mouse.move(1430,880);
const rec=[];for(let i=0;i<14;i++){await p.waitForTimeout(100);rec.push(+(await p.evaluate(()=>__contour.maxOff)).toFixed(4));}res.recovery100ms=rec;
// frame timing during pointer sweeps + a transition
const ft=p.evaluate(async()=>{const f=[];let l=performance.now();await new Promise(r=>{const s=l;(function t(n){f.push(n-l);l=n;if(n-s<5000)requestAnimationFrame(t);else r();})(l)});f.shift();f.sort((a,b)=>a-b);
 return {n:f.length,median:+f[f.length>>1].toFixed(2),p95:+f[Math.floor(f.length*.95)].toFixed(2),p99:+f[Math.floor(f.length*.99)].toFixed(2),over33:f.filter(x=>x>33).length};});
for(let i=0;i<120;i++){await p.mouse.move(720+Math.sin(i/6)*220,450+Math.cos(i/5)*200);await p.waitForTimeout(16);}
await p.keyboard.press('ArrowDown');for(let i=0;i<100;i++){await p.mouse.move(720+Math.sin(i/6)*220,450+Math.cos(i/5)*200);await p.waitForTimeout(16);}
res.frames=await ft;
res.render=await p.evaluate(()=>({calls:__contour.renderer.info.render.calls,tris:__contour.renderer.info.render.triangles,heapMB:+(performance.memory?.usedJSHeapSize/1e6).toFixed(1)}));
const mp=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
await mp.goto(URL);await mp.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:30000});await mp.waitForTimeout(2000);
await mp.screenshot({path:`${out}/mobile-0.jpg`,quality:85,type:'jpeg'});
await mp.evaluate(()=>__contour.nav.goto(2));await mp.waitForTimeout(4500);await mp.screenshot({path:`${out}/mobile-2.jpg`,quality:85,type:'jpeg'});
res.errors=errs;writeFileSync(`${out}/acceptance.json`,JSON.stringify(res,null,1));console.log(JSON.stringify(res,null,1));await b.close();
