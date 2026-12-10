import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage();await page.goto((process.env.BASE_URL??'http://127.0.0.1:4174')+'/?profile');await page.waitForFunction(()=>window.thozhaProfile?.frames.length>10);
 const simulate=hidden=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});document.dispatchEvent(new Event('visibilitychange'));};
 await page.evaluate(simulate,true);const before=await page.evaluate(()=>window.thozhaProfile.frames.length);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>window.thozhaProfile.frames.length),before);
 await page.evaluate(simulate,false);await page.waitForFunction(before=>window.thozhaProfile.frames.length>before,before);console.log('PASS render loop pauses and resumes under simulated document visibility change');
}finally{await browser.close();}
