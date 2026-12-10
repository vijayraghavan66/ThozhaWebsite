import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome'});const p=await b.newPage({viewport:{width:1440,height:900}});
await p.goto('http://127.0.0.1:4199');await p.waitForSelector('html.live');await p.mouse.move(700,400);
await p.evaluate(()=>{window.__l=[];addEventListener('wheel',e=>__l.push([Math.round(performance.now()),e.deltaY,thozhaNav.state,thozhaNav.index]),{capture:true});});
const a=[];for(let i=0;i<4;i++)a.push(120*(i+1)/4);for(let v=120;v>1;v*=.88)a.push(Math.round(v));
for(const d of a){await p.mouse.wheel(0,d);await p.waitForTimeout(16);}
console.log(JSON.stringify(await p.evaluate(()=>__l)));await b.close();
