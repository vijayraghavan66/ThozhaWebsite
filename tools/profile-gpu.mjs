import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const base=process.env.BASE_URL??'http://127.0.0.1:4174';
const out='artifacts/profile';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL??'chrome',headless:!process.env.HEADED});
const hardware=process.platform==='darwin'?execFileSync('sysctl',['-n','machdep.cpu.brand_string','hw.memsize'],{encoding:'utf8'}).trim().split('\n'):[];
const results=[];
try{
for(const [preset,viewport,scale] of [['desktop',{width:1440,height:900},2],['mobile-emulated',{width:390,height:844},3]]){
 const page=await browser.newPage({viewport,deviceScaleFactor:scale,isMobile:preset!=='desktop',hasTouch:preset!=='desktop'});
 const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
 await page.addInitScript(()=>{window.qa={long:[],ready:0};new MutationObserver(()=>{if(!window.qa.ready&&document.documentElement.classList.contains('live'))window.qa.ready=performance.now();}).observe(document,{attributes:true,subtree:true,attributeFilter:['class']});try{new PerformanceObserver(list=>window.qa.long.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});}catch{}});
 await page.goto(`${base}/?profile#chapter-01`);await page.waitForFunction(()=>window.thozhaProfile?.frames.length>25);await page.waitForTimeout(1000);
 const iterations=[];let peak=0;
 for(const chapter of [1,3,4,7]){
  await page.evaluate(chapter=>{window.scrollTo({top:document.querySelectorAll('.scene')[chapter].offsetTop,behavior:'instant'});},chapter);await page.waitForTimeout(750);await page.evaluate(()=>window.thozhaProfile.frames.length=0);
  const before=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
  for(let i=0;i<4;i++){await page.waitForTimeout(1000);const sample=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));peak=Math.max(peak,sample.JSHeapUsedSize);}
  const after=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
  const m=await page.evaluate(()=>window.thozhaProfile);const f=[...m.frames].sort((a,b)=>a-b);const at=p=>+(f[Math.round((f.length-1)*p)]??0).toFixed(2);
  iterations.push({chapter,quality:m.quality,particles:m.particles,renderDpr:m.dpr,draws:m.draws,triangles:m.triangles,geometries:m.geometries,textures:m.textures,samples:f.length,p50:at(.50),p95:at(.95),p99:at(.99),medianFps:Math.round(1000/at(.50)),p1Fps:Math.round(1000/at(.99)),mainThreadTaskMs:Math.round((after.TaskDuration-before.TaskDuration)*1000)});
 }
 const info=await page.evaluate(()=>{const gl=document.querySelector('#world').getContext('webgl2');const e=gl.getExtension('WEBGL_debug_renderer_info');return {sourceDpr:devicePixelRatio,renderer:e&&gl.getParameter(e.UNMASKED_RENDERER_WEBGL),readyMs:Math.round(window.qa.ready),longTasks:window.qa.long,resources:performance.getEntriesByType('resource').filter(x=>x.name.includes('/models/')).map(x=>({path:new URL(x.name).pathname,ms:Math.round(x.duration),bytes:x.transferSize}))};});
 results.push({preset,viewport,peakSampledJSHeapBytes:peak,...info,iterations});await page.close();
}
await writeFile(`${out}/report.json`,JSON.stringify({browser:browser.version(),platform:process.platform,hardware,results},null,2));
}finally{await browser.close();}
