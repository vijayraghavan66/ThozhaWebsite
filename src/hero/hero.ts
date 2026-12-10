/**
 * Tide hero study — isolated route (/hero.html).
 * Assets: Poly Haven CC0 scans prepared in Blender by production/scripts/tide_hero.py.
 * Cameras: exported from the same Blender file (production/cameras/tide-hero.json).
 * Navigation: the shared GestureNav (one deliberate gesture = one authored beat).
 */
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {GestureNav} from '../gesture';

type Cam={position:number[];target:number[];vfov_deg:number};
const canvas=document.getElementById('tide') as HTMLCanvasElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer:THREE.WebGLRenderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
catch{document.body.insertAdjacentHTML('beforeend','<p class="tide-fallback">WebGL is unavailable on this device.</p>');throw new Error('no webgl');}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=1.0;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;

const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(40,1,.05,200);
scene.fog=new THREE.FogExp2(0xd9b9b4,.018);

// ---- pointer: shared world-space state with velocity ---------------------------
const ptr={ndc:new THREE.Vector2(9,9),world:new THREE.Vector3(0,-9,0),vel:0,press:0,last:performance.now()};
const ray=new THREE.Raycaster();

// ---- sculpture uniforms (liquid-stone deformation) -----------------------------
const U={uHit:{value:new THREE.Vector3(0,-9,0)},uForce:{value:0},uTime:{value:0},uDir:{value:new THREE.Vector3()}};
function liquidStone(m:THREE.MeshStandardMaterial){
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,U);
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
uniform vec3 uHit;uniform float uForce;uniform float uTime;uniform vec3 uDir;varying float vRip;`)
  .replace('#include <begin_vertex>',`#include <begin_vertex>
vec3 wp=(modelMatrix*vec4(position,1.)).xyz;float d=distance(wp,uHit);
float fall=exp(-d*d/.006);                                   // ~8 cm gaussian
float ring=sin(d*90.-uTime*9.)*exp(-d*14.);                   // travelling ripple
vRip=fall*uForce;
transformed+=normal*(-.006*fall+.002*ring)*uForce;           // dent + ripple
transformed+=uDir*fall*uForce*.005;                            // drag with pointer velocity`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying float vRip;`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
totalEmissiveRadiance+=vec3(1.,.58,.32)*vRip*.35;`);         // warm subsurface glow where pressed
 };
}

// ---- water: mirror + pointer ripples ------------------------------------------
const water=new Reflector(new THREE.PlaneGeometry(160,160),{textureWidth:1024,textureHeight:1024,color:0x8a7f86});
water.rotation.x=-Math.PI/2;water.position.y=-.1;
const wm=water.material as THREE.ShaderMaterial;
wm.uniforms.uTime={value:0};wm.uniforms.uHit={value:new THREE.Vector2(0,99)};wm.uniforms.uAmp={value:0};
wm.vertexShader=wm.vertexShader.replace('void main() {','varying vec2 vXY;\nvoid main() {\nvXY=(modelMatrix*vec4(position,1.)).xz;');
wm.fragmentShader=wm.fragmentShader
 .replace('void main() {',`uniform float uTime;uniform vec2 uHit;uniform float uAmp;varying vec2 vXY;
void main() {
float dd=distance(vXY,uHit);
vec2 rip=normalize(vXY-uHit+1e-4)*sin(dd*22.-uTime*6.)*exp(-dd*.9)*uAmp*.02;
vec2 swell=vec2(sin(vXY.y*1.7+uTime*.6),cos(vXY.x*1.3+uTime*.5))*.0035;
vec4 vUvR=vUv; vUvR.xy+=(rip+swell)*vUvR.w;`)
 .replace('texture2DProj( tDiffuse, vUv )','texture2DProj( tDiffuse, vUvR )');
scene.add(water);

// ---- environment --------------------------------------------------------------
const pm=new THREE.PMREMGenerator(renderer);
new HDRLoader().load('/models/hero/belfast_sunset_1k.hdr',t=>{
 t.mapping=THREE.EquirectangularReflectionMapping;
 scene.background=t;scene.environment=pm.fromEquirectangular(t).texture;
 scene.backgroundRotation.y=scene.environmentRotation.y=THREE.MathUtils.degToRad(-200);
 scene.backgroundIntensity=.85;scene.environmentIntensity=.75;
});
const sun=new THREE.DirectionalLight(0xffa766,3.2);sun.position.set(2.2,1.2,1.2);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.1,far:10});sun.shadow.bias=-.0004;
scene.add(sun);
const rim=new THREE.SpotLight(0xffc79a,14,8,.6,.6);rim.position.set(-.6,1.0,-1.6);rim.target.position.set(0,.38,0);scene.add(rim,rim.target);
scene.add(new THREE.HemisphereLight(0x9fb7e0,0x2b2026,.35));

// ---- assets -------------------------------------------------------------------
const gl=new GLTFLoader();let bust:THREE.Object3D|null=null;const pickables:THREE.Object3D[]=[];
const loadGLB=(n:string)=>new Promise<THREE.Object3D>((ok,no)=>gl.load(`/models/hero/${n}.glb`,g=>ok(g.scene),undefined,no));
Promise.all(['marble_bust_01','coast_rocks_02','coastal_cliff_01'].map(loadGLB)).then(([b,r,c])=>{
 for(const o of [b,r,c])o.traverse(m=>{if((m as THREE.Mesh).isMesh){m.castShadow=m.receiveShadow=true;}});
 b.traverse(m=>{const mm=m as THREE.Mesh;if(mm.isMesh){const mat=mm.material as THREE.MeshStandardMaterial;liquidStone(mat);pickables.push(mm);}});
 bust=b;scene.add(b,r,c);document.body.classList.add('ready');
}).catch(e=>{console.error(e);document.body.insertAdjacentHTML('beforeend','<p class="tide-fallback">The scene failed to load. <a href="">Retry</a></p>');});

// ---- cameras + beats ----------------------------------------------------------
const beats=document.querySelectorAll<HTMLElement>('.tide-beat');const dots=document.querySelectorAll<HTMLButtonElement>('.tide-dots button');
let cams:Cam[]=[];let pos=0;                                // timeline position in ms; beats at 0/1000/2000
const STOPS=[0,1000,2000];
fetch('/models/hero/cameras.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('cameras '+r.status);return r.json();}).then(j=>{cams=[j.wide_28,j.portrait_85,j.profile_50];apply();}).catch(e=>console.warn(e));
const P=new THREE.Vector3(),T=new THREE.Vector3(),A=new THREE.Vector3(),B=new THREE.Vector3();
function apply(){
 if(!cams.length)return;
 const f=pos/1000,i=Math.min(cams.length-2,Math.floor(f)),k=f-i;
 const a=cams[i],b=cams[i+1];if(!a||!b)return;
 // arc rather than linear dolly: push through a midpoint lifted slightly and pulled toward the subject
 A.fromArray(a.position);B.fromArray(b.position);P.lerpVectors(A,B,k);
 const lift=Math.sin(k*Math.PI);P.y+=lift*.08;P.lerp(T.set(0,.4,0),lift*.12);
 T.lerpVectors(A.fromArray(a.target),B.fromArray(b.target),k);
 base.copy(P);aim.copy(T);camera.fov=THREE.MathUtils.lerp(a.vfov_deg,b.vfov_deg,k*k*(3-2*k));camera.updateProjectionMatrix();
 const on=Math.round(f);beats.forEach((e,j)=>e.classList.toggle('on',j===on&&Math.abs(f-on)<.35));dots.forEach((d,j)=>d.classList.toggle('on',j===on));
}
const base=new THREE.Vector3(),aim=new THREE.Vector3();
const nav=new GestureNav({stops:STOPS,position:()=>pos,seek:ms=>{pos=ms;apply();}});
addEventListener('wheel',e=>{if(e.ctrlKey)return;if(nav.wheel(e.deltaY,e.deltaMode))e.preventDefault();},{passive:false});
addEventListener('keydown',e=>{
 if(['ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();nav.step(1);}
 else if(['ArrowUp','PageUp'].includes(e.key)){e.preventDefault();nav.step(-1);}
 else if(e.key==='Home')nav.goto(0);else if(e.key==='End')nav.goto(STOPS.length-1);
});
dots.forEach(d=>d.addEventListener('click',()=>nav.goto(+d.dataset.go!)));
let ty=0;addEventListener('touchstart',e=>{ty=e.touches[0].clientY;},{passive:true});
addEventListener('touchend',e=>{const dy=ty-e.changedTouches[0].clientY;if(Math.abs(dy)>40)nav.step(dy>0?1:-1);},{passive:true});

// ---- pointer input -------------------------------------------------------------
const lastW=new THREE.Vector3();
canvas.addEventListener('pointermove',e=>{
 ptr.ndc.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);
});
canvas.addEventListener('pointerdown',()=>{ptr.press=1;});
addEventListener('pointerup',()=>{ptr.press=0;});
canvas.addEventListener('pointerleave',()=>ptr.ndc.set(9,9));
const plane=new THREE.Plane(new THREE.Vector3(0,1,0),.1),hitW=new THREE.Vector3();

// ---- loop ---------------------------------------------------------------------
const clock=new THREE.Clock();let force=0,ripple=0;const par=new THREE.Vector2();const tmp=new THREE.Vector3();
function frame(){
 const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;
 // pointer raycast once per frame against the sculpture only (17k tris), then the water plane
 ray.setFromCamera(ptr.ndc,camera);
 const hit=pickables.length&&Math.abs(ptr.ndc.x)<2?ray.intersectObjects(pickables,false)[0]:undefined;
 let target=0;
 if(hit){tmp.copy(hit.point).sub(lastW);const v=Math.min(tmp.length()/Math.max(dt,1e-3),3);ptr.vel+= (v-ptr.vel)*.3;
  U.uDir.value.lerp(tmp.normalize(),.25);U.uHit.value.lerp(hit.point,.5);lastW.copy(hit.point);target=.35+ptr.vel*.35+ptr.press*.9;}
 // critically-damped-ish response: fast attack, slow elastic release
 force+=(Math.min(target,1.6)-force)*(target>force?1-Math.exp(-dt*22):1-Math.exp(-dt*3.2));
 U.uForce.value=reduced?0:force;U.uTime.value=t;
 if(ray.ray.intersectPlane(plane,hitW)&&!hit){wm.uniforms.uHit.value.lerp(new THREE.Vector2(hitW.x,hitW.z),.35);ripple=Math.min(1,ripple+dt*4*(ptr.press+.4));}
 else ripple=Math.max(0,ripple-dt*.8);
 wm.uniforms.uAmp.value=reduced?0:ripple;wm.uniforms.uTime.value=t;
 // camera: authored pose + subtle pointer parallax + breathing drift
 par.lerp(Math.abs(ptr.ndc.x)<2?ptr.ndc:par.set(0,0),.04);
 camera.position.copy(base);if(!reduced){camera.position.x+=par.x*.035+Math.sin(t*.21)*.006;camera.position.y+=par.y*.02+Math.sin(t*.33)*.004;}
 camera.lookAt(aim);
 if(bust&&!reduced)bust.rotation.y=Math.sin(t*.17)*.025+par.x*.04; // the head barely turns toward you
 renderer.render(scene,camera);
}
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;
 // keep portrait framing on narrow screens by widening the fov
 camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
document.addEventListener('visibilitychange',()=>renderer.setAnimationLoop(document.hidden?null:frame));
renderer.setAnimationLoop(frame);
(window as any).__tide={nav,get pos(){return pos;},get force(){return force;},renderer};
