import './film.css';
import {story,agents,workflow,project,capabilities} from './story';
import {Atmosphere} from './audio';
import {Voice} from './voice';
import {edition,files,verify,getFile,highlight,type Result} from './workbench';
import type {World} from './world';

const findLast=<V>(a:readonly V[],predicate:(value:V)=>boolean)=>{for(let j=a.length-1;j>=0;j--)if(predicate(a[j]))return j;return -1;};
const num=(n:number)=>String(n+1).padStart(2,'0');
const id=(i:number)=>`chapter-${num(i-1)}`;
const mark='<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 2 30 10v12L16 30 2 22V10Z M9 12h14m-7 0v11" stroke="currentColor" stroke-width="1.2"/></svg>';
const buttons=(items:string[])=>`<div class="actions">${items.join('')}</div>`;
const button=(name:string,key:string)=>`<button type="button" id="${key}">${name}</button>`;
const download='<a href="/field-notes.zip" download>Download ZIP ↓</a>';
const site='<a href="/portfolio/index.html" target="_blank" rel="noopener">Open in new tab ↗</a>';
const meter='<span class="meter" aria-hidden="true">'+ '<i></i>'.repeat(8)+'</span>';
const status=(i:number,text:string,key:string)=>`<div class="status-row"><b>${num(i)}</b><span>${text}</span><output id="${key}">Queued</output></div>`;
const panel=(name:string,tag:string,body:string)=>`<div class="workstation"><div class="window-bar"><span>◈ &nbsp; ${name}</span><span>${tag}</span></div><div class="window-body">${body}</div></div>`;
const tabs=(scope:string)=>`<div class="tabs" aria-label="Project files">${files.map((f,i)=>`<button type="button" data-file="${f}" data-editor="${scope}" aria-pressed="${i===0}">${f}</button>`).join('')}</div>`;
const frame=(key:string)=>`<iframe class="portfolio-frame" id="${key}" title="Field Notes portfolio preview" sandbox="allow-scripts" src="about:blank"></iframe>`;
const workflowList=`<ol class="review-list">${workflow.map(s=>`<li>${s}</li>`).join('')}</ol>`;
const workspace:Record<number,string>={
 2:'<aside class="plan" aria-label="Execution brief"><div class="signal-tag">Conversation → Execution</div><div class="meta">GEMINI LIVE · Voice and intent</div><div class="meta">GPT / CODEX · Planning and execution</div><p class="note">Brief: a photography portfolio with an editorial gallery, an about page, and mobile navigation.</p></aside>',
 3:panel('Task / Field Notes','DEPENDENCIES',`${agents.map((a,i)=>status(i,a[0],`lane-${i}`)).join('')}${buttons(agents.map((a,i)=>`<button type="button" data-agent="${i}" aria-pressed="${i===0}">${a[0]}</button>`))}<p class="note" id="role">${agents[0][1]}</p>`),
 4:panel('Field Notes / workspace','SAMPLE FILES',`${tabs('build')}<pre class="editor" id="build" aria-label="File contents" tabindex="0"></pre><p class="terminal" id="build-step"></p>`),
 5:panel('HeyClicky / desktop study','BROWSER ONLY',`<div class="remote" id="remote"><div class="device"><span>STUDIO DESKTOP</span><span>LOCAL PREVIEW</span></div><form class="remote-tools" id="remote-form"><button type="button" id="open-browser">Browser</button><input id="address" aria-label="Fictional browser address" placeholder="Preview address" autocomplete="off" disabled><button id="open-address" disabled>Go</button></form><div id="remote-view" hidden>${frame('ghost-frame')}</div><span class="ghost-pointer" aria-hidden="true">➤</span></div>${buttons([button('Replay cursor','replay-cursor')])}<output id="remote-status">Desktop ready.</output>`),
 6:panel('Field Notes / task remains active','VOICE + EXECUTION',status(0,'Research','concurrent-0')+status(1,'Build','concurrent-1')+status(2,'Verification','concurrent-2')+'<p class="note">The verifier keeps working as Vijay speaks.</p>'),
 7:panel('Independent check / mobile','390 PX FIXTURE',status(0,'Draft · tap Menu','check-before')+status(1,'Developer · bind click handler','check-fix')+status(2,'Retest · open, link, close','check-after')+'<p class="note" id="check-detail"></p>'+buttons([button('Run both checks','check-run'),button('Inspect fix','check-files')])),
 8:panel('Artifact / Field Notes','DELIVERABLE',`${frame('handoff-frame')}<p class="delivery-label">FIELD NOTES <span>Responsive portfolio · 3 source files</span></p>${buttons([button('Open demo','show-site'),button('Inspect files','show-code'),button('Verification','show-check'),download])}`),
 9:panel('Learning / proposed workflow','REVIEW REQUIRED',`${workflowList}${buttons([button('Approve demo draft','approve'),button('Reset approval','unapprove')])}<output id="approval" aria-live="polite">Awaiting review. This does not create a skill on your device.</output>`),
};
const $=<T extends HTMLElement=HTMLElement>(q:string)=>document.querySelector<T>(q)!;
const all=<T extends HTMLElement=HTMLElement>(q:string)=>[...document.querySelectorAll<T>(q)];
$('#app').innerHTML=`
 <div class="world" aria-hidden="true"><div class="atmosphere"></div><div class="poster"></div><canvas id="world"></canvas><div class="shade"></div></div>
 <header class="header"><a class="brand" href="#${id(0)}" aria-label="Thozha, back to beginning">${mark}<span>THOZHA</span></a><span class="header-center"><i></i>ONE REQUEST / AN INTERACTIVE FILM</span><div class="tools"><button id="play" type="button" aria-pressed="false">▶ PLAY</button><button id="sound" type="button" aria-pressed="false"><span id="sound-label">SOUND OFF</span></button><button id="index-toggle" type="button" aria-expanded="false" aria-controls="index">INDEX <span aria-hidden="true">☰</span></button></div></header>
 <div class="index" id="index" hidden><nav aria-label="Chapters">${story.map((s,i)=>`<a href="#${id(i)}"><span>${num(i)}</span>${s.name}</a>`).join('')}</nav><div class="preferences"><label>Volume <input id="volume" type="range" min="0" max="1" step="0.05" value="0.6"></label><button type="button" id="graphics" aria-pressed="false">Still mode</button></div>${buttons([button('Transcript','transcript'),button('Replay film','replay')])}</div>
 <main id="film"><div class="parts">${story.map((s,i)=>`<div class="beat" id="${id(i)}" data-beat="${i}" aria-hidden="true"></div>`).join('')}</div><div class="stage-ui">${story.map((s,i)=>`<section class="shot-ui" data-shot="${i}" ${[4,5,7,8,9].includes(i)?'data-work':''} aria-labelledby="scene-title-${i}" ${i?'hidden':''}><div class="slate"><div class="kicker">${num(i)} <b>/</b> ${s.name}</div>${i===0?'<h1 id="scene-title-0">One<br>request<em>.</em></h1>':`<h2 id="scene-title-${i}">${s.heading}</h2>`}${s.lines.length?`<div class="dialogue"><div class="speaker"><span></span>${meter}</div><p class="line"></p></div>`:''}${s.note?`<p class="note">${s.note}</p>`:''}${i===0?buttons([`<a href="#${id(1)}">Enter the conversation ↓</a>`]):i===10?buttons([`<a href="#${id(8)}">Return to your project ↗</a>`]):i===11?buttons([site,`<a href="${capabilities}">Verified capabilities ↗</a>`,`<a href="${project}/tree/thozha-3.0">Assistant source ↗</a>`]):''}</div>${workspace[i]??''}</section>`).join('')}</div></main>
 <div class="hud"><span class="hud-left"><i class="live-dot"></i><strong>FICTIONAL TASK</strong> <span class="hud-scope"> · BROWSER ONLY</span> <span id="graphics-status"></span></span><span class="scroll-hint"><i></i> SCROLL TO DIRECT</span><div class="hud-right"><b id="shot-current">01</b><span> / 12</span></div><div class="track"></div></div>
 <dialog id="artifact" aria-labelledby="artifact-title" class="artifact-dialog"><form method="dialog" class="actions close"><button aria-label="Close dialog">Close ×</button></form><h2 id="artifact-title"></h2><div class="artifact-view" id="artifact-site" hidden>${frame('artifact-frame')}${buttons([site,download])}</div><div class="artifact-view" id="artifact-files" hidden>${tabs('code')}<pre class="editor" id="code" aria-label="File contents" tabindex="0"></pre>${buttons([download])}</div><div class="artifact-view" id="artifact-verification" hidden><p>Real DOM checks against the two browser-only revisions. No model or desktop agent is running.</p><output id="verification-report" aria-live="polite"></output>${buttons([button('Rerun verification','rerun')])}</div><div class="artifact-view" id="artifact-transcript" hidden><ol>${story.map(s=>`<li><strong>${s.name}</strong>${s.lines.map(l=>`<p>${l[1]}: ${l[2]}</p>`).join('')}</li>`).join('')}</ol></div></dialog>`;

const shots=all('.shot-ui'),beats=all('.beat'),chapters=all<HTMLAnchorElement>('#index nav a');
const root=document.documentElement,motion=matchMedia('(prefers-reduced-motion: reduce)');
const voice=new Voice(),ambient=new Atmosphere();
let world:World|undefined, ticket=0, still=new URLSearchParams(location.search).get('graphics')==='off';
let scene=-1, line=-2, playing=false, raf=0, playFrame=0, prevY=scrollY, phase=0, lastPose=0;
let visual=0, lastInstant=0, elapsed=0, cursorOverride=false, autoGhost=-1, ghostEpoch=0;
const manualSpeechTolerance=1.05;
let volume=.6, approval=false, agent=0, manualCheck=false;
let results: [Result|null,Result|null]|null=null, checkPromise:Promise<void>|null=null, checkError=false;
const durations=story.map(s=>s.duration);
const starts=durations.map((_,i)=>durations.slice(0,i).reduce((a,b)=>a+b,0));
const finish=starts.at(-1)!+durations.at(-1)!;
const play=$<HTMLButtonElement>('#play'),sound=$<HTMLButtonElement>('#sound'),dialog=$<HTMLDialogElement>('#artifact');
const editor=new Map<string,string>();let buildStage=-1,manualBuild=false;
function write(selector:string,text:string){const el=$(selector);if(el.textContent!==text)el.textContent=text;}
function loadCode(scope:string,file:typeof files[number]){
 editor.set(scope,file);const target=$(`#${scope}`);
 all<HTMLButtonElement>(`[data-editor="${scope}"]`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.file===file)));
 target.textContent='Opening source…';void getFile(file).then(s=>{if(editor.get(scope)===file){target.innerHTML=highlight(s);target.scrollTop=0;}}).catch(()=>{if(editor.get(scope)===file)target.textContent='Source unavailable.';});
}
all<HTMLButtonElement>('[data-file]').forEach(b=>b.onclick=()=>{if(b.dataset.editor==='build')manualBuild=true;loadCode(b.dataset.editor!,b.dataset.file as typeof files[number]);});
function setFrame(key:string,src:string){const f=$<HTMLIFrameElement>(`#${key}`);if(f.getAttribute('src')!==src)f.src=src;}
function show(kind:string,title:string){stop();if(!menu.hidden)toggleIndex(false);write('#artifact-title',title);all('.artifact-view').forEach(n=>n.hidden=n.id!==`artifact-${kind}`);if(!dialog.open)dialog.showModal();}
$('#show-site').onclick=()=>{setFrame('artifact-frame',edition());show('site','Field Notes.');};
$('#show-code').onclick=()=>{loadCode('code','index.html');show('files','Project files');};
$('#check-files').onclick=()=>{loadCode('code','menu.js');show('files','The menu fix');};
$('#show-check').onclick=()=>{show('verification','Verification');void runChecks();};
$('#transcript').onclick=()=>show('transcript','Film transcript');
dialog.addEventListener('close',()=>setFrame('artifact-frame','about:blank'));
function chooseAgent(i:number){if(!agents[i])return;agent=i;all('[data-agent]').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));write('#role',agents[i][1]);world?.setAgent(i);}
all('[data-agent]').forEach((b,i)=>b.onclick=()=>chooseAgent(i));
addEventListener('world-agent',e=>chooseAgent((e as CustomEvent<number>).detail));
function updateApproval(){write('#approval',approval?'Demo draft approved. Nothing was saved.':'Awaiting review. This does not create a skill on your device.');}
$('#approve').onclick=()=>{approval=true;updateApproval();world?.setPath([0,1,2,3]);world?.pulse();};
$('#unapprove').onclick=()=>{approval=false;updateApproval();drawState();};

const addr=$<HTMLInputElement>('#address'), browser=$<HTMLButtonElement>('#open-browser'), go=$<HTMLButtonElement>('#open-address'),remote=$('#remote'),remoteView=$('#remote-view');
function browserOn(){addr.disabled=go.disabled=false;write('#remote-status','Browser opened. Enter the sample path.');}
function visit(){if(!/^\/?portfolio(?:\/index\.html)?\/?$/i.test(addr.value.trim())){write('#remote-status','Use the local sample path: /portfolio');return;}remoteView.hidden=false;setFrame('ghost-frame',edition(false));write('#remote-status','Draft opened in this fictional browser.');world?.pulse();}
browser.onclick=()=>{if(autoGhost!==-2){cursorOverride=true;ghostEpoch++;}browserOn();};
addr.oninput=()=>{cursorOverride=true;ghostEpoch++;};
$('#remote-form').onsubmit=e=>{e.preventDefault();if(autoGhost!==-2){cursorOverride=true;ghostEpoch++;}visit();};
function ghostStep(step:number){
 if(step===autoGhost)return;autoGhost=-2;
 if(step===0){addr.disabled=go.disabled=true;addr.value='';remoteView.hidden=true;setFrame('ghost-frame','about:blank');write('#remote-status','Desktop ready.');}
 if(step>=1)browser.click();
 if(step===1){addr.value='';remoteView.hidden=true;setFrame('ghost-frame','about:blank');}
 if(step>=2){addr.value='/portfolio';write('#remote-status','Address entered: /portfolio');if(step===2){remoteView.hidden=true;setFrame('ghost-frame','about:blank');}}
 if(step>=3)go.click();
 autoGhost=step;
}
const delay=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
$('#replay-cursor').onclick=async()=>{stop();cursorOverride=true;const token=++ghostEpoch;ghostStep(0);
 for(let j=1;j<=3;j++){ghostPosition([.1,.45,.92][j-1],.24);await delay(motion.matches?0:500);if(token!==ghostEpoch||scene!==5)return;ghostStep(j);}};
function ghostPosition(x:number,y:number){remote.style.setProperty('--gx',`${x*100}%`);remote.style.setProperty('--gy',`${y*100}%`);}
function runChecks(refresh=false){
 if(checkPromise)return checkPromise;if(results&&!refresh)return Promise.resolve();
 checkError=false;results=null;drawCheck();
 checkPromise=verify(false).then(async before=>{results=[before,null];drawCheck();const after=await verify(true);results=[before,after];}).catch(()=>{checkError=true;}).finally(()=>{checkPromise=null;drawCheck();});return checkPromise;
}
const pass=(r:Result|null|undefined)=>!!(r?.opens&&r.linksResolve&&r.closes);
function out(id:string,value:string){write(id,value);$(id).classList.toggle('problem',value==='FAIL');$(id).classList.toggle('good',value==='PASS');}
function drawCheck(){
 const [before,after]=results??[null,null];
 const showBefore=manualCheck||phase>=.22, showFix=manualCheck||phase>=.46, showAfter=manualCheck||phase>=.70;
 out('#check-before',showBefore?(before?(pass(before)?'PASS':'FAIL'):'Testing…'):'Queued');
 out('#check-fix',showFix?'Listener added':'Queued');
 out('#check-after',showAfter?(after?(pass(after)?'PASS':'FAIL'):'Testing…'):'Queued');
 write('#check-detail',checkError?'The fixture did not respond. Run both checks to retry.':after&&showAfter?`Retest at ${after.viewport} px: ${after.opens?'menu opened':'menu stayed closed'}, ${after.linksResolve?'gallery link resolved':'link failed'}, ${after.closes?'menu closed after selection':'menu did not close'}.`:before&&showBefore?'Draft finding: the menu click did not open navigation.':'The verifier will compare the same interaction in both builds.');
 write('#verification-report',checkError?'The browser check did not respond.':`Draft: ${before?(pass(before)?'PASS':'FAIL — menu did not open'):'pending'}. Final: ${after?(pass(after)?`PASS — menu opened, gallery link resolved, and menu closed at ${after.viewport} px`:'FAIL — interaction check did not pass'):'pending'}.`);
}
$('#check-run').onclick=()=>{stop();manualCheck=true;void runChecks(true);};
$('#rerun').onclick=()=>void runChecks(true);

function drawState(){
 if(scene===2) $('.plan').style.opacity=String(.56+.44*Math.min(1,phase*1.9));
 if(scene===3){out('#lane-0',phase<.60?'Researching':'Brief ready');out('#lane-1',phase<.37?'Queued':'Scaffolding');out('#lane-2','Waiting on build');}
 if(scene===4){const step=phase<.20?0:phase<.48?1:phase<.73?2:3;write('#build-step',['01 / References → editorial structure','02 / Writing gallery, typography, and layout','03 / Preparing the responsive browser preview','04 / Draft ready at /portfolio · served by this site'][step]);if(step!==buildStage){buildStage=step;if(!manualBuild)loadCode('build',files[Math.max(0,step-1)]);}}
 if(scene===5&&!cursorOverride){const step=phase<.21?0:phase<.43?1:phase<.70?2:3;const a=[[.80,.83],[.10,.24],[.45,.24],[.91,.24]];const b=a[Math.min(3,step+1)],c=a[step];const t=Math.max(0,Math.min(1,(phase-[0,.21,.43,.70][step])*6));ghostPosition(c[0]+(b[0]-c[0])*t,c[1]+(b[1]-c[1])*t);ghostStep(step);if(step===1)addr.value='/portfolio'.slice(0,Math.floor(Math.max(0,(phase-.25)/.18)*10));}
 if(scene===6){out('#concurrent-0','Complete');out('#concurrent-1','Draft ready');out('#concurrent-2',phase<.3?'Sizing fixture':phase<.59?'Opening draft':'Checking menu');}
 if(scene===7)drawCheck();
 if(scene===9)world?.setPath(approval?[0,1,2,3]:phase>.75?[0,1,2,3]:phase>.49?[0,1,2]:phase>.22?[0,1]:[0]);
}
function enter(i:number){
 const prior=scene;scene=i;line=-2;voice.pause();voice.warm(i);voice.warm(i+1);ambient.cue(i);
 root.dataset.shot=String(i);write('#shot-current',num(i));
 shots.forEach((s,j)=>s.hidden=i!==j);
 chapters.forEach((a,j)=>j===i?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current'));
 if(prior===5){ghostEpoch++;cursorOverride=false;autoGhost=-1;}
 if(i===4){buildStage=-1;manualBuild=false;}
 if(i===7){manualCheck=false;void runChecks();}
 if(i===8){setFrame('handoff-frame',edition());void runChecks();}
 if(i!==9)world?.setPath([]);
}
function sync(){
 raf=0;const y=scrollY;
 let i=0;while(i+1<beats.length&&beats[i+1].offsetTop<=y+1)i++;
 const span=(beats[i+1]?.offsetTop??beats[i].offsetTop+beats[i].offsetHeight)-beats[i].offsetTop;
 const p=Math.min(1,Math.max(0,(y-beats[i].offsetTop)/Math.max(1,span)));
 const backwards=y<prevY-1;prevY=y;phase=p;
 if(i!==scene)enter(i);
 const list=story[i].lines;const n=findLast(list,s=>s[0]<=p+.004);
 // At chapter entry the first subtitle is already readable; audio still waits for its mark.
 const visible=Math.max(0,n);
 if(line!==visible&&list.length){line=visible;shots[i].querySelector('.speaker span')!.textContent=list[line][1];shots[i].querySelector('.line')!.textContent=list[line][2];}
 if(backwards)voice.pause();
 else if(n>=0){const seek=(p-list[n][0])*durations[i]/1000;if(playing||seek<manualSpeechTolerance)voice.play(i,n,playing?seek:0,playing);}
 const drift=i===0||i===10?p:Math.max(0,(p-.69)/.31),a=story[i].pose,b=story[i+1]?.pose??a;
 const t=drift*drift*(3-2*drift);lastPose=a+(b-a)*t;
 world?.setScroll(lastPose);
 drawState();root.style.setProperty('--progress',`${Math.min(100,(starts[i]+p*durations[i])/finish*100)}%`);
}
function queue(){if(!raf)raf=requestAnimationFrame(sync);}
for(const e of ['scroll','resize','pageshow'])addEventListener(e,queue,{passive:true});
function seek(ms:number){let i=findLast(starts,s=>s<=ms);i=Math.max(0,i);const ratio=Math.min(.999,(ms-starts[i])/durations[i]);const size=(beats[i+1]?.offsetTop??beats[i].offsetTop+beats[i].offsetHeight)-beats[i].offsetTop;scrollTo({top:Math.round(beats[i].offsetTop+size*ratio),behavior:'instant'});}
function stop(){playing=false;cancelAnimationFrame(playFrame);play.setAttribute('aria-pressed','false');play.textContent='▶ PLAY';voice.pause();}
function advance(now:number){if(!playing)return;if(lastInstant)elapsed+=Math.min(70,now-lastInstant);lastInstant=now;seek(Math.min(finish,elapsed));queue();if(elapsed>=finish){stop();return;}playFrame=requestAnimationFrame(advance);}
function start(reset=false){if(playing)stop();if(reset||scene===11){voice.reset();elapsed=0;seek(0);sync();}else elapsed=starts[Math.max(0,scene)]+phase*durations[Math.max(0,scene)];playing=true;lastInstant=0;play.setAttribute('aria-pressed','true');play.textContent='Ⅱ PAUSE';playFrame=requestAnimationFrame(advance);}
play.onclick=()=>playing?stop():start();
for(const e of ['wheel','touchstart'])addEventListener(e,()=>{if(playing)stop();},{passive:true});
addEventListener('keydown',e=>{if(playing&&['Escape','ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key)&&!(e.target===play&&e.key===' '))stop();});
addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('a[href^="#"]'))stop();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();cancelAnimationFrame(visual);}else if(voice.enabled)visual=requestAnimationFrame(wave);});
const menu=$('#index'),toggle=$<HTMLButtonElement>('#index-toggle');
function toggleIndex(on:boolean){menu.hidden=!on;toggle.setAttribute('aria-expanded',String(on));}
toggle.onclick=()=>toggleIndex(menu.hasAttribute('hidden'));
chapters.forEach(a=>a.onclick=()=>{toggleIndex(false);toggle.focus({preventScroll:true});});
$('#replay').onclick=()=>{toggleIndex(false);start(true);};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggleIndex(false);toggle.focus();}});
function wave(){if(!voice.enabled||document.hidden)return;const values=voice.meter();shots[scene]?.querySelectorAll<HTMLElement>('.meter i').forEach((b,i)=>b.style.setProperty('--amp',String(.12+values[i]*.88)));world?.setVoice(story[scene]?.lines[line]?.[1]==='Thozha'?Math.max(...values):0);visual=requestAnimationFrame(wave);}
function setVolume(){voice.volume(volume);ambient.setVolume(volume*.54);}
 sound.onclick=async()=>{if(voice.enabled){voice.mute();ambient.setEnabled(false);cancelAnimationFrame(visual);world?.setVoice(0);sound.setAttribute('aria-pressed','false');write('#sound-label','SOUND OFF');return;}
 try{sound.disabled=true;await Promise.all([voice.enable(),ambient.enable()]);setVolume();sound.setAttribute('aria-pressed','true');write('#sound-label','SOUND ON');voice.warm(scene);voice.warm(scene+1);const n=findLast(story[scene]?.lines??[],l=>l[0]<=phase);if(n>=0)voice.play(scene,n,0,true);else if(scene===0)voice.play(0,0);visual=requestAnimationFrame(wave);}catch{voice.mute();ambient.setEnabled(false);write('#sound-label','SOUND UNAVAILABLE');}finally{sound.disabled=false;}};
$('#volume').oninput=e=>{volume=+(e.target as HTMLInputElement).value;setVolume();};
async function graphics(){
 const key=++ticket;world?.dispose();world=undefined;root.classList.remove('live','graphics-fallback');
 const off=still||motion.matches;root.classList.toggle('still',off);$('#graphics').setAttribute('aria-pressed',String(off));
 const fallback=()=>{root.classList.remove('live');root.classList.add('graphics-fallback');write('#graphics-status',' / STILLS');};
 if(off){fallback();return;}
 try{const {createWorld}=await import('./world');if(key!==ticket)return;
 const g=await createWorld($<HTMLCanvasElement>('#world'),()=>{if(key===ticket){world=undefined;fallback();}});
 if(key!==ticket){g.dispose();return;}world=g;g.setScroll(lastPose);g.setAgent(agent);g.start();drawState();root.classList.add('live');write('#graphics-status','');
 }catch{if(key===ticket)fallback();}
}
$('#graphics').onclick=()=>{still=!still;void graphics();};motion.addEventListener('change',()=>void graphics());sync();void graphics();
