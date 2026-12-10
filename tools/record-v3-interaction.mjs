import {chromium} from 'playwright';
import {mkdirSync,copyFileSync} from 'node:fs';
const dir='artifacts/v3/film';mkdirSync(dir,{recursive:true});
const url=process.env.THOZHA_URL??'http://127.0.0.1:4194';
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir,size:{width:1440,height:900}}});
const p=await context.newPage();const recording=p.video();
try{
 await p.goto(url);await p.waitForSelector('html.live');
 async function move(i,f){await p.evaluate(([i,f])=>{const a=document.querySelectorAll('.beat');scrollTo({top:a[i].offsetTop+f*(a[i+1].offsetTop-a[i].offsetTop),behavior:'instant'});},[i,f]);await p.waitForTimeout(950);}
 await move(5,.1);await p.locator('#replay-cursor').click();await p.waitForFunction(()=>document.querySelector('#remote-status').textContent.includes('Draft opened'));await p.waitForTimeout(900);
 await move(7,.28);await p.waitForFunction(()=>document.querySelector('#check-before').textContent==='FAIL');await p.waitForTimeout(650);await move(7,.88);await p.waitForFunction(()=>document.querySelector('#check-after').textContent==='PASS');
 await move(8,.4);await p.locator('#show-site').click();await p.waitForTimeout(900);await p.keyboard.press('Escape');await p.locator('#show-code').click();await p.locator('[data-editor="code"][data-file="menu.js"]').click();await p.waitForTimeout(850);await p.keyboard.press('Escape');
 await move(9,.64);await p.locator('#approve').click();await p.waitForTimeout(1300);
}finally{await context.close();await browser.close();}
copyFileSync(await recording.path(),`${dir}/interaction.webm`);
