import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const dir='artifacts/v5/studies'; await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
const base=process.env.THOZHA_URL??'http://127.0.0.1:4197';
const manifest=[];
try {
 for(const [index,shot] of [0,1,2,3,4,7,8].entries()) {
  const page=await browser.newPage({viewport:{width:1200,height:750}});
  await page.goto(`${base}/?study=${index}&profile#scene-${String(shot).padStart(2,'0')}`);
  await page.waitForSelector('html.live');
  await page.evaluate(i=>{const s=document.querySelectorAll('.beat')[i]; window.scrollTo(0,s.offsetTop+s.offsetHeight*.60);},shot);
  await page.waitForFunction(i=>Math.abs(window.thozhaProfile?.pose-i)<.025,shot);
  await page.waitForTimeout(450);
  const file=`${index+1}.jpg`; await page.screenshot({path:`${dir}/${file}`,quality:91});
  manifest.push({index,shot,file}); await page.close();
 }
}finally{await browser.close();await writeFile(`${dir}/manifest.json`,JSON.stringify(manifest,null,2));}
