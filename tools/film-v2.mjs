import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const base=process.env.BASE_URL||'http://127.0.0.1:4183', dir=process.env.OUT||'artifacts/v2/studies';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
const width=+(process.env.WIDTH||1440),height=+(process.env.HEIGHT||900);
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
page.on('console',m=>{if(m.type()==='error')console.error(m.text());});page.on('pageerror',e=>console.error(e));
try{
 await page.goto(base+'/?profile');await page.waitForFunction(()=>window.thozhaProfile&&document.querySelector('#world').dataset.resonator==='loaded');await page.waitForTimeout(500);
 if(process.env.POSTER){await page.addStyleTag({content:'#app > :not(.world),.skip,.shade,.world:after{visibility:hidden!important}'});await page.waitForTimeout(3300);await page.screenshot({type:'jpeg',quality:91,path:'public/models/chamber-poster.jpg'});}
 else for(let i=0;i<9;i++){await page.evaluate(i=>scrollTo({top:document.querySelectorAll('.scene')[i].offsetTop,behavior:'instant'}),i);await page.waitForTimeout(i===0?1000:920);await page.screenshot({path:`${dir}/${i}.jpg`,quality:90});console.log(i,await page.evaluate(()=>({pose:window.thozhaProfile.pose, hand:window.thozhaProfile.hand,draws:window.thozhaProfile.draws})));}
}finally{await browser.close();}
