import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const dir='artifacts/v2/film';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
const width=1440,height=900;
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,recordVideo:{dir,size:{width,height}}});
try{
 await page.goto((process.env.BASE_URL||'http://127.0.0.1:4184')+'/?profile');
 await page.waitForFunction(()=>window.thozhaProfile&&document.querySelector('#world')?.dataset.resonator==='loaded');
 await page.waitForTimeout(1900);
 const data=await page.evaluate(async()=>{
  const end=document.querySelector('#chapter-08').offsetTop,out=[];const start=performance.now();let previous=-1;
  await new Promise(resolve=>{function frame(now){const fraction=Math.min(1,(now-start)/32500);scrollTo({top:Math.round(end*fraction),behavior:'instant'});const chapter=document.documentElement.dataset.chapter;if(chapter!==previous){previous=chapter;out.push({chapter,elapsed:now-start,pose:window.thozhaProfile?.pose});}if(fraction<1)requestAnimationFrame(frame);else resolve();}requestAnimationFrame(frame);});return out;
 });
 await page.waitForTimeout(2400);await writeFile(`${dir}/timeline.json`,JSON.stringify(data,null,2));
 const v=page.video();await page.close();await v.saveAs(`${dir}/thozha-v2.webm`);
}finally{await browser.close();}
