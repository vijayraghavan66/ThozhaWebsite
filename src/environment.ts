import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
/**
 * "The Hall" — an obsidian nave of brushed-titanium fins converging on one horizontal line of light.
 * Monochrome by design: obsidian, titanium, off-white; a single cold violet accent lives only in the
 * figure's internal signal. Everything here is procedural and instanced (2 draw calls for 96 fins).
 */
export function environment(){
 const stage=new T.Group();
 const floorU={uTime:{value:0},uHit:{value:new T.Vector3(0,0,40)},uImpact:{value:0},uLight:{value:1},uDark:{value:0}};
 const floor=new T.Mesh(new T.PlaneGeometry(80,120),new T.ShaderMaterial({uniforms:floorU,
  vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader:`varying vec3 w;uniform vec3 uHit;uniform float uTime,uImpact,uLight,uDark;
  float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  void main(){
   vec2 q=w.xz;float r=length(q);
   // polished obsidian: a long reflection of the horizon slit and of the pool of light under the figure
   float streak=exp(-abs(q.x)*3.2)*smoothstep(-40.,-6.,q.y)*.55;
   float pool=exp(-r*r*.16);
   float brushed=.5+.5*sin(q.x*340.+h(floor(q*vec2(3.,.4)))*6.);
   float seam=smoothstep(.985,1.,max(abs(fract(q.x/2.4)-.5),abs(fract(q.y/2.4)-.5))*2.);
   float d=distance(q,uHit.xz);float ripple=sin(d*14.-uTime*5.)*exp(-d*1.6)*uImpact;
   vec3 c=vec3(.018,.019,.022);
   c+=vec3(.78,.80,.84)*(streak*(.75+.25*brushed)+pool*.22)*uLight;
   c+=vec3(.55,.57,.62)*max(0.,ripple)*.16;
   c*=1.-seam*.5;c*=1.-smoothstep(8.,34.,r)*.85;c*=1.-uDark*.7;
   gl_FragColor=vec4(c,1.);
  }`}));
 floor.rotation.x=-Math.PI/2;stage.add(floor);

 // Instanced fins: two converging rows plus a high clerestory row, all one material.
 const titanium=new T.MeshStandardMaterial({color:0x16171a,metalness:.7,roughness:.48,envMapIntensity:.22});
 const finMat=titanium.clone();finMat.transparent=true;
 const fins=new T.InstancedMesh(new T.BoxGeometry(.04,1,.9),finMat,96);const m=new T.Object3D();let k=0;
 for(let n=0;n<32;n++){const z=4-n*1.35,x=3.1+n*.018;for(const s of [-1,1]){m.position.set(s*x,5,z);m.scale.set(1,10+((n*7)%5)*.18,1);m.rotation.set(0,s*.42,0);m.updateMatrix();fins.setMatrixAt(k++,m.matrix);}
  m.position.set(0,9.6,z);m.scale.set(80,1,1);m.rotation.set(0,0,Math.PI/2);m.updateMatrix();fins.setMatrixAt(k++,m.matrix);}
 fins.count=k;stage.add(fins);

 // The horizon: a single line of light at the end of the nave.
 const slitU={uTime:{value:0},uOpen:{value:1}};
 const slit=new T.Mesh(new T.PlaneGeometry(14,3),new T.ShaderMaterial({uniforms:slitU,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform float uTime,uOpen;void main(){float y=abs(v.y-.5);float x=abs(v.x-.5);
   float core=exp(-y*y*9000.)*(1.-smoothstep(.1,.5,x));float halo=exp(-y*40.)*(1.-smoothstep(0.,.5,x))*.22;
   gl_FragColor=vec4(vec3(.93,.94,.97),(core+halo)*uOpen*(.94+.06*sin(uTime*.7)));}`}));
 slit.position.set(0,.55,-40);stage.add(slit);

 // Overhead cone: a soft, cold key falling on the figure. Additive volume plane, always faces camera horizontally.
 const coneU={uStrength:{value:.5}};
 const cone=new T.Mesh(new T.CylinderGeometry(.35,2.2,9,48,1,true),new T.ShaderMaterial({uniforms:coneU,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  vertexShader:`varying float y;varying vec3 n,vw;void main(){y=uv.y;vec4 w=modelMatrix*vec4(position,1.);vw=normalize(cameraPosition-w.xyz);n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`varying float y;varying vec3 n,vw;uniform float uStrength;void main(){float edge=pow(abs(dot(n,vw)),2.2);gl_FragColor=vec4(vec3(.85,.88,.95),edge*y*y*.075*uStrength);}`}));
 cone.position.set(0,4.6,0);stage.add(cone);

 // Suspended dust that the cursor can part (screen-space force in shader).
 const N=1400,pos=new Float32Array(N*3),seed=new Float32Array(N);let s=917;const r=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<N;i++){pos[i*3]=(r()-.5)*12;pos[i*3+1]=r()*8;pos[i*3+2]=6-r()*30;seed[i]=r();}
 const dg=new T.BufferGeometry();dg.setAttribute('position',new T.BufferAttribute(pos,3));dg.setAttribute('aSeed',new T.BufferAttribute(seed,1));
 const dustU={uTime:{value:0},uCursor:{value:new T.Vector2(9,9)},uForce:{value:0},uAspect:{value:1},uPixel:{value:1}};
 const dust=new T.Points(dg,new T.ShaderMaterial({uniforms:dustU,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute float aSeed;uniform float uTime,uForce,uAspect,uPixel;uniform vec2 uCursor;varying float a;
  void main(){vec3 p=position;p.y+=mod(uTime*.05*(.3+aSeed),8.)-0.;p.y=mod(p.y,8.);p.x+=sin(uTime*.2+aSeed*30.)*.15;
   vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.);vec2 sc=c.xy/c.w;vec2 d=sc-uCursor;d.x*=uAspect;float l=length(d);
   vec2 dir=d/max(l,.02);dir.x/=uAspect;c.xy+=dir*exp(-l*l*26.)*(.05+uForce*.2)*c.w;
   gl_Position=c;a=(.25+.75*aSeed)*smoothstep(30.,4.,c.w)*(.6+exp(-l*l*20.)*1.6);gl_PointSize=(1.+aSeed*1.6)*uPixel*(3./max(1.,c.w*.25));}`,
  fragmentShader:`varying float a;void main(){vec2 v=gl_PointCoord-.5;float d=dot(v,v);if(d>.25)discard;gl_FragColor=vec4(vec3(.82,.84,.9),exp(-d*12.)*a*.32);}`}));
 dust.frustumCulled=false;stage.add(dust);

 const key=new T.SpotLight(0xf1f3f8,90,22,.42,.7,1.4);key.position.set(-2.6,8.5,3.2);key.target.position.set(0,3.2,0);
 const rim=new T.SpotLight(0xd8dcf2,120,18,.5,.6,1.5);rim.position.set(3.2,5.2,-4.5);rim.target.position.set(0,3,0);
 const cursorLight=new T.PointLight(0xe7e9f5,0,3.2,1.8);
 stage.add(key,key.target,rim,rim.target,cursorLight,new T.HemisphereLight(0x8a90a0,0x050506,.18));
 const practical=new T.Color();
 const wings=[-1,1].map(side=>{
  const wing=new T.Group();stage.add(wing);
  const blade=new T.Mesh(new T.BoxGeometry(.10,7.5,2.8),finMat);wing.add(blade);
  const strip=new T.Mesh(new T.BoxGeometry(.018,6.8,.028),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}));
  strip.position.set(-side*.056,0,1.34);wing.add(strip);
  return {wing,strip,side};
 });
 const bench=new T.Group();bench.position.set(-1.55,0,-10.5);bench.visible=false;stage.add(bench);
 const stand=new T.Mesh(new T.CylinderGeometry(.92,1.04,1.1,48),titanium);stand.position.y=.55;bench.add(stand);
 const top=new T.Mesh(new T.CylinderGeometry(.95,.95,.075,48),new T.MeshStandardMaterial({color:0x48433c,metalness:.35,roughness:.39}));top.position.y=1.12;bench.add(top);
 const worklight=new T.SpotLight(0xffd5a8,0,7,.50,.82,1.7);worklight.position.set(0,3.42,0);worklight.target.position.set(0,1,0);bench.add(worklight,worklight.target);
 const loadPractical=()=>new GLTFLoader().loadAsync('/models/practical/lamp.gltf');
 const fog=new T.FogExp2(0x060708,.026);
 function dress(hall:number,time:number,hit:T.Vector3,impact:number,dark:number,cursor:T.Vector2,force:number,aspect:number,pixel:number,opening:number,work:number){
  finMat.opacity=hall;fins.visible=hall>.02;cone.visible=hall>.02;fog.density=.012+.014*hall;
  bench.visible=work>.05;worklight.intensity=22*work;
  for(const {wing,strip,side} of wings){
   wing.visible=dark<.55&&hall>.02;
   wing.position.set(side*(2.25+1.16*opening),3.6,-3.6-1.4*opening);
   wing.rotation.y=side*(.42+.96*opening);
   strip.material.color.copy(practical).multiplyScalar(.32+opening*.32);
  }
  floorU.uTime.value=time;floorU.uHit.value.copy(hit);floorU.uImpact.value=impact;floorU.uDark.value=Math.max(dark,1-hall);
  slitU.uTime.value=time;slitU.uOpen.value=(1-dark*.6)*hall;coneU.uStrength.value=(.5+.5*(1-dark))*hall;
  dustU.uTime.value=time;dustU.uCursor.value.copy(cursor);dustU.uForce.value=force;dustU.uAspect.value=aspect;dustU.uPixel.value=pixel;
  cursorLight.position.copy(hit);cursorLight.intensity=hit.z>15?0:2+impact*6;
 }
 return {stage,fog,dress,key,rim,practical,bench,loadPractical};
}
