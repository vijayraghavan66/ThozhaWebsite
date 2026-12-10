import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.BASE_URL??'http://127.0.0.1:4174';
const path='artifacts/continuous';await mkdir(path,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:1152,height:720}});await page.goto(base);await page.waitForFunction(()=>document.documentElement.classList.contains('live'));await page.evaluate(()=>document.fonts.ready);const manifest=[];
 for(let i=0;i<=32;i++){
  const x=i/4;await page.evaluate(x=>{const scenes=[...document.querySelectorAll('.scene')];const a=Math.floor(x),start=scenes[a].offsetTop,end=scenes[a+1]?.offsetTop??start+scenes[a].offsetHeight;scrollTo({top:start+(x-a)*(end-start),behavior:'instant'});},x);await page.waitForTimeout(510);
  const file=`frame-${String(i).padStart(2,'0')}.jpg`;await page.screenshot({path:`${path}/${file}`,quality:89});manifest.push({file,timeline:x});
 }
 await writeFile(`${path}/sequence.json`,JSON.stringify(manifest,null,2));
}finally{await browser.close();}
