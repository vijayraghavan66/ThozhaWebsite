import './film.css';
import './v5-stage.css';
import {story,agents,workflow,project,capabilities,source,reel} from './story';
import {Atmosphere} from './audio';
import {Voice} from './voice';
import {edition,files,verify,getFile,highlight,type Result} from './workbench';
import type {World} from './world';
import {GestureNav} from './gesture';

const N=story.length;
const T=(p:number,a:number,b:number)=>Math.min(1,Math.max(0,(p-a)/(b-a)));
const findLast=<V>(a:readonly V[],f:(v:V)=>boolean)=>{for(let j=a.length-1;j>=0;j--)if(f(a[j]))return j;return -1;};
const num=(n:number)=>String(n).padStart(2,'0');
const id=(i:number)=>`scene-${num(i)}`;
const btn=(label:string,key:string,extra='')=>`<button type="button" id="${key}" ${extra}>${label}</button>`;
const frame=(key:string,title='Field Notes portfolio preview')=>`<iframe id="${key}" title="${title}" sandbox="allow-scripts" src="about:blank" tabindex="-1"></iframe>`;
const download='<a class="link" href="/field-notes.zip" download>Download ZIP</a>';
const tabs=(scope:string)=>`<div class="tabs" role="group" aria-label="Project files">${files.map((f,i)=>`<button type="button" data-file="${f}" data-editor="${scope}" aria-pressed="${i===0}">${f}</button>`).join('')}</div>`;

/** Each scene owns a distinct layout. No headlines: the frame, the dialogue, then optional detail. */
const moments:Record<number,string>={
 0:`<div class="title-card"><p class="mark-text">Thozha</p><p class="eyebrow">Beyond the screen</p><p class="hint">Move through the stream</p><a class="begin" href="#${id(1)}">Begin</a></div>`,
 2:`<div class="minds" aria-label="Two systems"><p class="mind mind-a"><b>Gemini Live</b>conversation</p><p class="mind mind-b"><b>GPT · Codex</b>reasoning and execution</p></div>`,
 3:`<div class="agents">${agents.map((a,i)=>`<button type="button" class="agent" data-agent="${i}" style="--i:${i}" aria-pressed="${i===0}"><span>${num(i+1)}</span>${a[0]}</button>`).join('')}</div><p class="agent-role" id="role" aria-live="polite">${agents[0][1]}</p><p class="reel" aria-hidden="true">${reel.map((r,i)=>`<span data-reel="${i}">${r}</span>`).join('')}</p>`,
 4:`<div class="lanes" aria-label="Background work"><p class="lane"><i></i>Research <output id="concurrent-0">Complete</output></p><p class="lane"><i></i>Build <output id="concurrent-1">Writing</output></p><p class="lane live"><i></i>Verify <output id="concurrent-2">Waiting</output></p><p class="lane-note">Drag the agents. The work keeps going.</p></div>`,
 5:`<div class="screen" id="remote"><div class="screen-bar"><span class="dots"><i></i><i></i><i></i></span><form id="remote-form" class="address"><button type="button" id="open-browser">Browser</button><input id="address" aria-label="Fictional browser address" placeholder="address" autocomplete="off" disabled><button id="open-address" disabled>Go</button></form><span class="tag">Fictional desktop</span></div><div class="screen-view"><div id="remote-view" hidden>${frame('ghost-frame')}</div><p class="screen-empty">Desktop</p></div><span class="ghost" aria-hidden="true"><svg viewBox="0 0 20 24"><path d="M2 2l15 11-7 1-3 7z" fill="#f2f2f4" stroke="#0a0a0b" stroke-width="1.2"/></svg></span><div class="screen-foot"><output id="remote-status">Thozha proposes: open the result in the browser.</output>${btn('Allow','allow')}${btn('Replay','replay-cursor')}</div></div>`,
 6:`<div class="reveal"><div class="reveal-frame">${frame('handoff-frame')}</div><div class="reveal-meta"><p><b>Field Notes</b> sample site · <output id="verified-badge">checking…</output></p><div class="row">${btn('Open','show-site')}${btn('Files','show-code')}${btn('Verification','show-check')}${download}</div></div></div>`,
 7:`<div class="learn"><p class="learn-head">Proposed workflow · draft</p><ol class="steps">${workflow.map((s,i)=>`<li><button type="button" data-step="${i}">${s}</button></li>`).join('')}</ol><div class="row">${btn('Approve draft','approve')}${btn('Reset','unapprove')}</div><output id="approval" aria-live="polite"></output><p class="status-note">Thozha’s Teach Mode has draft and owner-review support; device acceptance is pending. Nothing here is saved.</p></div>`,
 8:`<div class="finale"><p class="tagline">Beyond the screen.</p><nav class="row" aria-label="Project"><a class="link" href="${project}/tree/thozha-3.0">Thozha ↗</a><a class="link" href="${capabilities}">Capabilities ↗</a><a class="link" href="${source}">Website source ↗</a><a class="link" href="#${id(6)}">Demonstrations</a></nav><footer>A personal project. Browser-only film; it does not connect to the assistant, your microphone or your desktop.</footer></div>`,
};
const $=<T extends HTMLElement=HTMLElement>(q:string)=>document.querySelector<T>(q)!;
const all=<T extends HTMLElement=HTMLElement>(q:string)=>[...document.querySelectorAll<T>(q)];
$('#app').innerHTML=`
<div class="world" aria-hidden="true"><div class="poster"></div><canvas id="world"></canvas><div class="veil"></div></div>
<div class="loader" id="loader" role="status"><span class="loader-mark">Thozha</span><span class="loader-bar"><i id="load-bar"></i></span><span id="load-label">Preparing</span>${btn('Continue without 3D','skip-3d')}</div>
<header class="top"><a class="brand" href="#${id(0)}" aria-label="Thozha, back to beginning">Thozha</a><p class="where"><span id="shot-current">00</span><span id="shot-name">${story[0].name}</span></p>
<div class="tools">${btn('Play','play','aria-pressed="false"')}${btn('<span id="sound-label">Sound off</span>','sound','aria-pressed="false"')}${btn('Scenes','index-toggle','aria-expanded="false" aria-controls="index"')}</div></header>
<div class="index" id="index" hidden><nav aria-label="Scenes">${story.map((s,i)=>`<a href="#${id(i)}"><span>${num(i)}</span>${s.name}<em>${s.shot}</em></a>`).join('')}</nav>
<div class="prefs"><label>Volume <input id="volume" type="range" min="0" max="1" step="0.05" value="0.6"></label>${btn('Still mode','graphics','aria-pressed="false"')}${btn('Transcript','transcript')}${btn('Replay film','replay')}${btn('Free scroll','free-scroll','aria-pressed="false"')}</div></div>
<main id="film"><h1 class="sr">Thozha — Beyond the Screen, an interactive film</h1>
<div class="beats">${story.map((s,i)=>`<section class="beat" id="${id(i)}" aria-label="Scene ${num(i)}: ${s.name}"><h2 class="sr">${s.name}</h2>${s.lines.map(l=>`<p class="sr">${l[1]}: ${l[2]}</p>`).join('')}</section>`).join('')}</div>
<div class="stage">${story.map((_,i)=>`<div class="moment" data-scene="${i}" ${i?'hidden':''}>${moments[i]??''}</div>`).join('')}</div>
<div class="subtitle" aria-hidden="true"><span class="who"></span><span class="wave">${'<i></i>'.repeat(9)}</span><p class="said"></p></div>
<p class="demo-flag"><span>Demonstration</span> Browser only · not connected to an assistant</p>
</main>
<div class="progress"><i></i></div>
<dialog id="artifact" aria-labelledby="artifact-title"><form method="dialog"><button aria-label="Close dialog">Close</button></form><h2 id="artifact-title"></h2>
<div class="view" id="artifact-site" hidden>${frame('artifact-frame')}<div class="row"><a class="link" href="/portfolio/index.html" target="_blank" rel="noopener">Open in new tab ↗</a>${download}</div></div>
<div class="view" id="artifact-files" hidden>${tabs('code')}<pre class="editor" id="code" tabindex="0" aria-label="File contents"></pre><div class="row">${download}</div></div>
<div class="view" id="artifact-verification" hidden><p>Real DOM checks against the two browser-only revisions of the sample. No model or desktop agent is running.</p><output id="verification-report" aria-live="polite"></output><div class="row">${btn('Rerun verification','rerun')}</div></div>
<div class="view" id="artifact-transcript" hidden><ol>${story.map(s=>`<li><strong>${s.name}</strong>${s.lines.map(l=>`<p>${l[1]}: ${l[2]}</p>`).join('')}</li>`).join('')}</ol></div></dialog>`;

const moments$=all('.moment'),beats=all('.beat'),chapters=all<HTMLAnchorElement>('#index nav a');
const root=document.documentElement,motion=matchMedia('(prefers-reduced-motion: reduce)');
const voice=new Voice(),ambient=new Atmosphere();
let world:World|undefined,ticket=0,still=new URLSearchParams(location.search).get('graphics')==='off';
let scene=-1,line=-2,playing=false,raf=0,playFrame=0,prevY=scrollY,phase=0,wavef=0,lastInstant=0,elapsed=0,cursorOverride=false,autoGhost=-1,ghostEpoch=0;
let allowed=false,volume=.6,approved=false,agent=0,manualCheck=false,results:[Result|null,Result|null]|null=null,checkPromise:Promise<void>|null=null,checkError=false;
const durations=story.map(s=>s.duration),starts=durations.map((_,i)=>durations.slice(0,i).reduce((a,b)=>a+b,0)),finish=starts.at(-1)!+durations.at(-1)!;
const play=$<HTMLButtonElement>('#play'),sound=$<HTMLButtonElement>('#sound'),dialog=$<HTMLDialogElement>('#artifact');
const write=(q:string,t:string)=>{const e=$(q);if(e.textContent!==t)e.textContent=t;};
const editor=new Map<string,string>();
function loadCode(scope:string,file:typeof files[number]){editor.set(scope,file);const t=$(`#${scope}`);all(`[data-editor="${scope}"]`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.file===file)));
 t.textContent='Opening…';void getFile(file).then(s=>{if(editor.get(scope)===file){t.innerHTML=highlight(s);t.scrollTop=0;}}).catch(()=>{if(editor.get(scope)===file)t.textContent='Source unavailable.';});}
all<HTMLButtonElement>('[data-file]').forEach(b=>b.onclick=()=>{loadCode(b.dataset.editor!,b.dataset.file as typeof files[number]);});
function setFrame(key:string,src:string){const f=$<HTMLIFrameElement>(`#${key}`);if(f.getAttribute('src')!==src)f.src=src;}
function show(kind:string,title:string){stop();toggleIndex(false);write('#artifact-title',title);all('.view').forEach(n=>n.hidden=n.id!==`artifact-${kind}`);if(!dialog.open)dialog.showModal();}
$('#show-site').onclick=()=>{setFrame('artifact-frame',edition());show('site','Field Notes');};
$('#show-code').onclick=()=>{loadCode('code','index.html');show('files','Project files');};
$('#show-check').onclick=()=>{show('verification','Verification');void runChecks();};
$('#transcript').onclick=()=>show('transcript','Transcript');
dialog.addEventListener('close',()=>setFrame('artifact-frame','about:blank'));

function chooseAgent(i:number){if(!agents[i])return;agent=i;all('[data-agent]').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));write('#role',agents[i][1]);world?.setAgent(i);}
all('[data-agent]').forEach((b,i)=>b.onclick=()=>chooseAgent(i));
addEventListener('world-agent',e=>chooseAgent((e as CustomEvent<number>).detail));
// Teach: the visitor walks the workflow node by node (buttons or the 3D rings), then approves.
let walked=0;
function walk(n:number){walked=Math.max(walked,Math.min(workflow.length,n));all('[data-step]').forEach((b,i)=>b.classList.toggle('done',i<walked));world?.setPath(Math.max(0,walked-1));drawApproval();}
all<HTMLButtonElement>('[data-step]').forEach((b,i)=>b.onclick=()=>{if(i<=walked)walk(i+1);});
addEventListener('world-node',e=>{const i=(e as CustomEvent<number>).detail;if(i<=walked)walk(i+1);});
function drawApproval(){write('#approval',approved?'Draft approved for this demo. Nothing was saved.':walked<workflow.length?`Review each step (${walked}/${workflow.length}), then approve.`:'Ready for owner approval.');$<HTMLButtonElement>('#approve').disabled=walked<workflow.length&&!approved;}
$('#approve').onclick=()=>{approved=true;walk(workflow.length);world?.pulse();drawApproval();};
$('#unapprove').onclick=()=>{approved=false;walked=0;walk(0);};

// HeyClicky desktop study.
const addr=$<HTMLInputElement>('#address'),browser=$<HTMLButtonElement>('#open-browser'),go=$<HTMLButtonElement>('#open-address'),remote=$('#remote'),remoteView=$('#remote-view');
const resetDesk=()=>{addr.disabled=go.disabled=true;addr.value='';remoteView.hidden=true;remote.classList.remove('open');setFrame('ghost-frame','about:blank');if(autoGhost!==-2){allowed=false;drawAllow();}write('#remote-status',allowed?'Allowed.':'Thozha proposes: open the result in the browser.');};
function browserOn(){addr.disabled=go.disabled=false;remote.classList.add('open');write('#remote-status','Browser opened.');}
function visit(){if(!/^\/?portfolio(?:\/index\.html)?\/?$/i.test(addr.value.trim())){write('#remote-status','Use the sample path: /portfolio');return;}remoteView.hidden=false;setFrame('ghost-frame',edition());write('#remote-status','Opened in the fictional browser. Nothing on your computer was touched.');world?.pulse();}
browser.onclick=()=>{if(autoGhost!==-2){cursorOverride=true;ghostEpoch++;}browserOn();};
addr.oninput=()=>{cursorOverride=true;ghostEpoch++;};
$('#remote-form').onsubmit=e=>{e.preventDefault();if(autoGhost!==-2){cursorOverride=true;ghostEpoch++;}visit();};
function ghostStep(step:number){if(step===autoGhost)return;const prev=autoGhost;autoGhost=-2;
 if(step<prev||prev<0)resetDesk();
 if(step>=1&&addr.disabled)browser.click();
 if(step>=2&&addr.value!=='/portfolio'){addr.value='/portfolio';}
 if(step<3){remoteView.hidden=true;setFrame('ghost-frame','about:blank');}
 if(step>=3&&remoteView.hidden)go.click();
 autoGhost=step;}
const delay=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
const ghostAt=(x:number,y:number)=>{remote.style.setProperty('--gx',`${x*100}%`);remote.style.setProperty('--gy',`${y*100}%`);};
function drawAllow(){const b=$<HTMLButtonElement>('#allow');b.disabled=allowed;b.textContent=allowed?'Allowed':'Allow';if(allowed&&autoGhost<1)write('#remote-status','Allowed. Opening the browser…');}
$('#allow').onclick=async()=>{stop();allowed=true;drawAllow();cursorOverride=true;const token=++ghostEpoch;autoGhost=-1;ghostStep(0);
 for(let j=1;j<=3;j++){ghostAt([.07,.45,.62][j-1],.06);await delay(motion.matches?0:600);if(token!==ghostEpoch||scene!==5)return;ghostStep(j);}};
$('#replay-cursor').onclick=async()=>{stop();allowed=true;drawAllow();cursorOverride=true;const token=++ghostEpoch;autoGhost=-1;ghostStep(0);
 for(let j=1;j<=3;j++){ghostAt([.07,.45,.62][j-1],.06);await delay(motion.matches?0:600);if(token!==ghostEpoch||scene!==5)return;ghostStep(j);}};

// Verification: the same DOM interaction against draft and fixed builds.
function runChecks(refresh=false){if(checkPromise)return checkPromise;if(results&&!refresh)return Promise.resolve();checkError=false;results=null;drawCheck();
 checkPromise=verify(false).then(async before=>{results=[before,null];drawCheck();const after=await verify(true);results=[before,after];}).catch(()=>{checkError=true;}).finally(()=>{checkPromise=null;drawCheck();});return checkPromise;}
const pass=(r:Result|null|undefined)=>!!(r?.opens&&r.linksResolve&&r.closes);
function out(q:string,v:string){write(q,v);$(q).classList.toggle('bad',v==='FAIL');$(q).classList.toggle('good',v==='PASS');}
function drawCheck(){const [b,a]=results??[null,null];
 write('#verified-badge',checkError?'check unavailable':a?(pass(a)&&!pass(b)?'verified in your browser':'check failed'):'checking…');
 write('#verification-report',checkError?'The browser check did not respond.':`Draft revision: ${b?(pass(b)?'PASS':'FAIL — menu did not open'):'pending'}. Fixed revision: ${a?(pass(a)?`PASS — menu opened, gallery link resolved, and menu closed at ${a.viewport} px`:'FAIL'):'pending'}.`);}
$('#rerun').onclick=()=>void runChecks(true);

function drawState(){
 if(scene===3)all('[data-reel]').forEach((r,i)=>r.classList.toggle('on',Math.min(reel.length-1,Math.floor(phase*reel.length))===i));
 if(scene===5&&!cursorOverride){const s=phase<.3?0:phase<.5?1:phase<.72?2:3;const a=[[.8,.85],[.07,.06],[.45,.06],[.62,.06]];const from=a[s],to=a[Math.min(3,s+1)];const t=Math.max(0,Math.min(1,(phase-[0,.3,.5,.72][s])*6));
  ghostAt(from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t);if(s>0&&!allowed){allowed=true;drawAllow();}ghostStep(s);if(s===2)addr.value='/portfolio'.slice(0,Math.ceil(Math.min(1,(phase-.5)/.15)*10));}
 if(scene===4){out('#concurrent-1',phase<.5?'Writing':'Draft ready');out('#concurrent-2',phase<.4?'Waiting':phase<.75?'Checking':'Passed');}
 if(scene===6)$('.reveal').style.setProperty('--open',String(Math.min(1,Math.max(0,(phase-.05)/.35))));
}
function enter(i:number){
 const prior=scene;scene=i;line=-2;voice.pause();voice.warm(i);voice.warm(i+1);ambient.cue(i);
 root.dataset.shot=String(i);write('#shot-current',num(i));write('#shot-name',story[i].name);
 moments$.forEach((m,j)=>m.hidden=i!==j);
 chapters.forEach((a,j)=>j===i?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current'));
 if(prior===5||i===5){ghostEpoch++;cursorOverride=false;autoGhost=-1;resetDesk();}
 setFrame('handoff-frame',i===6?edition():'about:blank');if(i===6)void runChecks();
 if(i!==7)world?.setPath(0);else walk(walked);
 const subtitle=$('.subtitle');subtitle.classList.remove('on');
}
function sync(){
 raf=0;const y=scrollY;let i=0;while(i+1<beats.length&&beats[i+1].offsetTop<=y+1)i++;
 const span=(beats[i+1]?.offsetTop??beats[i].offsetTop+beats[i].offsetHeight-innerHeight)-beats[i].offsetTop;
 const p=Math.min(1,Math.max(0,(y-beats[i].offsetTop)/Math.max(1,span)));const back=y<prevY-1;prevY=y;phase=p;
 if(i!==scene)enter(i);
 const list=story[i].lines,n=findLast(list,s=>s[0]<=p+.004),sub=$('.subtitle');
 if(n<0){sub.classList.remove('on');line=-1;}
 else if(line!==n){line=n;sub.querySelector('.who')!.textContent=list[n][1];sub.querySelector('.said')!.textContent=list[n][2];sub.dataset.who=list[n][1];sub.classList.remove('on');void sub.offsetWidth;sub.classList.add('on');}
 if(back)voice.pause();else if(n>=0){const seek=(p-list[n][0])*durations[i]/1000;if(playing||seek<1.05)voice.play(i,n,playing?seek:0,playing);}
 // Scenes hold their shot, then hand over to the next keyframe in the last 30%.
 const v=i===N-1?i+T(p,.3,.85):i+T(p,.7,1);world?.setScroll(v,i===0?.04+T(p,.08,.62)*.96:1);root.style.setProperty('--phase',p.toFixed(3));
 drawState();root.style.setProperty('--progress',`${Math.min(100,(starts[i]+p*durations[i])/finish*100)}%`);
}
const queue=()=>{if(!raf)raf=requestAnimationFrame(sync);};
for(const e of ['scroll','resize','pageshow'])addEventListener(e,queue,{passive:true});
function seek(ms:number){const i=Math.max(0,findLast(starts,s=>s<=ms)),r=Math.min(.999,(ms-starts[i])/durations[i]);const size=(beats[i+1]?.offsetTop??beats[i].offsetTop+beats[i].offsetHeight-innerHeight)-beats[i].offsetTop;scrollTo({top:Math.round(beats[i].offsetTop+size*r),behavior:'instant'});}
function stop(){if(!playing)return;playing=false;cancelAnimationFrame(playFrame);play.setAttribute('aria-pressed','false');play.textContent='Play';voice.pause();}
function advance(now:number){if(!playing)return;if(lastInstant)elapsed+=Math.min(70,now-lastInstant);lastInstant=now;seek(Math.min(finish,elapsed));queue();if(elapsed>=finish){stop();return;}playFrame=requestAnimationFrame(advance);}
function start(reset=false){stop();if(reset||scene===N-1){voice.reset();elapsed=0;seek(0);sync();}else elapsed=starts[Math.max(0,scene)]+phase*durations[Math.max(0,scene)];playing=true;lastInstant=0;play.setAttribute('aria-pressed','true');play.textContent='Pause';playFrame=requestAnimationFrame(advance);}
play.onclick=()=>playing?stop():start();
for(const e of ['wheel','touchstart'])addEventListener(e,()=>stop(),{passive:true});
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)||(e.key===' '&&e.target===document.body))stop();});
addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('a[href^="#"]'))stop();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();cancelAnimationFrame(wavef);}else if(voice.enabled)wavef=requestAnimationFrame(wave);});
// ── Gesture-directed navigation: one deliberate gesture = one authored beat ──
const finishAt=()=>starts[N-1]+durations[N-1];
const stops:number[]=[];story.forEach((a,i)=>{stops.push(starts[i]+(i?.04:0)*a.duration);a.lines.forEach(l=>{const at=Math.min(.66,l[0]+.2);if(at>.1)stops.push(starts[i]+at*a.duration);});});
stops.push(finishAt()-60);stops.sort((a,b)=>a-b);
const position=()=>scene<0?0:starts[scene]+phase*durations[scene];
const nav=new GestureNav({stops,position,seek:ms=>{seek(ms);sync();},interrupt:()=>stop(),
 onStep:(i,d)=>{root.dataset.nav=d>0?'fwd':'back';root.style.setProperty('--nav-kick','1');requestAnimationFrame(()=>root.style.setProperty('--nav-kick','0'));ambient.tick(d);}});
(window as any).thozhaNav=nav;
const freeScroll=$<HTMLButtonElement>('#free-scroll');
const navOn=()=>nav.enabled&&!motion.matches&&!still;
freeScroll.onclick=()=>{nav.enabled=!nav.enabled;freeScroll.setAttribute('aria-pressed',String(!nav.enabled));root.classList.toggle('free',!nav.enabled);};
const inPanel=(t:EventTarget|null)=>t instanceof Element&&!!t.closest('dialog,.editor,iframe,input,textarea,select,.index');
addEventListener('wheel',e=>{if(!navOn()||e.ctrlKey||inPanel(e.target))return;if(nav.wheel(e.deltaY,e.deltaMode))e.preventDefault();},{passive:false});
let ty=0,tt=0;
addEventListener('touchstart',e=>{ty=e.touches[0].clientY;tt=performance.now();},{passive:true});
addEventListener('touchmove',e=>{if(navOn()&&e.touches.length===1&&!inPanel(e.target))e.preventDefault();},{passive:false});
addEventListener('touchend',e=>{if(!navOn()||inPanel(e.target))return;const dy=ty-(e.changedTouches[0]?.clientY??ty);if(Math.abs(dy)>42&&performance.now()-tt<900)nav.step(dy>0?1:-1);},{passive:true});
addEventListener('keydown',e=>{if(!navOn()||inPanel(e.target)||e.metaKey||e.ctrlKey||e.altKey)return;const t=e.target as Element;if(t instanceof HTMLElement&&t!==document.body&&t.tagName!=='MAIN')return;
 const k=e.key;if(k==='ArrowDown'||k==='PageDown'||(k===' '&&!e.shiftKey)){e.preventDefault();nav.step(1);}else if(k==='ArrowUp'||k==='PageUp'||(k===' '&&e.shiftKey)){e.preventDefault();nav.step(-1);}
 else if(k==='Home'){e.preventDefault();nav.goto(0);}else if(k==='End'){e.preventDefault();nav.goto(stops.length-1);}});
let settle=0;addEventListener('scroll',()=>{if(nav.transitioning||playing)return;clearTimeout(settle);settle=window.setTimeout(()=>nav.resync(),120);},{passive:true});
const menu=$('#index'),toggle=$<HTMLButtonElement>('#index-toggle');
function toggleIndex(on:boolean){menu.hidden=!on;toggle.setAttribute('aria-expanded',String(on));}
toggle.onclick=()=>toggleIndex(menu.hasAttribute("hidden"));
chapters.forEach(a=>a.onclick=()=>{toggleIndex(false);toggle.focus({preventScroll:true});});
$('#replay').onclick=()=>{toggleIndex(false);start(true);};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggleIndex(false);toggle.focus();}});
function wave(){if(!voice.enabled||document.hidden)return;const vals=voice.meter();all('.subtitle .wave i').forEach((b,i)=>b.style.setProperty('--amp',String(.1+(vals[i%8]??0)*.9)));
 world?.setVoice(story[scene]?.lines[line]?.[1]==='Thozha'?voice.envelope():0);wavef=requestAnimationFrame(wave);}
const setVolume=()=>{voice.volume(volume);ambient.setVolume(volume*.5);};
sound.onclick=async()=>{if(voice.enabled){voice.mute();ambient.setEnabled(false);cancelAnimationFrame(wavef);world?.setVoice(0);sound.setAttribute('aria-pressed','false');write('#sound-label','Sound off');return;}
 try{sound.disabled=true;await Promise.all([voice.enable(),ambient.enable()]);setVolume();sound.setAttribute('aria-pressed','true');write('#sound-label','Sound on');voice.warm(scene);voice.warm(scene+1);
  const n=findLast(story[scene]?.lines??[],l=>l[0]<=phase);if(n>=0)voice.play(scene,n,0,true);wavef=requestAnimationFrame(wave);}
 catch{voice.mute();ambient.setEnabled(false);write('#sound-label','Sound unavailable');}finally{sound.disabled=false;}};
$<HTMLInputElement>('#volume').oninput=e=>{volume=+(e.target as HTMLInputElement).value;setVolume();};
const loader=$('#loader');const hideLoader=()=>loader.classList.add('done');
$('#skip-3d').onclick=()=>{still=true;hideLoader();void graphics();};
async function graphics(){
 const key=++ticket;world?.dispose();world=undefined;root.classList.remove('live','graphics-fallback');
 const off=still||motion.matches;root.classList.toggle('still',off);$('#graphics').setAttribute('aria-pressed',String(off));
 const fallback=()=>{root.classList.remove('live');root.classList.add('graphics-fallback');hideLoader();};
 if(off){fallback();return;}
 const slow=setTimeout(()=>{if(key===ticket&&!world)write('#load-label','Still loading — you can continue without 3D');},6000);
 try{const {createWorld}=await import('./world');if(key!==ticket)return;
  const g=await createWorld($<HTMLCanvasElement>('#world'),()=>{if(key===ticket){world=undefined;fallback();}},n=>{$('#load-bar').style.width=`${Math.round(n*100)}%`;write('#load-label',`Loading figure ${Math.round(n*100)}%`);});
  if(key!==ticket){g.dispose();return;}world=g;sync();g.setAgent(agent);g.start();root.classList.add('live');hideLoader();
 }catch{if(key===ticket)fallback();}finally{clearTimeout(slow);}
}
$('#graphics').onclick=()=>{still=!still;void graphics();};motion.addEventListener('change',()=>void graphics());
drawApproval();sync();void graphics();
