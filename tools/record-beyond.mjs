import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome',headless:true});const c=await b.newContext({viewport:{width:1280,height:800},recordVideo:{dir:'artifacts/beyond/film',size:{width:1280,height:800}}});
const p=await c.newPage();await p.goto('http://127.0.0.1:4197/');await p.waitForSelector('html.live');
for(let s=0;s<20;s++){await p.mouse.move(300+s*35,330+Math.sin(s/2)*80);await p.waitForTimeout(50);}
await p.click('#play');await p.waitForTimeout(56000);await c.close();await b.close();
