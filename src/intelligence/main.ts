import {GestureNav} from '../gesture';
import {verify} from '../workbench';
import {acts,missions} from './missions';
import {universe} from './universe';
import './film.css';

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const action=el('action'),detail=el('scene-detail'),chapterNav=el('chapters'),index=el<HTMLButtonElement>('index'),play=el<HTMLButtonElement>('play'),sound=el<HTMLButtonElement>('sound'),canvas=el<HTMLCanvasElement>('universe');
const markersEl=el('markers'),media=matchMedia('(prefers-reduced-motion: reduce)');
const cinema=document.body.classList.contains('cinema');
const stops=acts.map((_,i)=>i), durations=[2100,2900,2200,2700,3650,2250,2150,3000,2550,2300,2800,3100];
const hold=cinema?[3000,1400,1600,1500,3300,2600,2900,3500,3800,3400,3700,3600,3200]:[4200,2900,2500,2800,4300,3600,4000,4400,4250,4000,4500,4300,4000];
const make=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',className='')=>{const x=document.createElement(tag);x.textContent=text;x.className=className;return x;};
const button=(text:string,fn:()=>void,id='')=>{const b=make('button',text);b.type='button';if(id)b.id=id;b.onclick=fn;return b;};
const link=(text:string,href:string,blank=false)=>{const a=make('a',text);a.href=href;if(blank){a.target='_blank';a.rel='noopener';}return a;};
const add=(target:HTMLElement,...nodes:HTMLElement[])=>target.append(...nodes);
const group=(...nodes:HTMLElement[])=>{const row=make('div','','scene-action');row.append(...nodes);return row;};
const word=(value:string)=>make('p',value,'request');
const sub=(value:string)=>make('p',value,'sub');
let signature=false,autoElapsed=0,autoFrom=0;
let mission=0,choice=0,act=-1,pos=0,auto=false,free=false,arrival=0,rest=0,last=0,clock=0,asked=false,review=false,workspace=false,summary='',fixture='',reading=false,portfolioBusy=false;
let authorization:'waiting'|'approved'|'declined'='waiting',operation='',check:'idle'|'failed'|'retry'|'verified'|'error'='idle',evolve=0,worked=0;
let pendingAt=-1,preview='';
const selected=()=>missions[mission];
function changeMission(i:number){if(i!==mission){mission=i;worked=0;choice=0;authorization='waiting';operation='';check='idle';checkReadout='';review=false;evolve=0;asked=false;workspace=false;summary='';if(preview){URL.revokeObjectURL(preview);preview='';}}render();}
function showDetail(title:string,copy:string,...nodes:HTMLElement[]){detail.hidden=false;detail.replaceChildren();add(detail,make('h2',title,'detail-head'),make('p',copy,'detail-copy'),...nodes);}
function status(i:number){if(i===0)return worked>=2?'Complete':worked>0?'Active':'Pending';if(i===1){if(authorization==='declined')return 'Waiting · declined';if(authorization!=='approved'&&act>=7)return 'Needs approval';return operation?'Complete':worked>2?'Active':'Waiting';}return check==='verified'?'Verified':check==='failed'?'Verification failed':check==='retry'?'Retrying':check==='error'?'Check error':operation?'Ready to check':'Pending';}
const markers=missions[0].agents.map((_,i)=>button('',()=>{choice=i;cue(4);render();},`agent-${i}`));markers.forEach(m=>{m.className='agent-marker';markersEl.append(m);});
const chapters=acts.map(([name],i)=>{const b=button(`${String(i+1).padStart(2,'0')} / ${name}`,()=>{jump(i);openChapters(false);el('story').focus({preventScroll:true});});chapterNav.append(b);return b;});
const freeControl=button('Free scroll: off',()=>setFree(!free),'free');chapterNav.append(freeControl);
const infoLink=link('Capability evidence ↗','https://github.com/vijayraghavan66/markthozha/tree/thozha-3.0/docs',true);
function list(steps:string[]){const l=make('ol','','plan');l.append(...steps.map(s=>make('li',s)));return l;}
function finishWork(){if(authorization!=='approved')return;operation=selected().build();check='idle';checkReadout='';summary='';if(preview){URL.revokeObjectURL(preview);preview='';}cue(6);render();}
let checkReadout='';
function runCheck(){if(!operation)return;if(check==='idle'){const draft=mission===1?operation.replace('resetTimer=()=>60','resetTimer=()=>45'):mission===0?operation.replace('Source: https://science.nasa.gov/moon/moon-phases/','Source missing'):operation.replace('"coast.jpg"','"unknown.jpg"');
 const pass=selected().check(draft);check=pass?'error':'failed';checkReadout=pass?'Draft unexpectedly passed. Delivery remains on hold.':'Draft failed · '+['one required source missing.','reset returned the wrong duration.','inventory contains an unexpected image.'][mission];}
 else if(check==='failed'||check==='error'){operation=selected().build();check='retry';checkReadout='Correction applied · ready for independent retest.';}
 else if(check==='retry'){const pass=selected().check(operation);check=pass?'verified':'error';checkReadout=pass?'Retest passed · '+['all three citations present.','countdown and reset logic passed.','all six sample names accounted for.'][mission]:'Retest did not pass.';cue(9);}
 render();}
function artifact(download:boolean){if(check!=='verified'||!operation)return;if(!preview)preview=URL.createObjectURL(new Blob([operation],{type:selected().type==='text/html'?'text/html;charset=utf-8':'text/plain;charset=utf-8'}));const a=link('',preview,!download);if(download)a.download=selected().file;a.click();}
function jump(i:number){pendingAt=performance.now();if(free){stop();window.scrollTo(0,i/12*maxScroll());seek(i);nav.resync();}else{nav.goto(i);if(media.matches||graphics===null){nav.cancel();seek(i);nav.resync();}}}
function render(){if(act<0)return;const [title,heading,description]=acts[act],m=selected();el('eyebrow').textContent=`${String(act+1).padStart(2,'0')} / ${title.toUpperCase()}`;
 const headlines=['Inside the|intelligence.','A signal.','A plan takes shape.','Two minds.','The galaxy.','Into the work.','At the controls.','Your call.','Still at work.','Prove the result.','Ready to take.','Make it reusable.','What’s next?'];const [top,bottom]=(cinema?headlines[act]:heading).split('|');const h=el('headline');h.replaceChildren(document.createTextNode(top));if(bottom)add(h,make('br'),make('em',bottom));el('lead').textContent=description;el('count').textContent=String(act+1).padStart(2,'0');document.body.dataset.act=String(act);
 chapters.forEach((b,i)=>i===act?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
 el<HTMLButtonElement>('prev').disabled=act===0;el<HTMLButtonElement>('next').setAttribute('aria-label',act===12?'Return to the beginning':'Next chapter');el('next').textContent=act===12?'↻':'↓';
 const focus=(document.activeElement instanceof HTMLElement && (action.contains(document.activeElement)||detail.contains(document.activeElement)))?document.activeElement.id:'';
 action.replaceChildren();detail.replaceChildren();detail.hidden=true;detail.classList.remove('phone');markersEl.hidden=![4,8,11].includes(act);
 markers.forEach((b,i)=>{b.textContent=m.agents[i].name;b.setAttribute('aria-pressed',String(i===choice));});
 const agent=m.agents[choice];
 switch(act){
  case 0:{const row=make('div','','missions');row.setAttribute('aria-label','Select a demonstration mission');missions.forEach((x,i)=>{const b=button(x.name,()=>changeMission(i),`mission-${i}`);b.setAttribute('aria-pressed',String(i===mission));row.append(b);});add(action,sub('CHOOSE A SAMPLE REQUEST'),row,make('p','',''),button('Send request ↘',()=>jump(1),'send'));if(cinema)add(action,button('Watch the short cut',()=>begin(true),'signature'));break;}
  case 1:add(action,word(m.request),sub('THOZHA / I CAN HELP WITH THAT.'));break;
  case 2:add(action,word(m.objective),list(m.steps));break;
  case 3:add(action,group(button('Conversation',()=>{showDetail('Gemini Live','Handles the conversational session. The current physical spoken acceptance remains pending.');},'conversation'),button('Execution',()=>{showDetail('GPT / Codex','Task execution and delegation. The galaxy depicts observable events, not hidden reasoning.');},'execution')));break;
  case 4:case 8:{const depends=agent.depends.length?agent.depends.map(i=>m.agents[i].name).join(', '):'None';const current=status(choice);const live=make('output',current);live.id='agent-progress';showDetail(`${agent.name} / ${agent.role}`,agent.activity,sub(`AFTER: ${depends.toUpperCase()}`),make('p',`Output: ${agent.output}`,'detail-copy'),live);
   if(act===4)add(action,button('Enter this workspace ↗',()=>jump(5),'enter-agent'));else add(action,button('Ask for an update',()=>{asked=true;cue(8);render();},'ask'),asked?word('Thozha: We can keep talking. The specialists have not stopped.'):sub('BACKGROUND PROGRESS REMAINS ACTIVE'));break;}
  case 5:showDetail(`${agent.name} / workbench`,agent.activity,sub(`EXPECTED OUTPUT / ${agent.output}`),button('Open sample computer ↗',()=>jump(6),'open-computer'));break;
  case 6:{const title=m.app;showDetail(title,'Fictional application. The ghost pointer only operates controls on this page.');const row=make('div','','surface');if(!workspace){add(row,make('span','↖','ghost'),button('Open application',()=>{workspace=true;cue(6);render();},'open-app'));}else{add(row,sub('APPLICATION OPEN'),make('p',m.action,'detail-copy'),button(authorization==='approved'?'Run the approved action':'Request approval',()=>{authorization==='approved'?finishWork():jump(7);},'run'));if(operation)add(row,make('p',`${m.file} created.`,'detail-copy'));}add(detail,row);break;}
  case 7:detail.classList.add('phone');showDetail('Companion / preview',authorization==='waiting'?`Allow “${m.action}” in the fictional workspace?`:authorization==='approved'?'Approved in this browser. The application can proceed.':'Declined. The task is waiting; no artifact was created.',sub('DEVICE-LEVEL ACCEPTANCE PENDING'));
   if(authorization==='waiting')add(detail,group(button('Approve',()=>{authorization='approved';workspace=true;finishWork();},'approve'),button('Decline',()=>{authorization='declined';operation='';check='idle';checkReadout='';render();},'decline')));else add(detail,button('Review again',()=>{authorization='waiting';operation='';check='idle';checkReadout='';render();},'review-approval'));break;
  case 9:{showDetail('Independent check',operation?'Run the same rule against the sample draft and corrected output.':'The fictional action must be approved before there is an artifact to check.',checkReadout?make('p',checkReadout,check==='verified'?'detail-copy':'error'):sub('BROWSER-LOCAL RULE'));
   if(!operation)add(detail,button('Go to approval',()=>jump(7),'approval-link'));else if(check!=='verified')add(detail,button(check==='idle'?'Check sample draft':check==='retry'?'Retest corrected output':'Apply the correction',runCheck,'check'));else add(detail,button('Continue to delivery',()=>jump(10),'deliver'));break;}
  case 10:{showDetail(check==='verified'?m.file:'Delivery on hold',check==='verified'?'The corrected artifact passed its local check.':'Approve the sample action, then complete the independent check.');if(check==='verified')add(detail,group(button('Open output',()=>artifact(false),'artifact-open'),button('Download',()=>artifact(true),'download'),button(reading?'Hide source':'Inspect source',()=>{reading=!reading;render();},'inspect')));else add(detail,button('Go to verification',()=>jump(9),'verify-link'));
   if(reading&&check==='verified'){const row=make('div','','surface');row.append(make('pre',operation));detail.append(row);}
   const optional=make('div','','surface');optional.append(link('Open the portfolio sample ↗','/portfolio/index.html',true),make('p',fixture||'Optional independent check: draft versus repaired mobile menu.','detail-copy'),button(portfolioBusy?'Checking…':'Run portfolio check',()=>void portfolio(),'portfolio-check'));(optional.lastElementChild as HTMLButtonElement).disabled=portfolioBusy;detail.append(optional);break;}
  case 11:{const steps=m.steps.slice(0,evolve);add(action,group(button('Grow a connection',()=>{evolve=Math.min(3,evolve+1);cue(11);render();},'grow'),button(review?'Workflow reviewed':'Approve draft',()=>{if(evolve===3){review=true;cue(11);render();}},'review')));el<HTMLButtonElement>('review').disabled=evolve!==3||review;
   showDetail(review?'Reviewed locally':'Reusable workflow draft','Early Teach Mode implementation; owner-present recording/replay acceptance remains pending.',list(steps),sub(`${evolve}/3 CONNECTIONS · NOTHING SAVED`));break;}
  case 12:add(action,group(button('Try another request',()=>{jump(0);},'again'),infoLink,link('Website source ↗','https://github.com/vijayraghavan66/ThozhaWebsite/tree/feature/beyond-the-screen',true)));break;
 }
 if(focus){const replacement=document.getElementById(focus);if(replacement&&!replacement.hasAttribute('disabled'))replacement.focus({preventScroll:true});else el('story').focus({preventScroll:true});}
}
async function portfolio(){if(portfolioBusy)return;portfolioBusy=true;fixture='Running draft and repaired revisions at 390 px…';render();try{const draft=await verify(false),fixed=await verify(true);fixture=!draft.opens&&fixed.opens&&fixed.linksResolve&&fixed.closes?'Real browser result: draft failed; repaired menu opened, navigated and closed.':'Browser results did not match the expected behavior.';}catch{fixture='The portfolio browser fixture did not respond.';}finally{portfolioBusy=false;render();}}
let audio:AudioContext|undefined,master:GainNode|undefined,soundOn=false;
function cue(n:number){if(!audio||!master||!soundOn||document.hidden)return;const t=audio.currentTime;for(const ratio of [1,1.497,2.01]){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=(69+(n%9)*13)*ratio;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.043/ratio,t+.19);g.gain.exponentialRampToValueAtTime(.0001,t+1.25);o.connect(g).connect(master);o.start(t);o.stop(t+1.3);}}
sound.onclick=async()=>{soundOn=!soundOn;try{audio??=new AudioContext();if(!master){master=audio.createGain();master.connect(audio.destination);}if(soundOn)await audio.resume();master.gain.value=soundOn?.65:0;sound.textContent=soundOn?'Sound on':'Sound off';sound.setAttribute('aria-pressed',String(soundOn));if(soundOn)cue(Math.max(act,0));}catch{soundOn=false;sound.textContent='Sound unavailable';}};
function openChapters(open:boolean){chapterNav.hidden=!open;index.setAttribute('aria-expanded',String(open));if(open)chapters[Math.max(act,0)].focus();}
index.onclick=()=>openChapters(chapterNav.hasAttribute('hidden'));
function stop(){auto=false;signature=false;autoElapsed=0;play.textContent='▶ Play';}
function seek(p:number){pos=Math.max(0,Math.min(12,p));const i=Math.min(12,Math.floor(pos+.51));if(i!==act){act=i;render();cue(i);}el('progress').style.width=`${pos/12*100}%`;}
const nav=new GestureNav({stops,tolerance:cinema?.001:undefined,position:()=>pos,seek,interrupt:stop,duration:(a,b)=>media.matches||graphics===null?1:Math.abs(b-a)>1.15?2200:Math.max(220,(durations[Math.min(11,Math.floor(Math.min(a,b)+.0001))]??2300)*Math.abs(a-b)),ease:t=>t*t*t*(10+t*(-15+6*t)),onStep:(i)=>{arrival=performance.now();pendingAt=arrival;document.body.dataset.target=String(i);}});
const maxScroll=()=>Math.max(1,document.documentElement.scrollHeight-innerHeight);
function setFree(value:boolean){const p=pos;free=value;nav.enabled=!free;nav.cancel();stop();document.body.classList.toggle('free',free);freeControl.textContent=`Free scroll: ${free?'on':'off'}`;freeControl.setAttribute('aria-pressed',String(free));if(free)window.scrollTo(0,p/12*maxScroll());else window.scrollTo(0,0);nav.resync();}
function next(dir:1|-1){if(auto){stop();nav.resync();}if(nav.index>=12&&dir===1){jump(0);return;}if(free){jump(nav.index+dir);return;}nav.step(dir);}
el('prev').onclick=()=>next(-1);el('next').onclick=()=>next(1);
function begin(short=false){nav.cancel();if(free)setFree(false);if(short||pos>11.99)seek(0);signature=short;rest=hold[Math.round(pos)];autoFrom=pos;autoElapsed=0;auto=true;play.textContent='Ⅱ Pause';}
play.onclick=()=>{if(auto){stop();nav.resync();return;}begin();};
window.addEventListener('scroll',()=>{if(!free)return;seek(window.scrollY/maxScroll()*12);nav.resync();},{passive:true});
const interactive=(t:EventTarget|null)=>t instanceof Element&&!!t.closest('button,a,summary,input,select,textarea,#chapters,#scene-detail');
addEventListener('wheel',e=>{if(free||e.ctrlKey||e.metaKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||e.target instanceof Element&&e.target.closest('#scene-detail,#chapters'))return;if(auto){stop();nav.resync();}if(nav.wheel(e.deltaY,e.deltaMode))e.preventDefault();},{passive:false});
addEventListener('keydown',e=>{if(e.key==='Escape'){if(!chapterNav.hidden){openChapters(false);index.focus();}else setFree(true);return;}if(e.metaKey||e.altKey||e.ctrlKey||e.shiftKey||interactive(e.target)||free)return;const keys=['ArrowDown','ArrowRight','PageDown',' ','ArrowUp','ArrowLeft','PageUp','Home','End'];if(!keys.includes(e.key))return;e.preventDefault();if(e.repeat)return;if(auto){stop();nav.resync();}if(e.key==='Home'||e.key==='End')jump(e.key==='Home'?0:12);else next(keys.indexOf(e.key)<4?1:-1);});
let touch:{x:number;y:number}|undefined;
canvas.addEventListener('touchstart',e=>{touch=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:undefined;},{passive:true});canvas.addEventListener('touchend',e=>{if(!free&&touch){const y=touch.y-e.changedTouches[0].clientY;if(Math.abs(y)>54&&Math.abs(y)>Math.abs(touch.x-e.changedTouches[0].clientX))next(y>0?1:-1);}touch=undefined;},{passive:true});canvas.addEventListener('touchcancel',()=>touch=undefined);
let graphics:ReturnType<typeof universe>|null=null;
function fallback(){graphics=null;document.body.classList.add('still');el('fallback').hidden=false;}
try{if(!new URLSearchParams(location.search).has('still'))graphics=universe(canvas,markers,fallback);else fallback();}catch{fallback();}
seek(0);if(media.matches)setFree(true);media.addEventListener('change',()=>setFree(media.matches));
const frameTimes:number[]=[],latency:number[]=[];let frame=0;
function update(now:number){frame=requestAnimationFrame(update);const delta=last?now-last:16.7;last=now;const dt=Math.min(.033,delta/1000);clock+=dt;
 if(auto&&cinema){const end=signature?5:12;if(rest>0)rest-=delta;else if(pos<end){const origin=Math.floor(autoFrom+.00001),n=Math.min(end,origin+1);autoElapsed+=delta;const u=Math.min(1,autoElapsed/(durations[origin]*Math.max(.2,n-autoFrom)));seek(autoFrom+(n-autoFrom)*u*u*u*(10+u*(-15+6*u)));if(u===1){rest=hold[n];autoFrom=n;autoElapsed=0;}}else{stop();nav.resync();}}
 else if(auto){const was=Math.floor(pos+.00001);if(rest>0)rest-=delta;else if(pos<12){const n=Math.min(12,was+1);const v=Math.min(n,pos+delta/(durations[Math.min(was,11)]??2300));seek(v);if(v===n)rest=hold[n];}else{stop();nav.resync();}}
 if((act>=4&&act<=9)&&worked<12){worked+=dt;const output=el('agent-progress');if(output){const s=status(choice);if(output.textContent!==s)output.textContent=s;}}
 graphics?.draw(pos,clock,choice,act,dt,media.matches,evolve,worked,act===5?selected().agents[choice].name:selected().app,act===5?selected().agents[choice].output:check==='verified'?'VERIFIED OUTPUT':operation?selected().file:workspace?'WORKSPACE OPEN':'STANDING BY');
 if(frameTimes.length<10000)frameTimes.push(delta);if(pendingAt>=0){latency.push(performance.now()-pendingAt);pendingAt=-1;}
}
frame=requestAnimationFrame(update);document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);if(auto){stop();nav.resync();}if(soundOn)void audio?.suspend();}else{last=0;frame=requestAnimationFrame(update);if(soundOn)void audio?.resume();}});
addEventListener('pagehide',e=>{if(!e.persisted){graphics?.dispose();if(preview)URL.revokeObjectURL(preview);void audio?.close();}});
if(new URLSearchParams(location.search).has('measure'))Object.assign(window,{__intelligence:{frames:frameTimes,latency,get position(){return pos;},get target(){return nav.index;},get graphics(){return graphics?.info;},get worked(){return worked;}}});
