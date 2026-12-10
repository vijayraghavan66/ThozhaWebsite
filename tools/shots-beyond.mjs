// Contact sheet + interaction frames for Beyond the Screen. Usage: node tools/shots-beyond.mjs [outDir]
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base=process.env.THOZHA_URL??'http://127.0.0.1:4197';
const out=process.argv[2]??'artifacts/beyond/pass1';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu']});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.goto(`${base}/?profile`);await page.waitForSelector('html.live',{timeout:30000});
const go=async(i,p)=>{await page.evaluate(([i,p])=>{const b=[...document.querySelectorAll('.beat')];const s=b[i];const span=(b[i+1]?.offsetTop??s.offsetTop+s.offsetHeight-innerHeight)-s.offsetTop;scrollTo({top:s.offsetTop+Math.round(span*p),behavior:'instant'});},[i,p]);await page.waitForTimeout(1100);};
const plan=[[0,.02],[0,.35],[0,.6],[1,.5],[2,.5],[3,.5],[4,.5],[5,.85],[6,.6],[7,.5],[8,.15],[8,.95]];
const files=[];
for(const [k,[i,p]] of plan.entries()){await go(i,p);const f=`${out}/${String(k).padStart(2,'0')}-act${i}.png`;await page.screenshot({path:f});files.push(f);}
// cursor sweep across the opening stream and the voice ribbon
for(const [act,p,tag] of [[0,.04,'stream'],[1,.5,'ribbon'],[4,.5,'agents']]){await go(act,p);
 for(let s=0;s<6;s++){const x=400+s*130,y=420+Math.sin(s)*60;await page.mouse.move(x,y,{steps:4});await page.waitForTimeout(60);}
 await page.screenshot({path:`${out}/interact-${tag}.png`});}
execFileSync('ffmpeg',['-loglevel','error','-y',...files.flatMap(f=>['-i',f]),'-filter_complex',`${files.map((_,i)=>`[${i}]scale=480:-1[s${i}]`).join(';')};${files.map((_,i)=>`[s${i}]`).join('')}xstack=inputs=${files.length}:layout=${files.map((_,i)=>`${(i%4)*480}_${Math.floor(i/4)*300}`).join('|')}`,`${out}/sheet.jpg`]);
console.log(JSON.stringify({errors,profile:await page.evaluate(()=>({particles:window.thozhaProfile?.particles,draws:window.thozhaProfile?.draws}))}));
await browser.close();
