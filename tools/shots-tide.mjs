import {chromium} from 'playwright';
const out='docs/evidence/tide';
const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const p=await b.newPage({viewport:{width:1440,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.goto('http://127.0.0.1:4200/hero.html');await p.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:30000});await p.waitForTimeout(1500);
const res={};
await p.screenshot({path:out+'/beat0.jpg',quality:88,type:'jpeg'});
// one wheel gesture with momentum tail
for(const d of [8,20,40,60,45,30,18,10,6,3])  {await p.mouse.wheel(0,d);await p.waitForTimeout(16);}
await p.waitForTimeout(500);await p.screenshot({path:out+'/mid-transition.jpg',quality:88,type:'jpeg'});
await p.waitForTimeout(1600);res.afterOneSwipe=await p.evaluate(()=>__tide.nav.index);
await p.screenshot({path:out+'/beat1.jpg',quality:88,type:'jpeg'});
// press on the face and drag
await p.mouse.move(700,330);for(let i=0;i<20;i++){await p.mouse.move(700+i*4,330+i*2);await p.waitForTimeout(16);}
await p.mouse.down();await p.waitForTimeout(300);res.hitFace=await p.evaluate(()=>__tide.nav.index);res.forcePressed=await p.evaluate(()=>__tide.force);
await p.screenshot({path:out+'/press.jpg',quality:88,type:'jpeg'});await p.mouse.up();
await p.mouse.move(1430,890);await p.waitForTimeout(1800);res.forceRecovered=await p.evaluate(()=>__tide.force);
await p.keyboard.press('ArrowDown');await p.waitForTimeout(1800);res.afterKey=await p.evaluate(()=>__tide.nav.index);
await p.screenshot({path:out+'/beat2.jpg',quality:88,type:'jpeg'});
// reverse
await p.mouse.wheel(0,-80);await p.waitForTimeout(1800);res.afterReverse=await p.evaluate(()=>__tide.nav.index);
// frame timing during continuous pointer motion
const ft=await p.evaluate(async()=>{const f=[];let l=performance.now();await new Promise(r=>{const s=performance.now();(function t(n){f.push(n-l);l=n;if(n-s<4000)requestAnimationFrame(t);else r();})(l)});f.sort((a,b)=>a-b);return {n:f.length,med:f[f.length>>1],p95:f[Math.floor(f.length*.95)],over33:f.filter(x=>x>33).length};});
const mover=(async()=>{for(let i=0;i<220;i++){await p.mouse.move(500+Math.sin(i/9)*300,420+Math.cos(i/7)*160);await p.waitForTimeout(16);}})();
await mover;res.frames=ft;
const m=await p.evaluate(()=>({mem:performance.memory?.usedJSHeapSize/1e6,calls:__tide.renderer.info.render.calls,tris:__tide.renderer.info.render.triangles}));res.render=m;
// mobile
const mp=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
await mp.goto('http://127.0.0.1:4200/hero.html');await mp.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:30000});await mp.waitForTimeout(1500);
await mp.screenshot({path:out+'/mobile.jpg',quality:85,type:'jpeg'});
res.errors=errs;console.log(JSON.stringify(res,null,1));await b.close();
