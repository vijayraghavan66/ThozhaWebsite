import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** Tube with a light pulse that travels along its length; uGrow reveals it progressively. */
function thread(points:T.Vector3[],radius:number,tint:number){
 const u={uTime:{value:0},uGrow:{value:1},uAlpha:{value:1},uSpeed:{value:.35},uColor:{value:new T.Color(tint)}};
 const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),64,radius,5),new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying float s;void main(){s=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float s;uniform float uTime,uGrow,uAlpha,uSpeed;uniform vec3 uColor;void main(){if(s>uGrow)discard;
   float pulse=pow(max(0.,sin((s-uTime*uSpeed)*18.)),30.);float tip=smoothstep(uGrow-.04,uGrow,s)*step(uGrow,.999);
   gl_FragColor=vec4(uColor,(.16+pulse*.9+tip*1.2)*uAlpha);}`}));
 return {mesh,u};
}
const metal=(c:number,r=.26)=>new T.MeshStandardMaterial({color:c,metalness:.95,roughness:r,transparent:true});
export const agentNames=['Research','Design & build','Verification'] as const;
export function systems(){
 const root=new T.Group();
 // ── Two minds (scene 02): Voice = concentric titanium apertures breathing outward;
 //    Execution = a precise column of machined plates indexing one step at a time.
 const minds=new T.Group();minds.position.set(-1.1,3.7,-1.6);minds.scale.setScalar(.55);root.add(minds);
 const voice=new T.Group(),exec=new T.Group();voice.position.x=-.62;exec.position.x=.62;minds.add(voice,exec);
 const threads:ReturnType<typeof thread>[]=[];
 for(let k=0;k<3;k++){const t=thread([v(-.62,0,0),v(0,.18-k*.18,.25),v(.62,0,0)],.0035,k===1?0xb9b1ff:0xdfe2ea);t.u.uSpeed.value=.25+k*.08;minds.add(t.mesh);threads.push(t);}
 // ── Agents (scenes 03–07): three satellites tethered to the chest.
 const agents=new T.Group();root.add(agents);
 const sats:T.Group[]=[];const tethers:ReturnType<typeof thread>[]=[];
 const anchors=[v(-1.6,4.4,-.6),v(1.7,3.9,-.9),v(.1,5.05,-1.5)];
 anchors.forEach((a,i)=>{const s=new T.Group();s.position.copy(a);s.userData.index=i;agents.add(s);sats.push(s);
  const t=thread([v(0,3.2,0),a.clone().lerp(v(0,3.2,0),.5).add(v(0,.5,.3)),a],.004,i===2?0xb9b1ff:0xe4e6ee);agents.add(t.mesh);tethers.push(t);});
 // ── Learning (scene 09): five nodes on the floor ring; approved path grows between them.
 const learning=new T.Group();root.add(learning);
 const nodePos=[0,1,2,3,4].map(i=>{const a=-Math.PI*.9+i*Math.PI*.45;return v(Math.cos(a)*1.9,.06,Math.sin(a)*1.25+.4);});
 const nodeMat=new T.MeshBasicMaterial({color:0xe9ebf2,transparent:true});
 const nodes=nodePos.map((p,i)=>{const n=new T.Mesh(new T.TorusGeometry(.13,.006,6,48),nodeMat.clone());n.rotation.x=Math.PI/2;n.position.copy(p);n.userData.index=i;learning.add(n);return n;});
 const links=nodePos.slice(1).map((p,i)=>{const a=nodePos[i];const t=thread([a,a.clone().lerp(p,.5).add(v(0,.55,0)),p],.006,0xc9c3ff);t.u.uGrow.value=0;learning.add(t.mesh);return t;});
 let path=0,grow=0;
 // Fallback geometry so nothing is empty if the GLBs fail; replaced on load.
 const fallback=(r:number)=>new T.Mesh(new T.TorusGeometry(r,.02,8,96),metal(0x9da2aa));
 for(let k=0;k<6;k++){const m=fallback(.12+k*.07);voice.add(m);}
 for(let k=0;k<7;k++){const m=new T.Mesh(new T.CylinderGeometry(.3,.3,.03,6),metal(0x7d828a,.34));m.position.y=(k-3)*.11;exec.add(m);}
 sats.forEach(s=>{const m=fallback(.16);s.add(m);});
 // ── Voice ribbon (Act II): a thin elastic sheet that leaves the mouth. Amplitude comes from the
 //    analysed speech; the cursor bends it with a Gaussian well that springs back (per-vertex, in shader).
 const ru={uTime:{value:0},uAmp:{value:0},uAlpha:{value:0},uHit:{value:new T.Vector3(40,40,40)},uBend:{value:0},uOrigin:{value:new T.Vector3()}};
 const ribbon=new T.Mesh(new T.PlaneGeometry(2.4,.22,360,6),new T.ShaderMaterial({uniforms:ru,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  vertexShader:`uniform float uTime,uAmp,uBend;uniform vec3 uHit,uOrigin;varying float vS,vE;
  void main(){vec3 p=position;float s=uv.x;vS=s;vE=abs(uv.y-.5)*2.;
   float env=smoothstep(0.,.12,s)*(1.-smoothstep(.75,1.,s));
   float w=sin(s*22.-uTime*5.)*.55+sin(s*47.-uTime*8.3)*.25+sin(s*9.+uTime*1.7)*.2;
   p.y=p.y*(.25+uAmp*1.6*env)+w*env*(.025+uAmp*.22);p.z+=sin(s*6.+uTime*.8)*.08*env;
   vec4 wp=modelMatrix*vec4(p,1.);vec3 d=wp.xyz-uHit;float r=length(d);float g=exp(-r*r*5.);
   wp.xyz+=normalize(d+vec3(0.,.001,0.))*g*.28*uBend;vE+=g*uBend*.4;
   gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader:`uniform float uAlpha,uAmp;varying float vS,vE;void main(){float a=(1.-smoothstep(.2,1.,vE))*smoothstep(0.,.08,vS)*(1.-smoothstep(.7,1.,vS));
   gl_FragColor=vec4(mix(vec3(.88,.9,.96),vec3(.78,.74,1.),vE*.6),a*uAlpha*(.18+uAmp*.7));}`}));
 ribbon.frustumCulled=false;ribbon.renderOrder=5;root.add(ribbon);
 async function load(signal:AbortSignal){
  const geo=async(name:string)=>{const r=await fetch(`/models/${name}.glb`,{signal});if(!r.ok)throw Error(name);
   const {scene}=await new GLTFLoader().parseAsync(await r.arrayBuffer(),'');scene.updateMatrixWorld(true);
   const mesh=scene.getObjectByProperty('isMesh',true) as T.Mesh;const g=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);g.center();return g;};
  const [aperture,loom,iris]=await Promise.all(['aperture','loom','iris'].map(geo));
  if(signal.aborted)return;
  const swap=(group:T.Object3D,make:(k:number)=>T.Object3D,n:number)=>{group.children.slice().forEach(c=>{group.remove(c);(c as T.Mesh).geometry?.dispose();});for(let k=0;k<n;k++)group.add(make(k));};
  swap(voice,k=>{const m=new T.Mesh(aperture,metal(0x5d6067,.32+k*.03));m.scale.setScalar(.28+k*.13);return m;},6);
  swap(exec,k=>{const m=new T.Mesh(loom,metal(0x3c3f45,.38));m.scale.setScalar(.42);m.position.y=(k-3)*.12;return m;},7);
  sats.forEach((s,i)=>swap(s,k=>{const m=new T.Mesh(k?aperture:iris,metal(k?0xc8cbd2:0x6f747c,.22));m.scale.setScalar(k?.32:.17);return m;},2));
 }
 const fades=new WeakMap<T.Material,number>();
 function weight(o:T.Object3D,w:number){o.visible=w>.01;if(!o.visible)return;o.traverse(c=>{const m=(c as T.Mesh).material as T.Material|undefined;if(!m)return;
  if('uniforms' in m&&(m as T.ShaderMaterial).uniforms.uAlpha){(m as T.ShaderMaterial).uniforms.uAlpha.value=w;return;}
  if(!fades.has(m))fades.set(m,m.opacity);m.opacity=w*fades.get(m)!;});}
 // Spring-mass offsets per satellite: dragged objects follow the hand with weight; released ones
 // swing back toward their anchor (stiffness 38, damping 7 → one soft overshoot, then rest).
 const off=sats.map(()=>new T.Vector3()),vel=sats.map(()=>new T.Vector3()),pull=new T.Vector3(),tmp=new T.Vector3();
 let held=-1;const grab=new T.Vector3();
 function update(t:number,dt:number,w:{minds:number,agents:number,learning:number,voice:number},selected:number,chest:T.Vector3,cursor?:T.Vector3,force=0,amp=0,head?:T.Vector3){
  ribbon.visible=w.voice>.01;ru.uAlpha.value=w.voice;ru.uTime.value=t;ru.uAmp.value=T.MathUtils.damp(ru.uAmp.value,amp,14,dt);
  if(head)ribbon.position.set(head.x+1.35,head.y-.12,head.z+.25);
  ru.uHit.value.copy(cursor??ru.uHit.value.set(40,40,40));ru.uBend.value=T.MathUtils.damp(ru.uBend.value,cursor?.6+force*1.4:0,cursor?10:3,dt);
  weight(minds,w.minds);weight(agents,w.agents);weight(learning,w.learning);
  voice.children.forEach((c,k)=>{c.rotation.set(Math.PI/2+Math.sin(t*.4+k)*.25,0,t*(.1+k*.03)*(k%2?1:-1));const s=1+Math.sin(t*1.3-k*.6)*.04;c.scale.setScalar((.28+k*.13)*s);});
  exec.children.forEach((c,k)=>{const step=Math.floor(t*.8+k*.37);c.rotation.y=T.MathUtils.damp(c.rotation.y,step*Math.PI/3,6,dt);});
  threads.forEach(th=>th.u.uTime.value=t);tethers.forEach(th=>th.u.uTime.value=t);links.forEach(l=>l.u.uTime.value=t);
  // satellites unfold from the chest as agents weight rises
  const h=Math.min(dt,1/30);
  sats.forEach((s,i)=>{s.position.lerpVectors(chest,anchors[i],T.MathUtils.smoothstep(w.agents,0,.9));s.position.y+=Math.sin(t*.8+i*2)*.06;
   if(i===held){pull.copy(grab).sub(s.position).sub(off[i]).multiplyScalar(90);vel[i].add(pull.multiplyScalar(h)).multiplyScalar(Math.exp(-h*12));}
   else{pull.copy(off[i]).multiplyScalar(-38);if(cursor){tmp.copy(s.position).add(off[i]).sub(cursor);const d=tmp.length();if(d<1.1)pull.addScaledVector(tmp.normalize(),(1.1-d)*(6+force*30));}
    vel[i].addScaledVector(pull,h).multiplyScalar(Math.exp(-h*7));}
   off[i].addScaledVector(vel[i],h).clampLength(0,2.4);s.position.add(off[i]);
   s.rotation.set(t*.3+i+vel[i].y*.4,t*.45+vel[i].x*.4,vel[i].z*.3);const target=i===selected?1.35:1;s.scale.setScalar(T.MathUtils.damp(s.scale.x,target,6,dt));});
  tethers.forEach((th,i)=>th.u.uGrow.value=T.MathUtils.smoothstep(w.agents,.2,1)*(i===selected?1:.85));
  grow=T.MathUtils.damp(grow,path,3.2,dt);
  links.forEach((l,i)=>l.u.uGrow.value=T.MathUtils.clamp(grow-i,0,1));
  nodes.forEach((n,i)=>{const lit=grow>i-.05;(n.material as T.MeshBasicMaterial).color.setScalar(lit?1:.35);n.scale.setScalar(lit?1.25:1);});
 }
 return {root,load,update,sats,nodes,hold(i:number,p?:T.Vector3){held=i;if(p)grab.copy(p);},setPath(n:number){path=T.MathUtils.clamp(n,0,4);}};
}
export function disposeTree(root:T.Object3D){const g=new Set<T.BufferGeometry>(),m=new Set<T.Material>();root.traverse(o=>{const x=o as T.Mesh;if(x.geometry)g.add(x.geometry);if(x.material)(Array.isArray(x.material)?x.material:[x.material]).forEach(y=>m.add(y));});g.forEach(x=>x.dispose());m.forEach(x=>x.dispose());}
