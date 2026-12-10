import {chromium} from 'playwright';
import {readFileSync,mkdirSync,renameSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {spawnSync} from 'node:child_process';
const dir=process.env.THOZHA_FILM_DIR??'artifacts/v4/film';mkdirSync(dir,{recursive:true});
const {story}=await import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(readFileSync(new URL('../src/story.ts',import.meta.url),'utf8')))}`);
const url=process.env.THOZHA_URL??'http://127.0.0.1:4194';
const browser=await chromium.launch({channel:'chrome',headless:true});
const ctx=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir,size:{width:1440,height:900}}});
const p=await ctx.newPage();const clip=p.video();const visit=Date.now();
await p.goto(url);await p.waitForSelector('html.live');await p.waitForTimeout(850);
const start=Date.now()-visit;const captions=[];const tracks=[];let offset=start;
for(const [i,s] of story.entries()){
 for(const [j,[at,speaker,text]] of s.lines.entries()){
  tracks.push({file:`public/voice/${i}-${j}.mp3`,time:Math.round(offset+at*s.duration)});
  captions.push(`${Math.round(offset+at*s.duration)} ${speaker} ${text}`);
 }
 offset+=s.duration;
}
try{
 await p.locator('#play').click();await p.waitForFunction(()=>document.documentElement.dataset.shot==='11',undefined,{timeout:160000});await p.waitForFunction(()=>document.querySelector('#play').getAttribute('aria-pressed')==='false',undefined,{timeout:25000});await p.waitForTimeout(1000);
}finally{await ctx.close();await browser.close();}
const raw=`${dir}/browser.webm`;renameSync(await clip.path(),raw);
const args=['-y','-loglevel','error','-i',raw,...tracks.flatMap(t=>['-i',t.file])];
const mixed=tracks.map((t,i)=>`[${i+1}:a]adelay=${t.time}:all=1[a${i}]`).join(';')+';'+tracks.map((_,i)=>`[a${i}]`).join('')+`amix=inputs=${tracks.length}:normalize=0:dropout_transition=0,alimiter=limit=.88,apad[out]`;
args.push('-filter_complex',mixed,'-map','0:v','-map','[out]','-c:v','libx264','-crf','20','-preset','fast','-c:a','aac','-b:a','128k','-shortest','-movflags','+faststart',`${dir}/the-hall.mp4`);
const result=spawnSync('ffmpeg',args,{stdio:'inherit'});if(result.status!==0)throw Error('Film encode failed');
console.log(`${dir}/the-hall.mp4 (${captions.length} offline dialogue cues)`);
