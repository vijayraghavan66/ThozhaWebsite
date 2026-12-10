import { chromium } from 'playwright';
const dir='artifacts/v5/rescue',base=process.env.THOZHA_URL??'http://127.0.0.1:4198';
const browser=await chromium.launch({channel:'chrome'});
const looks=(process.env.LOOKS??'graphite,filament,veil').split(','),shots=(process.env.SHOTS??'0,1,2,3,6,7,8,10').split(',').map(Number);
try{for(const look of looks)for(const shot of shots){
 const page=await browser.newPage({viewport:{width:1440,height:900}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.goto(`${base}/?look=${look}&profile`);await page.waitForSelector('html.live',{timeout:20000});
 await page.evaluate(i=>{const s=document.querySelectorAll('.beat')[i];scrollTo(0,s.offsetTop+s.offsetHeight*.55);},shot);
 await page.waitForFunction(i=>Math.abs(window.thozhaProfile?.pose-i)<.03,shot,{timeout:8000}).catch(()=>{});
 await page.mouse.move(820,380);await page.mouse.move(760,420,{steps:6});await page.waitForTimeout(700);
 await page.screenshot({path:`${dir}/${look}-${String(shot).padStart(2,'0')}.jpg`,quality:90});if(errs.length)console.log(look,shot,errs);await page.close();}}
finally{await browser.close();}
