import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'chrome'});
try{const page=await browser.newPage();await page.goto((process.env.BASE_URL??'http://127.0.0.1:4174')+'/?graphics=off');const hrefs=await page.locator('#chapter-08 .links a').evaluateAll(links=>links.map(a=>a.href));assert.equal(hrefs.length,3);for(const url of hrefs){const response=await page.request.get(url,{timeout:15000});assert.ok(response.ok(),`${response.status()} ${url}`);console.log(response.status(),url);}}finally{await browser.close();}
