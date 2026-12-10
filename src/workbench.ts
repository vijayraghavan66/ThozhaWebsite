export type Result = {viewport:number; opens:boolean; linksResolve:boolean; closes:boolean};
export const files=['index.html','style.css','menu.js'] as const;
export const edition=(fixed=true)=>`/portfolio/index.html${fixed?'':'?revision=draft'}`;
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function highlight(text:string){return text.split('\n').map((line,i)=>{
 const parts=line.split(/("[^"\n]*"|'[^'\n]*'|\b(?:const|if|return|function|true|false|document|addEventListener|display|width)\b|<!--[\s\S]*?-->|\/\/.*$)/g);
 return `<span class="code-line"><i>${i+1}</i>${parts.map((p,n)=>n%2?`<b>${escape(p)}</b>`:escape(p)).join('')}</span>`;
}).join('');}
export async function getFile(path:typeof files[number]){const res=await fetch(`/portfolio/${path}`);if(!res.ok)throw Error('File unavailable');return res.text();}
export function verify(fixed:boolean):Promise<Result>{
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe');frame.className='verification-fixture';frame.style.width='390px';frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
  function cleanup(){clearTimeout(timer);clearInterval(poll);removeEventListener('message',receive);frame.remove();}
  function receive(event:MessageEvent){const value=event.data;if(event.source!==frame.contentWindow||value?.type!=='menu-result'||value.viewport!==390)return;cleanup();resolve(value);}
  const timer=setTimeout(()=>{cleanup();reject(Error('The browser fixture did not respond.'));},6500);
  addEventListener('message',receive);
  const ask=()=>frame.contentWindow?.postMessage({type:'verify-menu'},'*');
  const poll=setInterval(ask,230);
  frame.addEventListener('load',ask);
  frame.src=`/portfolio/index.html?check=1${fixed?'':'&revision=draft'}`;document.body.append(frame);
 });
}
