import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const sites={lusion:'https://lusion.co/',igloo:'https://igloo.inc/',active:'https://activetheory.net/',unseen:'https://unseen.co/',bruno:'https://bruno-simon.com/',kpr:'https://kprverse.com/',labs:'https://labs.lusion.co/',codrops:'https://tympanus.net/codrops/',three:'https://threejs.org/examples/',cinematic:'https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/',awwwards:'https://www.awwwards.com/websites/webgl/'};
await mkdir('artifacts/v2/references',{recursive:true});
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
const output={};
for(const [key,url] of Object.entries(sites)){
 const context=await browser.newContext({viewport:{width:1280,height:800}}); const page=await context.newPage();
 try {
 const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:11000});
 await page.waitForTimeout(1750);
 const inspect=()=>page.evaluate(()=>({title:document.title,text:document.body.innerText.slice(0,520),canvas:document.querySelectorAll('canvas').length,scroll:scrollY,height:document.body.scrollHeight}));
 const entry=await inspect();
 await page.screenshot({path:`artifacts/v2/references/${key}-entry.png`,timeout:3500}).catch(()=>{});
 const enter=page.getByText(/^(enter( the experience)?|start( experience)?|explore experience|play now)$/i).first();
 const entered=await enter.isVisible().catch(()=>false); if(entered) await enter.click({timeout:1300}).catch(()=>{});
 await page.mouse.move(940,330,{steps:10}); await page.mouse.wheel(0,780); if(key==='bruno') await page.keyboard.press('ArrowUp');
 await page.waitForTimeout(900);
 output[key]={status:response?.status(),url:page.url(),entry,after:await inspect(),entryControl:entered};
 await page.screenshot({path:`artifacts/v2/references/${key}-interact.png`,timeout:3000}).catch(()=>{});
 }catch(e){output[key]={error:String(e)};}
 await writeFile('artifacts/v2/references/observations.json',JSON.stringify(output,null,2));
 await context.close();
}
await browser.close();
