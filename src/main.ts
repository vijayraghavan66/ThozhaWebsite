import './style.css';
import {chapters, agents, source, branch, matrix} from './content';
import { Atmosphere } from './audio';
import type { World } from './world';
const num=(i:number)=>String(i).padStart(2,'0');
const id=(i:number)=>`chapter-${num(i)}`;
const mark='<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 2 30 10v12L16 30 2 22V10Z M9 12h14m-7 0v11" stroke="currentColor" stroke-width="1.2"/></svg>';
const arrow='<span aria-hidden="true">↗</span>';
const action=`<div class="console" aria-label="Desktop action demonstration"><div class="console-head"><span>◇ &nbsp; APERTURE / SANDBOX</span><span>SIMULATION</span></div><div class="console-body"><button class="aperture" type="button" aria-pressed="false" aria-label="Toggle simulated aperture"><i></i><span>APERTURE CLOSED</span></button><span class="ghost" aria-hidden="true">➤</span></div><div class="console-foot"><button class="outline" id="simulate">Run demo <span aria-hidden="true">↗</span></button><output aria-live="polite" id="result">Ready for input.</output></div></div>`;
const teach=`<div class="teach" aria-label="Teach Mode concept"><div class="console-head"><span>◇ &nbsp; PATH STUDY</span><span>CONCEPT</span></div><div class="teach-nodes">${['Observe','Connect','Review','Repeat'].map((n,i)=>`<button data-node="${i}" aria-pressed="false"><span>${num(i+1)}</span>${n}</button>`).join('')}</div><div class="console-foot"><button class="outline" id="reset-path">Reset path</button><output id="path-result" aria-live="polite">Connect any two steps.</output></div></div>`;
const index=chapters.map((c,i)=>`<a href="#${id(i)}"><span>${num(i)}</span>${c.name}</a>`).join('');
(document.querySelector('#app') as HTMLElement).innerHTML=`
<div class="world" aria-hidden="true"><div class="atmosphere"></div><div class="reticle"><i></i><i></i><i></i><i></i><span></span></div><div class="poster"></div><canvas id="world"></canvas><div class="shade"></div></div>
<header class="header"><a class="brand" href="#chapter-00" aria-label="Thozha, back to beginning">${mark}<span>THOZHA</span></a><span class="header-center"><i></i> THE AWAKENING / AN INTERACTIVE FILM</span><div class="tools"><button id="play" type="button" aria-pressed="false">▶ PLAY</button><button id="sound" type="button" aria-pressed="false"><span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span id="sound-label">SOUND OFF</span></button><button id="index-toggle" type="button" aria-expanded="false" aria-controls="index"><span>INDEX</span><span aria-hidden="true">☰</span></button></div></header>
<div class="index" id="index" hidden><nav aria-label="Chapter index">${index}</nav><div class="preferences"><label>Sound level <input id="volume" type="range" min="0" max="1" step="0.05" value="0.45"/></label><button id="graphics" class="outline" aria-pressed="false">Still mode</button></div></div>
<aside class="rail" aria-label="Chapters"><span class="rail-title">CHAPTERS</span><nav>${chapters.map((c,i)=>`<a aria-label="${num(i)} ${c.name}" href="#${id(i)}"><span>${num(i)}</span><i></i></a>`).join('')}</nav><span class="rail-end">09</span></aside>
<main id="film">${chapters.map((c,i)=>{
 const label=`<div class="chapter-label"><i></i><span>${i===0?'PROLOGUE':i===8?'FINALE':`ACT ${num(i)}`} <b>/</b> ${c.name.toUpperCase()}</span></div>`;
 if(i===0)return `<section class="scene hero" id="${id(i)}" aria-labelledby="title-${i}"><div class="content">${label}<div class="hero-tag">THE AWAKENING</div><h1 id="title-${i}">THOZHA<span>.</span></h1><p class="hero-line">${c.desc}</p><p class="hero-note">${c.note}</p><a class="primary" href="#chapter-01">Begin the experience <span aria-hidden="true">↓</span></a></div><div class="figure-label"><b>FIG. 00</b><span>CHAMBER ONE / THOZHA</span></div></section>`;
 const extras=i===4?`<div class="agent-list" aria-label="Agents">${agents.map((a,j)=>`<button data-agent="${j}" aria-pressed="${!j}"><span>${num(j+1)}</span>${a[0]}</button>`).join('')}</div><output id="agent-description" aria-live="polite">${agents[0][1]}</output>`:i===5?action:i===6?teach:i===8?`<p class="closing-note">${c.note}</p><div class="links"><a class="primary" href="${branch}">Explore the technology ${arrow}</a><a href="${matrix}">Capability matrix ${arrow}</a><a href="${source}">View source ${arrow}</a></div>`:'';
 return `<section class="scene ${i===8?'identity':''}" id="${id(i)}" aria-labelledby="title-${i}"><div class="content">${label}<h2 id="title-${i}">${c.title.replaceAll('\n','<br>')}${i===8?'<span>.</span>':''}</h2><p class="description">${c.desc}</p>${extras}${i===8?'':`<p class="scene-note">${c.note}</p>`}</div><div class="figure-label"><b>FIG. ${num(i)}</b><span>${c.tag}</span></div></section>`;
 }).join('')}</main>
<div class="hud"><div class="hud-left"><span class="live-dot"></span><span id="status">INITIALIZING</span></div><span class="scroll-hint"><i></i> SCROLL TO DIRECT</span><div class="hud-right"><b id="chapter-current">00</b><span> / 08</span></div><div class="track"><i></i></div></div>
<footer><span>THOZHA &nbsp; / &nbsp; A PERSONAL PROJECT</span><a href="#chapter-00">Back to the beginning ↑</a></footer>`;
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
const sections=[...document.querySelectorAll<HTMLElement>('.scene')];
const rail=[...document.querySelectorAll('.rail a')];
const sound=new Atmosphere();sound.setVolume(.45);
let listening=false, chapter=-1, world:World|undefined, timeline=0, frame=0, loadEpoch=0;
let selectedAgent=0;
const path:number[]=[];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let still=new URLSearchParams(location.search).get('graphics')==='off';
function selectChapter(i:number){
 if(chapter===i)return; chapter=i;document.documentElement.dataset.chapter=num(i);
 sections.forEach((el,j)=>el.classList.toggle('active',i===j));
 rail.forEach((a,j)=>j===i?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current'));
 $('#chapter-current').textContent=num(i);sound.cue(i);
}
function sync(){
 frame=0;const y=scrollY;
 let i=0;while(i+1<sections.length&&sections[i+1].offsetTop<=y)i++;
 const current=sections[i];const full=sections[i+1]?.offsetTop ?? current.offsetTop+current.offsetHeight;
 timeline=Math.min(8,Math.max(0,i+(y-current.offsetTop)/Math.max(1,full-current.offsetTop)));
 world?.setScroll(timeline);
 selectChapter(Math.round(Math.min(8,timeline)));
 document.documentElement.style.setProperty('--progress',`${Math.max(0,Math.min(100,(scrollY/(document.documentElement.scrollHeight-innerHeight))*100))}%`);
}
function requestSync(){if(!frame)frame=requestAnimationFrame(sync);}
addEventListener('scroll',requestSync,{passive:true}); addEventListener('resize',requestSync);addEventListener('pageshow',requestSync);sync();
const play=$<HTMLButtonElement>('#play');let playing=false,playFrame=0,playLast=0,playTop=0;
function stop(){playing=false;cancelAnimationFrame(playFrame);play.setAttribute('aria-pressed','false');play.textContent='▶ PLAY';}
function advance(now:number){if(!playing)return;const max=sections[8].offsetTop;const dt=playLast?Math.min(50,now-playLast):0;playLast=now;playTop=Math.min(max,playTop+dt*innerHeight/7400);scrollTo({top:playTop,behavior:'instant'});if(playTop>=max)stop();else playFrame=requestAnimationFrame(advance);}
play.addEventListener('click',()=>{if(playing){stop();return;}if(motion.matches)return;if(scrollY>=sections[8].offsetTop-1)scrollTo({top:0,behavior:'instant'});playing=true;playTop=scrollY;playLast=0;play.textContent='Ⅱ PAUSE';play.setAttribute('aria-pressed','true');playFrame=requestAnimationFrame(advance);});
for(const event of ['wheel','touchstart'])addEventListener(event,()=>{if(playing)stop();},{passive:true});
addEventListener('keydown',e=>{if(playing&&['Escape','ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key)&&!(e.target===play&&e.key===' '))stop();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stop();});
document.addEventListener('click',e=>{if(playing&&e.target instanceof Element&&e.target.closest('a[href^="#"]'))stop();});
motion.addEventListener('change',()=>{if(motion.matches)stop();});
const button=$<HTMLButtonElement>('#index-toggle'); const indexMenu=$('#index');
function toggleIndex(on:boolean){indexMenu.hidden=!on;button.setAttribute('aria-expanded',String(on));}
button.addEventListener('click',()=>toggleIndex(indexMenu.hidden===true));
indexMenu.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{toggleIndex(false);const target=document.querySelector<HTMLElement>(a.hash);target?.setAttribute('tabindex','-1');target?.focus({preventScroll:true});}));
addEventListener('keydown',e=>{if(e.key==='Escape'&&!indexMenu.hidden){toggleIndex(false);button.focus();}});
$('#sound').addEventListener('click',async()=>{try{if(!listening)await sound.enable();listening=!listening;sound.setEnabled(listening);$('#sound').setAttribute('aria-pressed',String(listening));$('#sound-label').textContent=listening?'SOUND ON':'SOUND OFF';if(listening)sound.cue(chapter);}catch{$('#sound-label').textContent='UNAVAILABLE';}});
$('#volume').addEventListener('input',e=>sound.setVolume(+(e.target as HTMLInputElement).value));
const status=$('#status');
async function setGraphics(){
 const ticket=++loadEpoch;world?.dispose();world=undefined;document.documentElement.classList.remove('live');
 const off=still||motion.matches;
 $('#graphics').setAttribute('aria-pressed',String(off));
 document.documentElement.classList.toggle('still',off);status.textContent=off?'STILL MODE':'INITIALIZING';
 if(off)return;
 try{
  const {createWorld}=await import('./world'); if(ticket!==loadEpoch)return;
  const instance=await createWorld($<HTMLCanvasElement>('#world'),()=>{if(ticket===loadEpoch){document.documentElement.classList.remove('live');status.textContent='STILL MODE';}});
  if(ticket!==loadEpoch){instance.dispose();return;}
  world=instance;world.setScroll(timeline);world.setAgent(selectedAgent);world.setPath(path);world.start();document.documentElement.classList.add('live');status.textContent='LIVE RENDER';
 }catch{if(ticket===loadEpoch) status.textContent='STILL MODE';}
}
motion.addEventListener('change',setGraphics);$('#graphics').addEventListener('click',()=>{still=!still;void setGraphics();});void setGraphics();
const agentButtons=[...document.querySelectorAll<HTMLButtonElement>('[data-agent]')];
function chooseAgent(i:number){selectedAgent=i;agentButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));$('#agent-description').textContent=agents[i][1];world?.setAgent(i);}
agentButtons.forEach((b,i)=>b.addEventListener('click',()=>chooseAgent(i)));addEventListener('world-agent',e=>chooseAgent((e as CustomEvent<number>).detail));
const aperture=$<HTMLButtonElement>('.aperture');const ghost=$('.ghost');const run=$<HTMLButtonElement>('#simulate');const result=$('#result');let opened=false;
function flip(){opened=!opened;aperture.setAttribute('aria-pressed',String(opened));aperture.querySelector('span')!.textContent=opened?'APERTURE OPEN':'APERTURE CLOSED';result.textContent=opened?'Demo state: open.':'Demo state: closed.';world?.pulse();}
aperture.addEventListener('click',flip);
run.addEventListener('click',async()=>{run.disabled=true;result.textContent='Moving simulated pointer…';ghost.classList.add('visible');if(!motion.matches&&!still)await ghost.animate([{transform:'translate(36px,22px)',opacity:0},{transform:'translate(0,0)',opacity:1}],{duration:620,easing:'cubic-bezier(.2,.8,.2,1)'}).finished;flip();ghost.classList.remove('visible');run.disabled=false;});
const nodeButtons=[...document.querySelectorAll<HTMLButtonElement>('[data-node]')];
function updatePath(){nodeButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(path.includes(i))));$('#path-result').textContent=path.length>1?`${path.length-1} ${path.length===2?'connection':'connections'} drawn.`:path.length?'Choose the next step.':'Connect any two steps.';world?.setPath(path);}
nodeButtons.forEach((b,i)=>b.addEventListener('click',()=>{const at=path.indexOf(i);if(at<0)path.push(i);else path.splice(at,1);updatePath();}));
$('#reset-path').addEventListener('click',()=>{path.length=0;updatePath();});
