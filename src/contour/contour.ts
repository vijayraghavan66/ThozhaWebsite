/**
 * CONTOUR — opening sequence (/contour.html).
 * Sculpture + camera choreography authored in Blender (production/scripts/contour.py):
 *   46 bevelled ceramic plates, each morphing from a river-stone section to a head section (glTF morph),
 *   and a Bezier-keyed camera baked to per-frame samples (public/models/contour/path.json).
 * Timeline unit = Blender frame (24 fps). The shared GestureNav recognises a gesture instantly;
 * each beat-to-beat move has its own authored duration and a GSAP ease.
 * Cursor: per-plate damped springs (46 bodies) — push, part, torque — with elastic propagation along the stack.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {GestureNav} from '../gesture';

type Path={fps:number;beats:number[];samples:number[][];plates:number;height:number;pitch:number};
const canvas=document.getElementById('contour') as HTMLCanvasElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer:THREE.WebGLRenderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
catch{document.body.classList.add('no-gl');throw new Error('no webgl');}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xcdb7b6,.012);
const camera=new THREE.PerspectiveCamera(40,1,.05,400);

// ---- world: mirror lake + dusk sky (Poly Haven CC0) ------------------------------
const water=new Reflector(new THREE.PlaneGeometry(400,400),{textureWidth:1024,textureHeight:1024,color:0x948a90});
water.rotation.x=-Math.PI/2;water.position.y=-.35;scene.add(water);
const wm=water.material as THREE.ShaderMaterial;Object.assign(wm.uniforms,{uTime:{value:0},uHit:{value:new THREE.Vector2(0,99)},uAmp:{value:0}});
wm.vertexShader=wm.vertexShader.replace('void main() {','varying vec2 vXY;\nvoid main() {\nvXY=(modelMatrix*vec4(position,1.)).xz;');
wm.fragmentShader=wm.fragmentShader.replace('void main() {',`uniform float uTime;uniform vec2 uHit;uniform float uAmp;varying vec2 vXY;
void main() {
float dd=distance(vXY,uHit);
vec2 rip=normalize(vXY-uHit+1e-4)*sin(dd*9.-uTime*4.)*exp(-dd*.45)*uAmp*.025;
vec2 swell=vec2(sin(vXY.y*.9+uTime*.5),cos(vXY.x*.7+uTime*.4))*.003;
vec4 vUvR=vUv; vUvR.xy+=(rip+swell)*vUvR.w;`).replace('texture2DProj( tDiffuse, vUv )','texture2DProj( tDiffuse, vUvR )');
const pm=new THREE.PMREMGenerator(renderer);
new HDRLoader().load('/models/hero/belfast_sunset_1k.hdr',t=>{t.mapping=THREE.EquirectangularReflectionMapping;
 scene.background=t;scene.environment=pm.fromEquirectangular(t).texture;
 scene.backgroundRotation.y=scene.environmentRotation.y=THREE.MathUtils.degToRad(-200);scene.backgroundIntensity=.8;scene.environmentIntensity=.6;});
const sun=new THREE.DirectionalLight(0xffa36a,3.4);sun.position.set(3.2,1.6,2.4);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-2,right:2,top:2.5,bottom:-1,near:.1,far:12});sun.shadow.bias=-.0003;scene.add(sun);
const rim=new THREE.SpotLight(0xbcd2ff,22,12,.5,.7);rim.position.set(-1.5,2.4,-2.6);rim.target.position.set(0,.8,0);scene.add(rim,rim.target);
scene.add(new THREE.HemisphereLight(0x9fb4dd,0x2a2024,.3));

// ---- ceramic: physically based, warm satin with clear coat; inner warmth where plates part
const U={uOpen:{value:0}};
const ceramic=new THREE.MeshPhysicalMaterial({color:0xe9ddd2,roughness:.36,clearcoat:.55,clearcoatRoughness:.14,sheen:.4,sheenColor:new THREE.Color(0xffd7b8),sheenRoughness:.5});
ceramic.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uOpen;')
 .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 float rimF=pow(1.-abs(dot(normalize(vNormal),vec3(0.,0.,1.))),3.);
 totalEmissiveRadiance+=vec3(1.,.55,.28)*rimF*uOpen*.55;`);};

// ---- plates + spring bodies ----------------------------------------------------
type Plate={o:THREE.Mesh;i:number;h:number;off:THREE.Vector3;vel:THREE.Vector3;yOff:number;yVel:number;rot:number;rotV:number};
const plates:Plate[]=[];const group=new THREE.Group();scene.add(group);let P:Path|null=null;
const ready=Promise.all([
 new Promise<THREE.Object3D>((ok,no)=>new GLTFLoader().load('/models/contour/contour.glb',g=>ok(g.scene),undefined,no)),
 fetch('/models/contour/path.json').then(r=>{if(!r.ok)throw new Error('path '+r.status);return r.json();}),
]).then(([g,path])=>{P=path as Path;
 const ms:THREE.Mesh[]=[];g.traverse(m=>{if((m as THREE.Mesh).isMesh)ms.push(m as THREE.Mesh);});
 ms.sort((a,b)=>a.position.y-b.position.y);
 ms.forEach((m,i)=>{m.material=ceramic;m.castShadow=m.receiveShadow=true;group.add(m);
  plates.push({o:m,i,h:m.position.y,off:new THREE.Vector3(),vel:new THREE.Vector3(),yOff:0,yVel:0,rot:0,rotV:0});});
 document.body.classList.add('ready');seek(pos);
}).catch(e=>{console.error(e);document.body.classList.add('failed');});

// ---- timeline -----------------------------------------------------------------
const STOPS=[0,70,150,210,320];
// authored durations: formation is a major transformation, the profile turn is a small move, the bloom is the climax
const DUR:Record<string,number>={'0-70':2900,'70-150':2300,'150-210':1300,'210-320':3400};
const EASE:Record<string,(k:number)=>number>={'0-70':gsap.parseEase('power2.inOut'),'70-150':gsap.parseEase('sine.inOut'),
 '150-210':gsap.parseEase('power1.inOut'),'210-320':gsap.parseEase('power3.inOut')};
const key=(a:number,b:number)=>`${Math.min(a,b)}-${Math.max(a,b)}`;
let pos=0,lastKey='0-70';
const ss=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const beats=document.querySelectorAll<HTMLElement>('.c-beat');const dots=document.querySelectorAll<HTMLButtonElement>('.c-index button');
const counter=document.querySelector('.c-count b')!;
const camP=new THREE.Vector3(),camT=new THREE.Vector3();let camFov=40;
function sample(f:number){if(!P)return;const s=P.samples,i=Math.min(s.length-2,Math.max(0,Math.floor(f))),k=f-i,a=s[i],b=s[i+1];
 camP.set(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k);camT.set(a[3]+(b[3]-a[3])*k,a[4]+(b[4]-a[4])*k,a[5]+(b[5]-a[5])*k);camFov=a[6]+(b[6]-a[6])*k;}
// plate state from the timeline (pure function of f → fully reversible)
let form=0,bloom=0,rise=0;
function seek(f:number){pos=f;sample(f);
 rise=ss(0,70,f);form=ss(30,150,f);bloom=ss(215,320,f);
 const near=STOPS.reduce((b,s)=>Math.abs(s-f)<Math.abs(b-f)?s:b,0),on=STOPS.indexOf(near),settled=Math.abs(f-near)<12;
 beats.forEach((e,j)=>e.classList.toggle('on',j===on&&settled));dots.forEach((d,j)=>d.setAttribute('aria-current',j===on?'step':'false'));
 counter.textContent=String(on+1).padStart(2,'0');document.body.dataset.beat=String(on);
}
function platePose(p:Plate,t:number){
 const n=plates.length,u=p.i/(n-1);
 // staggered formation: the morph sweeps upward through the stack, each plate slightly behind the one below
 const w=Math.min(1,Math.max(0,form*1.35-u*.35));const m=w*w*(3-2*w);
 p.o.morphTargetInfluences![0]=m;
 // seed: the stack sits sunk in the lake and rises; idle breath = a slow wave of plate spacing
 const breath=reduced?0:Math.sin(t*.9-u*4)*.004*(.4+form);
 const sink=(1-rise)*-.55;
 // bloom: plates separate, fan around a helix and turn — an opened field of thought
 const b=Math.min(1,Math.max(0,bloom*1.4-(1-u)*.4)),be=b*b*(3-2*b);
 const ang=u*Math.PI*2.2*be;const R=be*(.25+.9*Math.sin(u*Math.PI));
 p.o.position.set(Math.cos(ang+1.2)*R+p.off.x,p.h+sink+breath+be*(u-.5)*1.3+p.yOff,Math.sin(ang+1.2)*R+p.off.z);
 p.o.rotation.set(be*Math.sin(u*9)*.35,be*(u*2.6)+p.rot+(reduced?0:Math.sin(t*.25+u*2)*.012*form),be*Math.cos(u*7)*.2);
}

// ---- navigation ---------------------------------------------------------------
const nav=new GestureNav({stops:STOPS,position:()=>pos,seek,
 duration:(a,b)=>{const k=key(a,b);lastKey=DUR[k]?k:lastKey;const d=DUR[k];if(d)return reduced?400:d;
  // chapter jumps across several beats: one continuous move, capped
  return reduced?400:Math.min(4200,1600+Math.abs(b-a)*8);},
 ease:k=>(EASE[lastKey]??gsap.parseEase('power2.inOut'))(k),
});
addEventListener('wheel',e=>{if(e.ctrlKey)return;if(nav.wheel(e.deltaY,e.deltaMode))e.preventDefault();},{passive:false});
addEventListener('keydown',e=>{
 if(['ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();nav.step(1);}
 else if(['ArrowUp','PageUp'].includes(e.key)){e.preventDefault();nav.step(-1);}
 else if(e.key==='Home')nav.goto(0);else if(e.key==='End')nav.goto(STOPS.length-1);});
dots.forEach(d=>d.addEventListener('click',()=>nav.goto(+d.dataset.go!)));
let ty=0;addEventListener('touchstart',e=>{ty=e.touches[0].clientY;},{passive:true});
addEventListener('touchend',e=>{const dy=ty-e.changedTouches[0].clientY;if(Math.abs(dy)>40)nav.step(dy>0?1:-1);},{passive:true});

// ---- pointer → spring bodies --------------------------------------------------
const ptr={ndc:new THREE.Vector2(9,9),prev:new THREE.Vector2(9,9),vel:new THREE.Vector2(),press:0,inside:false};
canvas.addEventListener('pointermove',e=>{ptr.ndc.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ptr.inside=true;});
canvas.addEventListener('pointerdown',e=>{ptr.press=1;ptr.ndc.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ptr.inside=true;});
addEventListener('pointerup',()=>{ptr.press=0;});
canvas.addEventListener('pointerleave',()=>{ptr.inside=false;});
const ray=new THREE.Raycaster(),lake=new THREE.Plane(new THREE.Vector3(0,1,0),.35),hitW=new THREE.Vector3(),push=new THREE.Vector3(),tmp=new THREE.Vector3();
let hitIdx=-1,hitStrength=0,ripple=0,open=0;const lakeHit=new THREE.Vector2(0,99);

// ---- loop ---------------------------------------------------------------------
const clock=new THREE.Clock();const par=new THREE.Vector2();
function frame(){
 const dt=Math.min(clock.getDelta(),1/30),t=clock.elapsedTime;
 ptr.vel.subVectors(ptr.ndc,ptr.prev).divideScalar(Math.max(dt,1e-3));if(!ptr.inside)ptr.vel.set(0,0);ptr.prev.copy(ptr.ndc);
 const speed=Math.min(ptr.vel.length(),8);
 camera.position.copy(camP);camera.fov=camFov;
 par.lerp(ptr.inside?ptr.ndc:tmp.set(0,0,0) as any,1-Math.exp(-dt*3));
 if(!reduced){camera.position.x+=par.x*.06+Math.sin(t*.19)*.01;camera.position.y+=par.y*.035+Math.sin(t*.31)*.006;}
 camera.lookAt(camT);camera.updateProjectionMatrix();
 for(const p of plates)platePose(p,t);   // authored pose first, then raycast against it
 // one raycast per frame against 46 low-poly plates
 hitIdx=-1;
 if(ptr.inside&&plates.length&&!reduced){ray.setFromCamera(ptr.ndc,camera);
  const h=ray.intersectObjects(group.children,false)[0];
  if(h){hitIdx=plates.findIndex(p=>p.o===h.object);push.copy(ray.ray.direction).setY(0).normalize();}
  else if(ray.ray.intersectPlane(lake,hitW)){lakeHit.lerp(tmp.set(hitW.x,hitW.z,0) as any,.3);ripple=Math.min(1,ripple+dt*(1.5+speed*.6+ptr.press*3));}}
 ripple=Math.max(0,ripple-dt*.6);wm.uniforms.uHit.value.copy(lakeHit);wm.uniforms.uAmp.value=ripple;wm.uniforms.uTime.value=t;
 hitStrength+=((hitIdx>=0?1:0)-hitStrength)*(1-Math.exp(-dt*(hitIdx>=0?14:3)));
 // springs: stiff enough to read as ceramic, under-damped enough to wobble once (ζ≈0.35)
 const K=70,C=2*Math.sqrt(K)*.35;
 for(const p of plates){
  const d=hitIdx<0?99:Math.abs(p.i-hitIdx),fall=Math.exp(-d*d/(ptr.press?18:7));
  // push away along the view ray; pressing parts the stack vertically around the touch
  const f=fall*(.12+speed*.03+ptr.press*.25);
  p.vel.addScaledVector(push,f*K*dt);
  p.vel.addScaledVector(p.off,-K*dt).multiplyScalar(Math.exp(-C*dt));p.off.addScaledVector(p.vel,dt);
  const side=hitIdx<0?0:Math.sign(p.i-hitIdx)*fall*ptr.press*.07;
  p.yVel+=((side-p.yOff)*K)*dt;p.yVel*=Math.exp(-C*dt);p.yOff+=p.yVel*dt;
  p.rotV+=(fall*ptr.vel.x*.6-p.rot*K*.6)*dt;p.rotV*=Math.exp(-C*.8*dt);p.rot+=p.rotV*dt;
 }
 open+=((ptr.press&&hitIdx>=0?1:bloom*.6)-open)*(1-Math.exp(-dt*4));U.uOpen.value=open;
 renderer.render(scene,camera);
}
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;
 // narrow screens: keep the sculpture's height in frame by keeping horizontal coverage
 camera.filmGauge=35;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
document.addEventListener('visibilitychange',()=>{renderer.setAnimationLoop(document.hidden?null:frame);clock.getDelta();});
renderer.setAnimationLoop(frame);
(window as any).__contour={nav,ready,get pos(){return pos;},get hit(){return hitIdx;},get maxOff(){return Math.max(0,...plates.map(p=>p.off.length()+Math.abs(p.yOff)));},renderer,get form(){return form;},get bloom(){return bloom;}};
