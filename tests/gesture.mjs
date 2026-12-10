// Gesture navigation acceptance: real wheel / key / touch events dispatched through Chrome's input pipeline.
import {chromium,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const base=process.env.THOZHA_URL??'http://127.0.0.1:4199';const dir='docs/evidence/cinema';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});const log=[];const errors=[];
const ok=m=>{log.push('PASS '+m);console.log('PASS',m);};
const page=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage();
page.on('pageerror',e=>errors.push(e.message));
await page.goto(base);await page.waitForSelector('html.live');await page.mouse.move(720,450);
const idx=()=>page.evaluate(()=>window.thozhaNav.index);
const settle=async()=>{await page.waitForFunction(()=>window.thozhaNav.state!=='transition',null,{timeout:4000});await page.waitForTimeout(260);};
const wheelSeq=async(deltas,gap)=>{for(const d of deltas){await page.mouse.wheel(0,d);await page.waitForTimeout(gap);}};
// Trackpad-like swipe: rising then exponentially decaying momentum tail (~1.2 s).
const swipe=(peak,dir=1)=>{const a=[];for(let i=0;i<4;i++)a.push(dir*peak*(i+1)/4);for(let v=peak;v>1;v*=.88)a.push(dir*Math.round(v));return a;};
const reset=async()=>{await page.evaluate(()=>window.thozhaNav.goto(0));await settle();};

await reset();await wheelSeq([4,4,4,4,4,4,4,4,4,4,4,4],16);await settle();assert.equal(await idx(),1);ok('small repeated deltas (4px ×12) → exactly one beat');
await reset();await wheelSeq([12,12,12,12],90);await settle();assert.equal(await idx(),1);ok('slow deliberate scroll → one beat');
await reset();await page.mouse.wheel(0,2400);await settle();assert.equal(await idx(),1);ok('single huge wheel delta (2400) → one beat, no skipping');
await reset();await wheelSeq(swipe(120),16);await settle();assert.equal(await idx(),1);ok('trackpad swipe with ~1.2 s momentum tail → one beat');
await reset();await wheelSeq(swipe(60),16);await page.waitForTimeout(250);await wheelSeq(swipe(60),16);await settle();assert.equal(await idx(),2);ok('two separate deliberate swipes → two beats');
await reset();for(let k=0;k<3;k++){await page.mouse.wheel(0,100);await page.waitForTimeout(260);}await settle();assert.equal(await idx(),3);ok('three wheel notches (mouse) → three beats');
await reset();await page.evaluate(()=>window.thozhaNav.goto(3));await settle();
await page.mouse.wheel(0,120);await page.waitForTimeout(120);await page.mouse.wheel(0,-120);await settle();assert.equal(await idx(),3);ok('direction change mid-transition retargets back');
await page.mouse.wheel(0,-120);await settle();assert.equal(await idx(),2);ok('reverse gesture → previous beat');
// visual: a transition actually animates over time (not instant)
await reset();await page.mouse.wheel(0,120);const pos=[];for(let k=0;k<8;k++){pos.push(await page.evaluate(()=>scrollY));await page.waitForTimeout(110);}await settle();
assert.ok(new Set(pos).size>=4,'transition should advance across frames: '+pos);ok('transition plays authored duration across frames ('+pos.join(',')+')');
await reset();await page.locator('#play').click();await page.waitForTimeout(700);await page.mouse.wheel(0,120);await settle();assert.equal(await page.locator('#play').getAttribute('aria-pressed'),'false');ok('wheel interrupts autoplay');
await reset();await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('ArrowDown');await settle();await page.keyboard.press('ArrowDown');await settle();assert.equal(await idx(),2);await page.keyboard.press('ArrowUp');await settle();assert.equal(await idx(),1);ok('keyboard ArrowDown/ArrowUp step beats');
await page.keyboard.press('End');await settle();assert.equal(await idx(),await page.evaluate(()=>window.thozhaNav['host'].stops.length-1));await page.keyboard.press('Home');await settle();assert.equal(await idx(),0);ok('Home/End');
// Free-scroll escape hatch returns normal browser scrolling
await page.locator('#index-toggle').click();await page.locator('#free-scroll').click();await page.keyboard.press('Escape');const y0=await page.evaluate(()=>scrollY);await page.mouse.wheel(0,600);await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>scrollY)>y0+300);ok('Free scroll mode restores native scrolling');
// Reduced motion bypasses the gesture layer
const flat=await browser.newPage({reducedMotion:'reduce'});await flat.goto(base);await flat.waitForSelector('html.still');await flat.mouse.move(500,400);await flat.mouse.wheel(0,500);await flat.waitForTimeout(300);assert.ok(await flat.evaluate(()=>scrollY)>200);ok('reduced motion → native scroll');
// Touch swipe
const phone=await (await browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'})).newPage();await phone.goto(base);await phone.waitForSelector('html.live');
const cdp=await phone.context().newCDPSession(phone);
const drag=async(y0,y1)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:190,y:y0}]});for(let k=1;k<=6;k++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:190,y:y0+(y1-y0)*k/6}]});await phone.waitForTimeout(16);}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
await drag(600,300);await phone.waitForTimeout(1700);assert.equal(await phone.evaluate(()=>window.thozhaNav.index),1);await drag(300,600);await phone.waitForTimeout(1700);assert.equal(await phone.evaluate(()=>window.thozhaNav.index),0);ok('touch swipe up/down steps one beat');
assert.deepEqual(errors,[]);ok('no page errors');
writeFileSync(`${dir}/gesture.txt`,log.join('\n')+'\n');await browser.close();
