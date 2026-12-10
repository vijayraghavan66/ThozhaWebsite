import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GestureNav } from '../gesture';
import { flowField } from '../fluid';
import './optics.css';

type Shot = { fps:number; beats:number[]; samples:number[][] };
const canvas = document.querySelector<HTMLCanvasElement>('#optics')!;
const status = document.querySelector<HTMLElement>('#status')!;
const play = document.querySelector<HTMLButtonElement>('#play')!;
const next = document.querySelector<HTMLButtonElement>('#next')!;
const sound = document.querySelector<HTMLButtonElement>('#sound')!;
const dots = [...document.querySelectorAll<HTMLButtonElement>('[data-beat]')];
const media = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 670px)');
const clamp = T.MathUtils.clamp;
const copy = [
 ['01 / PRESENCE','The listening chamber.','Move across the glass. It moves with you.'],
 ['02 / CONTACT','Make contact.','Press the glass to send a pulse through it.'],
 ['03 / REFRACTION','Through the aperture.','The chamber bends as the aperture opens.'],
 ['04 / CONNECTION','I’m here.','A presence built to listen. An intelligence built to act.'],
];
function show(i:number){
 document.querySelector('#eyebrow')!.textContent=copy[i][0];document.querySelector('#title')!.textContent=copy[i][1];document.querySelector('#line')!.textContent=copy[i][2];
 dots.forEach((b,j)=>{if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
 next.textContent=i===3?'Return ↑':'Next ↓';document.body.dataset.beat=String(i);
}
function fail(message:string){
 document.body.classList.remove('ready');document.body.classList.add('failed');status.textContent=message;play.disabled=true;sound.disabled=true;
 dots.forEach((b,i)=>b.onclick=()=>show(i));
 next.onclick=()=>show((Number(document.body.dataset.beat??0)+1)%copy.length);
}

async function init(){
 const renderer = new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 const fallback=()=>{renderer.setAnimationLoop(null);fail('Live graphics are unavailable. This still is from the scene. Use the chapter buttons to read the sequence, or return to Thozha.');};
 const scene=new T.Scene();scene.background=new T.Color(0x445f54);scene.fog=new T.FogExp2(0x61796e,.027);
 const camera=new T.PerspectiveCamera(45,1,.065,75); camera.position.set(-2,1.6,9);
 renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.05;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const mobile=narrow.matches;const quality=new URLSearchParams(location.search).get('quality')!=='low'&&!mobile;
 renderer.transmissionResolutionScale=quality?.75:.48;
 const flow=flowField(renderer,quality?128:72);
 const field={value:flow.texture},time={value:0},press={value:0},hit={value:new T.Vector3(0,0,9)},strength={value:0},opening={value:0};
 const surface=new Reflector(new T.PlaneGeometry(5.85,27),{color:0x749f98,textureWidth:quality?1080:512,textureHeight:quality?720:384,multisample:quality?2:0});
 surface.rotation.x=-Math.PI/2;surface.position.set(0,.012,-.7);
 const water=surface.material as T.ShaderMaterial;
 Object.assign(water.uniforms,{uField:field,uTime:time,uHit:hit,uStrength:strength});
 water.vertexShader=water.vertexShader.replace('void main() {','varying vec3 vPool;\nvoid main() {\nvPool=(modelMatrix*vec4(position,1.)).xyz;');
 water.fragmentShader=water.fragmentShader.replace('void main() {',`varying vec3 vPool; uniform float uTime,uStrength; uniform sampler2D uField; uniform vec3 uHit;
 void main() {
 vec4 p=vUv;
 vec2 uv=vUv.xy/vUv.w;
 vec2 d=vPool.xz-uHit.xz; float l=length(d);
 vec2 wake=texture2D(uField,clamp(uv,0.,1.)).xy;
 vec2 crest=d/max(l,.04)*sin(l*11.-uTime*6.)*exp(-l*1.6)*uStrength;
 p.xy+=(crest*.021+wake*.002+vec2(sin(vPool.z*3.+uTime),cos(vPool.x*4.+uTime*.65))*.0025)*p.w;`).replace('texture2DProj( tDiffuse, vUv )','texture2DProj( tDiffuse, p )');
 scene.add(surface);
 const sun=new T.DirectionalLight(0xffcc91,3.1);sun.position.set(5,6,5);sun.target.position.set(0,0,-1);sun.castShadow=true;sun.shadow.mapSize.set(quality?2048:1024,quality?2048:1024);
 Object.assign(sun.shadow.camera,{left:-7,right:7,top:10,bottom:-10,near:.5,far:29});sun.shadow.bias=-.0002;sun.shadow.normalBias=.025;sun.shadow.radius=3;
 scene.add(sun,sun.target,new T.HemisphereLight(0xbdd9d8,0x7f4830,1.5));
 const exit=new T.SpotLight(0xffd293,115,23,.78,.65,2);exit.position.set(1,4,-10);exit.target.position.set(0,1,-4);scene.add(exit,exit.target);
 const hdr=await Promise.all([new GLTFLoader().loadAsync('/models/optics/chamber.glb'),fetch('/models/optics/shot.json').then(async r=>{if(!r.ok)throw Error('Camera track unavailable');return await r.json() as Shot;}),new HDRLoader().loadAsync('/models/hero/belfast_sunset_1k.hdr')]);
 const [gltf,shot,hdrMap]=hdr;
 const pm=new T.PMREMGenerator(renderer);const env=pm.fromEquirectangular(hdrMap);scene.environment=env.texture;scene.environmentIntensity=1.07;hdrMap.mapping=T.EquirectangularReflectionMapping;scene.background=hdrMap;scene.backgroundIntensity=.72;scene.backgroundBlurriness=.11;scene.backgroundRotation.y=scene.environmentRotation.y=2.4;pm.dispose();
 const lens=gltf.scene.getObjectByName('Lens') as T.Mesh | undefined;
 if(!lens?.morphTargetInfluences || shot.samples.length<=shot.beats[3])throw Error('Invalid chamber export');
 const bronze=new T.MeshPhysicalMaterial({color:0xb69259,metalness:.9,roughness:.32,clearcoat:.24});
 const glass=new T.MeshPhysicalMaterial({color:0xbde9da,transmission:1,thickness:.76,roughness:.085,ior:1.46,dispersion:.055,attenuationColor:new T.Color(0x58ae9a),attenuationDistance:2.7,envMapIntensity:1.2,side:T.FrontSide});
 glass.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{uHit:hit,uStrength:strength,uTime:time,uField:field,uPress:press,uOpen:opening});
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
  uniform vec3 uHit;uniform float uStrength,uTime,uPress,uOpen;uniform sampler2D uField;`)
  .replace('#include <displacementmap_vertex>',`#include <displacementmap_vertex>
   vec4 w0=modelMatrix*vec4(transformed,1.);
   vec4 cp=projectionMatrix*viewMatrix*w0;
   vec2 scr=cp.xy/max(cp.w,.03)*.5+.5;
   vec3 f=texture2D(uField,clamp(scr,0.,1.)).xyz;
   float d=distance(w0.xyz,uHit);
   float mask=exp(-d*d*2.7)*uStrength;
   float bend=(sin(d*12.-uTime*7.)*.033-uPress*.10)*mask;
   transformed+=normalize(objectNormal)*(bend+f.z*.012+uOpen*.015*sin(position.x*6.+uTime*3.));
   transformed.xy+=f.xy*.036*mask;`);
 };
 // The mirrored pass uses an environment-lit proxy: no recursive transmission buffer.
 const mirrorLens=new T.MeshPhysicalMaterial({color:0x85b2a4,metalness:.68,roughness:.17,clearcoat:.75});
 const reflect=surface.onBeforeRender;
 surface.onBeforeRender=function(...args){const prior=lens.material;lens.material=mirrorLens;try{reflect.apply(this,args);}finally{lens.material=prior;}};
 const voice:T.Mesh[]=[];gltf.scene.traverse(o=>{if(!(o instanceof T.Mesh))return;
  if(o===lens){o.material=glass;return;}
  o.castShadow=true;o.receiveShadow=true;
  if(o.name.startsWith('Voice')){voice.push(o);o.material=o.name.endsWith('_0')?bronze:new T.MeshPhysicalMaterial({color:0x4c927e,roughness:.21,metalness:.8,clearcoat:.65});}
 });
 // Frictional stone relief is anchored to world scale, not screen noise.
 const stoneMap=await new T.TextureLoader().loadAsync('/models/optics/sandstone.jpg');
 stoneMap.colorSpace=T.SRGBColorSpace;stoneMap.wrapS=stoneMap.wrapT=T.RepeatWrapping;stoneMap.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const masonry=new Set<T.Material>();gltf.scene.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)&&['Limestone','Sandstone','Basalt'].includes(o.material.name))masonry.add(o.material);});
 for(const m of masonry)m.onBeforeCompile=s=>{
  s.uniforms.uStone={value:stoneMap};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vStone;').replace('#include <begin_vertex>','#include <begin_vertex>\nvStone=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vStone;uniform sampler2D uStone;').replace('#include <color_fragment>',`#include <color_fragment>
  vec3 n=normalize(abs(cross(dFdx(vStone),dFdy(vStone))));
  vec3 w=pow(n,vec3(4.));w/=max(dot(w,vec3(1.)),.001);
  vec3 p=vStone*.42;
  vec3 stone=texture2D(uStone,p.zy).rgb*w.x+texture2D(uStone,p.xz).rgb*w.y+texture2D(uStone,p.xy).rgb*w.z;
  diffuseColor.rgb*=mix(vec3(1.15),stone*2.3,.47);`);
 };
 scene.add(gltf.scene);scene.updateMatrixWorld(true);
 // Warm reflected-light proxy below the lens: an authored approximation, not ray-traced caustics.
 const causticMat=new T.ShaderMaterial({uniforms:{uTime:time,uOpen:opening,uStrength:strength},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v; uniform float uTime,uOpen,uStrength; void main(){float r=length(v);
   float ribs=pow(.5+.5*sin(38.*r+sin(v.x*17.+uTime*.65)*2.+sin(v.y*11.-uTime)*1.2),4.);
   float fall=exp(-r*r*4.)*smoothstep(1.,.62,r);gl_FragColor=vec4(.86,.58,.26,fall*ribs*(.12+uOpen*.07+uStrength*.08));}`});
 const caustic=new T.Mesh(new T.PlaneGeometry(3.1,2.2),causticMat);caustic.rotation.x=-Math.PI/2;caustic.position.set(.12,.03,.25);scene.add(caustic);
 let position=0,index=0,auto=-1,last=performance.now(),down=false,inside=false,pressId=-1;
 const point=new T.Vector2(9,9),ray=new T.Raycaster(),intersection=new T.Vector3(),pool=new T.Plane(new T.Vector3(0,1,0),-.012);
 // Analytic pick volume keeps pointer work independent of render geometry and morph vertex count.
 const aperture=new T.Plane(new T.Vector3(0,0,1),0),fallbackHit=new T.Vector3();
 const aim=new T.Vector3();
 const durations=[3850,5100,4650];
 let audio:AudioContext|undefined,master:GainNode|undefined;
 async function toggleAudio(){
  if(master&&master.gain.value>.001){master.gain.value=0;sound.textContent='Sound off';sound.setAttribute('aria-pressed','false');return;}
  audio??=new AudioContext();await audio.resume();
  if(!master){master=audio.createGain();master.connect(audio.destination);for(const f of [48,71,97]){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=f;g.gain.value=.024;o.connect(g).connect(master);o.start();}}
  master.gain.value=.38;sound.textContent='Sound on';sound.setAttribute('aria-pressed','true');cue(index);
 }
 function cue(i:number){if(!audio||!master||master.gain.value<.001||audio.state!=='running')return;
  const a=audio,t=a.currentTime;for(const f of [1,1.5,2.02]){const o=a.createOscillator(),g=a.createGain();o.frequency.setValueAtTime((87+i*22)*f,t);o.frequency.exponentialRampToValueAtTime((72+i*21)*f,t+.9);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.052/f,t+.22);g.gain.exponentialRampToValueAtTime(.0001,t+1.6);o.connect(g).connect(master);o.start(t);o.stop(t+1.65);}
 }
 function stop(sync=false){if(auto>=0){auto=-1;play.textContent='Play sequence';if(sync)nav.index=shot.beats.reduce((best,v,j)=>Math.abs(v-position)<Math.abs(shot.beats[best]-position)?j:best,0);}}
 function seek(p:number){position=p;const i=shot.beats.reduce((m,v,j)=>p>=v-0.5?j:m,0);if(i!==index){index=i;show(i);cue(i);}}
 const nav=new GestureNav({stops:shot.beats,position:()=>position,seek,interrupt:stop,duration:(a,b)=>{
  if(media.matches)return 1;const j=shot.beats.indexOf(b),k=shot.beats.findIndex(v=>Math.abs(v-a)<.5);
  if(k>=0&&Math.abs(j-k)===1)return durations[Math.min(j,k)];return clamp(Math.abs(a-b)/.028,540,5000);
 },ease:t=>t*t*(3-2*t)});
 let acknowledgement=-Infinity;
 const stamp=()=>{acknowledgement=performance.now();};
 addEventListener('wheel',e=>{if(!e.ctrlKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){const count=nav.steps;if(auto>=0)nav.index=shot.beats.reduce((best,v,j)=>Math.abs(v-position)<Math.abs(shot.beats[best]-position)?j:best,0);if(nav.wheel(e.deltaY,e.deltaMode))e.preventDefault();if(nav.steps!==count)stamp();}},{passive:false});
 addEventListener('keydown',e=>{if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||(e.target instanceof HTMLElement&&e.target.closest('button,a,input')))return;
  if(['ArrowDown','PageDown',' ','ArrowUp','PageUp','Home','End'].includes(e.key)){e.preventDefault();if(e.repeat)return;if(e.key==='Home'||e.key==='End')nav.goto(e.key==='Home'?0:3);else nav.step(['ArrowUp','PageUp'].includes(e.key)?-1:1);stamp();}
  else if(e.key==='Escape'){stop();nav.cancel();}
 });
 dots.forEach((b,j)=>b.onclick=()=>{nav.goto(j);stamp();});
 next.onclick=()=>{if(nav.index===3)nav.goto(0);else nav.step(1);stamp();};
 play.onclick=()=>{if(auto>=0){stop(true);return;}nav.cancel();if(position>=371){seek(0);nav.resync();}auto=performance.now()-position/shot.fps*1000;play.textContent='Pause';};
 sound.onclick=()=>{void toggleAudio().catch(()=>{sound.textContent='Sound unavailable';});};
 const update=(e:PointerEvent)=>{const r=canvas.getBoundingClientRect();point.set((e.clientX-r.x)/r.width*2-1,1-(e.clientY-r.y)/r.height*2);inside=true;};
 const start=new T.Vector2();
 canvas.onpointermove=update;canvas.onpointerdown=e=>{if(!e.isPrimary)return;update(e);down=true;pressId=e.pointerId;start.set(e.clientX,e.clientY);canvas.setPointerCapture(e.pointerId);};
 canvas.onpointerup=e=>{if(e.pointerId!==pressId)return;down=false;pressId=-1;if(e.pointerType==='touch'){const y=start.y-e.clientY;if(Math.abs(y)>45&&Math.abs(y)>Math.abs(start.x-e.clientX)){nav.step(y>0?1:-1);stamp();}inside=false;}};
 canvas.onpointercancel=()=>{down=inside=false;pressId=-1;};canvas.onpointerleave=()=>{if(!down)inside=false;};
 function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,quality?1.75:1.35));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 addEventListener('resize',resize);resize();
 let firstFrame=0;const timing:number[]=[],latency:number[]=[];
 function frame(now:number){
  const dt=clamp((now-last)*.001,0,.034);if(firstFrame){timing.push(now-last);if(timing.length>2400)timing.shift();}last=now;
  if(auto>=0){const f=(now-auto)*shot.fps*.001;seek(Math.min(372,f));if(f>=372){stop();nav.resync();}}
  const j=Math.floor(position),k=position-j,a=shot.samples[j],b=shot.samples[Math.min(j+1,372)],l=(i:number)=>T.MathUtils.lerp(a[i],b[i],k);
  camera.position.set(l(0),l(1),l(2));aim.set(l(3),l(4),l(5));
  const focal=l(6);camera.fov=2*Math.atan(18/focal/Math.min(camera.aspect,16/9))*180/Math.PI;camera.fov=Math.min(75,camera.fov);
  camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  time.value=media.matches?0:now*.001;opening.value=l(7);lens!.morphTargetInfluences![0]=l(7);
  let touch=0;if(inside&&!media.matches){ray.setFromCamera(point,camera);const h=ray.ray.intersectPlane(aperture,intersection);const d=h?Math.hypot(h.x,h.y-1.94):9;
   if(position<240&&d<1.93&&d>.38){fallbackHit.copy(intersection);touch=1;}
   else if(ray.ray.intersectPlane(pool,intersection)&&Math.abs(intersection.x)<3){fallbackHit.copy(intersection);touch=.65;}
  }
  if(touch)hit.value.lerp(fallbackHit,1-Math.exp(-dt*17));
  press.value=T.MathUtils.lerp(press.value,down&&touch?1:0,1-Math.exp(-dt*14));
  strength.value=T.MathUtils.lerp(strength.value,touch,1-Math.exp(-dt*(touch?14:4.5)));
  if(flow.step(dt,point,inside&&!media.matches,down&&!media.matches?1:0,camera.aspect))field.value=flow.texture;
  const t=time.value;for(let i=0;i<voice.length;i++){voice[i].position.x=Math.sin(t*.65+i)*.045*(media.matches?0:1);voice[i].position.y=Math.sin(t*.53+i*2)*.075*(media.matches?0:1);}
  renderer.render(scene,camera);
  if(acknowledgement>-Infinity){latency.push(performance.now()-acknowledgement);acknowledgement=-Infinity;}
  firstFrame||=performance.now();
 }
 canvas.addEventListener('webglcontextlost',()=>{stop();nav.cancel();nav.enabled=false;void audio?.suspend();fallback();},{once:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();nav.cancel();inside=down=false;void audio?.suspend();}else{last=performance.now();if(master?.gain.value&&!document.body.classList.contains('failed'))void audio?.resume();}if(!document.body.classList.contains('failed'))renderer.setAnimationLoop(document.hidden?null:frame);});
 if(media.matches)play.disabled=true;
 media.addEventListener('change',()=>{if(media.matches)stop();play.disabled=media.matches;});
 document.body.classList.add('ready');renderer.setAnimationLoop(frame);
 if(new URLSearchParams(location.search).has('measure'))Object.assign(window,{__optics:{get position(){return position;},get target(){return nav.index;},get press(){return press.value;},get energy(){return flow.energy;},get lens(){return camera.fov;},get firstFrame(){return firstFrame;},timing,latency,info:renderer.info}});
}
init().catch(e=>{console.warn(e);fail('Live graphics are unavailable. You can still read the sequence or return to Thozha.');});
