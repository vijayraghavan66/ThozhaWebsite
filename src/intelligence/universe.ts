import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import {galacticDisc,opticalPass} from '../cinema/galaxy';
import {flowField} from '../fluid';

const stops=[[-1.9,2.35,10, .4,1.65,0,45],[-1.15,2.1,7,.1,1.75,-.6,47],[1,5,3.1,0,.2,-4,51],[.3,3.5,3.7,0,0,-4,51],[0,6.2,7.8,0,0,-4,48],[-1.4,2.66,5.8,.1,1.87,-.4,43],[0,2.9,7,0,1.4,0,43],[1.3,2.4,6.3,.2,1.4,0,46],[-1,5.1,6.8,0,0,-4,48],[0,2.8,6.5,0,1.35,0,44],[-.9,2.7,7,0,1.5,0,46],[0,5.4,6.7,0,0,-4,48],[-1.8,2.2,9.2,.4,1.65,0,45]];
const galaxies=new Set([1,2,3,4,8,11]);
const colors=[new T.Color(0xffc078),new T.Color(0x71ded6),new T.Color(0xd6a6ff)];
const positions=[new T.Vector3(-2.45,.25,-2.65),new T.Vector3(1.8,.17,-3.15),new T.Vector3(.95,.37,-6.55)];
const mix=T.MathUtils.lerp, clamp=T.MathUtils.clamp;
const ease=(x:number)=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const vertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
function starTexture(){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d')!;const g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.14,'rgba(255,255,255,.74)');g.addColorStop(.32,'rgba(255,255,255,.16)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);}
export function universe(canvas:HTMLCanvasElement,markers:HTMLButtonElement[],failure:()=>void){
 const cinema=document.body.classList.contains('cinema');
 const r=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
 r.toneMapping=T.AgXToneMapping;r.toneMappingExposure=cinema?1.04:1.14;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
 const small=matchMedia('(max-width:700px)').matches||new URLSearchParams(location.search).get('quality')==='low';
 r.transmissionResolutionScale=small?.46:.72;
 const camera=new T.PerspectiveCamera(45,1,.065,140),observatory=new T.Scene(),space=new T.Scene(),desk=new T.Scene();
 const field=flowField(r,small?64:108),pointer=new T.Vector2(5,5),prior=new T.Vector2(5,5),spark=starTexture(),hit=new T.Vector3(),ray=new T.Raycaster();
 const shared={point:{value:pointer},force:{value:0},time:{value:0},flow:{value:field.texture},phase:{value:0}};
 let width=1,height=1,inside=false,down=false,last=0,selected=0,drag=-1,disposed=false,sample=0;
 const energy=new T.Vector3(), offsets=positions.map(()=>new T.Vector3()), velocities=positions.map(()=>new T.Vector3());
 const toSize=()=>{width=canvas.clientWidth;height=canvas.clientHeight;r.setPixelRatio(Math.min(devicePixelRatio,small?1.35:1.6));r.setSize(width,height,false);camera.aspect=width/height;};
 const observer=new ResizeObserver(toSize);observer.observe(canvas);toSize();
 for(const [s,c] of [[observatory,0x1b3447],[desk,0x132331]] as const){s.background=new T.Color(c);s.fog=new T.FogExp2(c,.034);s.add(new T.HemisphereLight(0xc5e1ff,0x97624d,2));const sun=new T.DirectionalLight(0xffcaa5,3.4);sun.position.set(3.5,6,1.5);sun.castShadow=true;sun.shadow.mapSize.set(small?512:1024,small?512:1024);Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7});sun.shadow.normalBias=.025;s.add(sun);}
 new HDRLoader().load('/models/hero/belfast_sunset_1k.hdr',t=>{if(disposed){t.dispose();return;}t.mapping=T.EquirectangularReflectionMapping;observatory.environment=desk.environment=t;observatory.environmentIntensity=.83;desk.environmentIntensity=.75;},undefined,()=>{});
 const physical=(color:number,roughness:number,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const floor=physical(0x485252,.42,.25), brass=physical(0xb27b4d,.35,.65), dark=physical(0x1d313c,.43,.32);
 function box(s:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;q.receiveShadow=true;s.add(q);return q;}
 box(observatory,26,.25,28,0,-.13,-4,floor);box(desk,28,.28,28,0,-.16,-2,floor);
 const pool=new Reflector(new T.PlaneGeometry(5.5,12),{color:0x638b8c,textureWidth:small?360:700,textureHeight:small?220:420,multisample:0});pool.rotation.x=-Math.PI/2;pool.position.set(.02,.015,-.4);observatory.add(pool);
 const gal=new GLTFLoader();gal.load('/models/optics/chamber.glb',g=>{if(disposed)return;const room=new T.Group();g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(o instanceof T.Mesh&& !Array.isArray(o.material)&&/^(Limestone|Sandstone|Basalt)$/.test(o.material.name)){const piece=new T.Mesh(o.geometry,o.material);piece.applyMatrix4(o.matrixWorld);piece.receiveShadow=true;room.add(piece);}});room.rotation.y=Math.PI*.5;room.position.set(4.7,0,-8.8);room.scale.setScalar(.62);observatory.add(room);},undefined,()=>{});
 const planet=new T.Mesh(new T.SphereGeometry(6,64,40),new T.ShaderMaterial({vertexShader:`varying vec3 n,p;void main(){n=normalize(mat3(modelMatrix)*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 n,p;void main(){float cloud=.52+.25*sin(p.y*1.3+sin(p.z*.8)*1.3)+.10*sin(p.y*4.2+p.x*1.1+sin(p.z*1.3)*2.)+.045*sin(p.y*8.+sin(p.x*2.2)*3.+p.z*2.7);float sun=max(0.,dot(normalize(n),normalize(vec3(-.8,.44,.72))));float rim=pow(1.-abs(n.z),2.);vec3 c=mix(vec3(.015,.09,.14),vec3(.28,.59,.66),cloud*.69);gl_FragColor=vec4(c*(.25+sun)+rim*vec3(.15,.19,.2),1.);}` }));planet.position.set(6,4.5,-20);observatory.add(planet);
 const optics=new T.Group();optics.position.set(1.15,2.05,-.55);observatory.add(optics);
 const glass=new T.MeshPhysicalMaterial({color:0x87d9ce,roughness:.135,transmission:.92,thickness:.63,ior:1.45,dispersion:.075,clearcoat:.7,attenuationDistance:2,attenuationColor:new T.Color(0x6bc3bc)});
 const proxy=physical(0x6daea4,.22,.7);
 const reflect=pool.onBeforeRender;pool.onBeforeRender=function(...args){for(const c of optics.children)if(c instanceof T.Mesh)c.material=proxy;try{reflect.apply(this,args);}finally{for(const c of optics.children)if(c instanceof T.Mesh)c.material=glass;}};
 glass.onBeforeCompile=s=>{Object.assign(s.uniforms,shared);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 point;uniform float force,time;').replace('#include <begin_vertex>',`#include <begin_vertex>
 vec4 proj=projectionMatrix*modelViewMatrix*vec4(position,1.); vec2 off=proj.xy/max(proj.w,.1)-point;
 float d=length(off); transformed+=normal*(exp(-d*d*10.)*sin(d*19.-time*7.)*force*.13);`);};
 for(let i=0;i<3;i++){const pts:T.Vector3[]=[];for(let j=0;j<=128;j++){const a=j/128*Math.PI*2;const b=a+i*2.0944;const rho=1.05+.15*Math.cos(a*3+i);pts.push(new T.Vector3(Math.cos(a)*rho,Math.sin(a)*rho,.38*Math.sin(b*2)+.13*Math.cos(a*3)));}const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.slice(0,-1),true),144,.105+i*.017,14,true),glass);m.rotation.set(.6+i*.48,.3+i*.70,.21*i);optics.add(m);}
 const plinth=new T.Mesh(new T.CylinderGeometry(.73,1.02,.46,64),dark);plinth.position.set(1.15,.25,-.55);plinth.receiveShadow=true;plinth.castShadow=true;observatory.add(plinth);
 for(let i=-3;i<=3;i++)for(const s of [observatory,desk]){box(s,.15,7,.28,i*2.5,3.4,-9,brass);box(s,1.9,.045,.12,i*2.5,.06,-5.5,dark);}
 const legacyDesk=new T.Group();desk.add(legacyDesk);
 // A practical workstation with a real interactive HTML surface in front of it.
 box(legacyDesk,7,.18,2.25,0,.82,.15,dark);for(const x of [-3.1,3.1])box(legacyDesk,.36,.82,1.65,x,.42,.15,brass);
 box(legacyDesk,5,2.62,.17,0,2.29,-.31,dark);const display=document.createElement('canvas');display.width=1024;display.height=512;const pen=display.getContext('2d')!;const displayMap=new T.CanvasTexture(display);displayMap.colorSpace=T.SRGBColorSpace;const glow=new T.MeshBasicMaterial({map:displayMap,toneMapped:false});const monitor=new T.Mesh(new T.PlaneGeometry(4.9,2.51),glow);monitor.position.set(0,2.29,-.199);legacyDesk.add(monitor);
 let screenKey='';function displayFrame(act:number,title:string,note:string){const key=`${act}/${title}/${note}`;if(screenKey===key)return;screenKey=key;if(cinema){
  const research=/scout|reference/i.test(title),archive=/indexer|sorter|archive/i.test(title),proof=act===9||title==='Verifier';
  pen.fillStyle='#101b20';pen.fillRect(0,0,1024,512);
  pen.fillStyle='#d4b27d';pen.font='20px monospace';pen.fillText(proof?'03 / INDEPENDENT REVIEW':research?'01 / REFERENCE ARCHIVE':archive?'01 / INVENTORY':'02 / PROJECT STUDIO',42,57);
  pen.strokeStyle='#86aaa06b';pen.beginPath();pen.moveTo(42,80);pen.lineTo(982,80);pen.stroke();
  pen.fillStyle='#e9e1cd';pen.font='63px Georgia';pen.fillText(title,42,160,940);
  const rows=proof?[['01','DRAFT RULE'],['02','CORRECTED OUTPUT'],['03',note]]:research?[['01','Lunar phases'],['02','Synchronous rotation'],['03','Orbital alignment']]:archive?[['01','Images / JPG'],['02','Data / CSV'],['03','Notes / Markdown']]:[['01','index.html'],['02','Start · pause · reset'],['03',note]];
  rows.forEach(([id,text],i)=>{const y=230+i*67;pen.fillStyle=i%2?'#18282d':'#21343a';pen.fillRect(42,y,940,55);pen.fillStyle='#d4b27d';pen.font='18px monospace';pen.fillText(id,60,y+34);pen.fillStyle='#e9e1cd';pen.font='23px monospace';pen.fillText(text,129,y+34,810);});
  displayMap.needsUpdate=true;return;
 }const grad=pen.createLinearGradient(0,0,1024,512);grad.addColorStop(0,'#112231');grad.addColorStop(1,'#244057');pen.fillStyle=grad;pen.fillRect(0,0,1024,512);pen.strokeStyle='#779b9e';pen.strokeRect(30,30,964,452);pen.fillStyle='#acdacf';pen.font='25px monospace';pen.fillText('THOZHA / LOCAL WORKSPACE',62,91);pen.fillStyle='#f1d9b7';pen.font='64px Georgia';pen.fillText(title,62,235,885);pen.fillStyle='#aac6cf';pen.font='30px monospace';pen.fillText(note,64,305,880);pen.strokeStyle='#84b8b9';for(let k=0;k<3;k++){const y=379+k*19;pen.beginPath();pen.moveTo(65,y);pen.lineTo(280-k*33,y);pen.stroke();}displayMap.needsUpdate=true;}box(legacyDesk,.18,.5,.24,0,1.07,-.25,brass);
 for(let i=0;i<34;i++)box(legacyDesk,.073,.035,.077,(i%17-8)*.13,.94,.59+Math.floor(i/17)*.115,physical(i%6===0?0xb89478:0x5e7187,.37,.3));
 if(cinema)gal.load('/models/cinema/studio.glb',g=>{
  if(disposed){g.scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});return;}
  g.scene.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  legacyDesk.visible=false;desk.add(g.scene);
  const screen=new T.Mesh(new T.PlaneGeometry(4.35,2.18),glow);screen.position.set(0,2.25,-.298);desk.add(screen);
 },undefined,()=>{});
 space.background=new T.Color(0x090e1e);
 let seed=4491;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function stars(count:number,haze=false){const p=[],c=[],sizes=[],states=[];for(let i=0;i<count;i++){
  const bg=!haze&&i>count*.75,arm=i%4,a=arm*Math.PI*.5;const rad=Math.pow(random(),.8)*8.9;const sigma=(random()+random()+random()-1.5);const theta=a+Math.log(1+rad*.72)*1.93+sigma*(.52-rad*.025);
  const x=bg?(random()-.5)*74:Math.cos(theta)*rad+sigma*.33, z=bg?-8-random()*32:Math.sin(theta)*rad-4;
  p.push(x,bg?(random()-.5)*34:sigma*(.26+rad*.048),z);
  const k=arm%3;const col=colors[k].clone().lerp(new T.Color(0xffecd8),rad<1.7?.84:random()*.33);
  if(bg)col.setHex(i%3===0?0xd4dfed:0x90a3c0);c.push(col.r,col.g,col.b);sizes.push(haze?1.2+random()*2.8:.36+Math.pow(random(),7)*2);states.push(random());}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('aColor',new T.Float32BufferAttribute(c,3));geo.setAttribute('aSize',new T.Float32BufferAttribute(sizes,1));geo.setAttribute('aState',new T.Float32BufferAttribute(states,1));
  const mat=new T.ShaderMaterial({uniforms:{...shared,haze:{value:haze?1:0},sprite:{value:spark},density:{value:small?.78:1.}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`attribute vec3 aColor;attribute float aSize,aState;uniform vec2 point;uniform float force,time,haze,density,phase;uniform sampler2D flow;varying vec3 c;varying float strength;void main(){vec3 p=position;float radius=length(p.xz+vec2(0.,4.));float angle=.06*time/(1.+radius*.14);mat2 orbit=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));p.xz=orbit*(p.xz+vec2(0.,4.))-vec2(0.,4.);if(phase<.5){p.y+=sin(p.x*1.4+aState+time)*.27;p.z=mix(p.z,-3.+sin(p.x*.5+aState)*.8,.85);p.x*=1.45;}vec4 v=modelViewMatrix*vec4(p,1.);vec4 clip=projectionMatrix*v;vec2 uv=clip.xy/max(.1,clip.w);vec2 d=uv-point;float l=dot(d,d);vec2 wake=texture2D(flow,clamp(uv*.5+.5,0.,1.)).xy;vec2 tangent=vec2(-d.y,d.x);clip.xy+=(tangent*.61+d*.45)*force*exp(-l*9.)*clip.w+wake*.022*clip.w;gl_Position=clip;float near=clamp(12./max(-v.z,1.),.32,2.2);gl_PointSize=density*clamp(aSize*near*mix(2.5,16.,haze),1.2,54.);c=aColor;strength=mix(.38+pow(aState,3.)*.65,.117,haze)*smoothstep(.25,1.6,-v.z);}`,fragmentShader:`uniform sampler2D sprite;varying vec3 c;varying float strength;void main(){float a=texture2D(sprite,gl_PointCoord).a;gl_FragColor=vec4(c,a*strength);}`});space.add(new T.Points(geo,mat));}
 if(cinema){space.add(galacticDisc(pointer,shared.force,shared.phase,small));stars(small?6500:16000);}else{stars(small?11000:23500);stars(small?620:2000,true);}
 const lineMat=new T.LineBasicMaterial({color:0x84bfb6,opacity:.64,transparent:true});
 const lines=[new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:65},()=>new T.Vector3())),lineMat),new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:65},()=>new T.Vector3())),lineMat)];for(const l of lines){l.frustumCulled=false;space.add(l);}
 const stars3=positions.map((p,i)=>{const core=new T.Mesh(new T.IcosahedronGeometry(.115,2),new T.MeshBasicMaterial({color:colors[i]}));const halo=new T.Sprite(new T.SpriteMaterial({map:spark,color:colors[i],blending:T.AdditiveBlending,depthWrite:false}));core.position.copy(p);halo.scale.setScalar(1.65);core.add(halo);space.add(core);return core;});
 const a=new T.WebGLRenderTarget(1,1,{depthBuffer:true,type:T.HalfFloatType}),b=a.clone(),composite=new T.Scene(),comCam=new T.Camera();
 const lens={value:0},center={value:new T.Vector2(.56,.51)};
 const final=new T.ShaderMaterial({uniforms:{a:{value:a.texture},b:{value:b.texture},lens,center,aspect:{value:1},field:shared.flow},vertexShader:vertex,fragmentShader:cinema?opticalPass:`uniform sampler2D a,b,field;uniform float lens,aspect;uniform vec2 center;varying vec2 vUv;void main(){vec2 p=vUv-center;p.x*=aspect;float d=length(p);float radius=mix(-.14,2.35,lens);float edge=d-radius;float distort=sin(3.14159*lens)*exp(-edge*edge*48.)*.115;vec2 uv=vUv+(vUv-center)*distort/(.14+d);vec2 f=texture2D(field,vUv).xy;uv+=f*.009*sin(lens*3.14159);float m=1.-smoothstep(-.038,.026,edge);vec3 x=texture2D(a,uv).rgb,y=texture2D(b,vUv-(uv-vUv)*.9).rgb;vec3 col=mix(x,y,m);col+=vec3(.25,.56,.53)*exp(-edge*edge*1300.)*sin(lens*3.14159)*.23;gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}`});composite.add(new T.Mesh(new T.PlaneGeometry(2,2),final));
 const pickPlane=new T.Plane(new T.Vector3(0,1,0),-.23),projection=new T.Vector3();
 function updatePointer(e:PointerEvent){const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);inside=true;}
 canvas.addEventListener('pointermove',updatePointer);canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;updatePointer(e);down=true;canvas.setPointerCapture(e.pointerId);if(galaxies.has(sample)) {ray.setFromCamera(pointer,camera);ray.ray.intersectPlane(pickPlane,hit);let nearest=.82;stars3.forEach((m,i)=>{const d=m.position.distanceTo(hit);if(d<nearest){drag=i;nearest=d;}});}});
 const up=()=>{down=false;drag=-1;};canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',()=>{up();inside=false;});canvas.addEventListener('pointerleave',()=>{if(!down)inside=false;});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();dispose();failure();},{once:true});
 function dispose(){if(disposed)return;disposed=true;observer.disconnect();r.setAnimationLoop(null);field.dispose();if(cinema){const resources=new Set<T.BufferGeometry|T.Material|T.Texture>();for(const scene of [observatory,space,desk,composite])scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line){resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])resources.add(m);}});for(const item of [displayMap,spark,observatory.environment])if(item)resources.add(item);for(const item of resources)item.dispose();pool.dispose();a.dispose();b.dispose();}r.dispose();}
 const spaceScene=(i:number)=>galaxies.has(i)?space:i>=5&&i<=10?desk:observatory;
 const aim=new T.Vector3(),pathStart=new T.Vector3(),pathEnd=new T.Vector3(),handleA=new T.Vector3(),handleB=new T.Vector3();
 function arc(i:number,j:number,k:number){
  const a=stops[i],b=stops[j],spread=i===2||i===3?.65:.28;
  pathStart.set(a[0],a[1],a[2]);pathEnd.set(b[0],b[1],b[2]);
  handleA.copy(pathStart).lerp(pathEnd,.34);handleB.copy(pathStart).lerp(pathEnd,.68);
  if(i!==j){handleA.x+=spread;handleB.y+=spread*.4;}
  const u=1-k;camera.position.copy(pathStart).multiplyScalar(u*u*u).addScaledVector(handleA,3*u*u*k).addScaledVector(handleB,3*u*k*k).addScaledVector(pathEnd,k*k*k);
 }
 function view(i:number,j:number,k:number){const pos=stops[i],next=stops[j];const c=small?1.22:1;camera.position.set(mix(pos[0],next[0],k),mix(pos[1],next[1],k),mix(pos[2],next[2],k)+(c-1)*3);if(cinema){arc(i,j,k);camera.position.z+=(c-1)*3;if(i===4||i===8){const weight=i===j?1:1-k;camera.position.y+=2.4*weight;camera.position.z+=1.9*weight;}if(j!==i&&(j===4||j===8)){camera.position.y+=2.4*k;camera.position.z+=1.9*k;}}aim.set(mix(pos[3],next[3],k),mix(pos[4],next[4],k),mix(pos[5],next[5],k));camera.lookAt(aim);camera.fov=mix(pos[6],next[6],k)+(small?10:0);camera.updateProjectionMatrix();camera.updateMatrixWorld();}
 function draw(t:number,clock:number,choice:number,act:number,dt:number,quiet:boolean,connections:number,worked:number,workTitle:string,workNote:string){if(disposed||!width||!height)return;displayFrame(act,workTitle,workNote);sample=act;selected=choice;shared.phase.value=t;shared.time.value=quiet?0:clock;
  if(!inside&&!down)pointer.set(5,5);const speed=prior.x>2||pointer.x>2?0:prior.distanceTo(pointer);prior.copy(pointer);
  const amplitude=inside?Math.min(1.6,.43+speed*7+(down?.76:0)):0;shared.force.value=mix(shared.force.value,quiet?0:amplitude,1-Math.exp(-dt*9));if(!quiet){field.step(dt,pointer,inside,down?1:0,width/height);shared.flow.value=field.texture;}
  const i=Math.floor(t),j=Math.min(12,i+1),f=t-i;const s=spaceScene(i),next=spaceScene(j);
  view(i,j,f);
  if(galaxies.has(act)&&inside){ray.setFromCamera(pointer,camera);ray.ray.intersectPlane(pickPlane,hit);}
  for(let m=0;m<3;m++){const core=stars3[m];core.visible=(t>2.55&&t<5.8&&(act<4||worked>m*.65+.12))||t>7.2&&t<9||t>10.3&&t<12&&(act!==11||connections>m);
   if(act===3&&m===2)core.visible=false;
   energy.set(0,0,0);if(inside&&galaxies.has(act)&&!quiet){energy.copy(hit).sub(positions[m]);const d=energy.length();if(m===drag)energy.clampLength(0,1.65);else energy.multiplyScalar(-.35*Math.max(0,1-d/1.8));}
   velocities[m].addScaledVector(energy.sub(offsets[m]),dt*37).multiplyScalar(Math.exp(-dt*8));offsets[m].addScaledVector(velocities[m],dt);core.position.copy(positions[m]).add(offsets[m]);core.scale.setScalar((selected===m?1.45:1)*(1+(quiet?0:.12*Math.sin(clock*2+m))));
  }
  for(let m=0;m<2;m++){const l=lines[m],p=l.geometry.getAttribute('position');l.visible=(t>2.6&&t<5.8&&stars3[m+1].visible)||t>7.4&&t<8.95||t>10.6&&t<12&&connections>m+1;const one=stars3[m].position,two=stars3[m+1].position;for(let n=0;n<=64;n++){const x=n/64;p.setXYZ(n,mix(one.x,two.x,x),mix(one.y,two.y,x)+Math.sin(Math.PI*x)*(.37+m*.21),mix(one.z,two.z,x));}p.needsUpdate=true;}
  if(!quiet)optics.rotation.y=Math.sin(clock*.22)*.18+ease(Math.min(1,t))*.5;
  const bridge=s!==next&&f>.003&&f<.997;
  if(bridge){const tw=Math.min(small?740:1440,Math.ceil(width*(small?1:1.12)),Math.ceil((small?940:1720)*width/height));const th=Math.ceil(tw/width*height);if(a.width!==tw||a.height!==th){a.setSize(tw,th);b.setSize(tw,th);}view(i,i,0);if(cinema&&i===4){const star=stars3[choice].position;const k=ease(f);camera.position.lerp(star,.68*k);aim.lerp(star,.70*k);camera.lookAt(aim);camera.updateMatrixWorld();projection.copy(star).project(camera);center.value.set(clamp(projection.x*.5+.5,.12,.88),clamp(projection.y*.5+.5,.16,.84));}else camera.position.z-=ease(f)*1.35;camera.updateMatrixWorld();r.setRenderTarget(a);r.render(s,camera);view(j,j,0);camera.position.z+=1.2*(1-ease(f));camera.updateMatrixWorld();r.setRenderTarget(b);r.render(next,camera);r.setRenderTarget(null);lens.value=ease(f);final.uniforms.aspect.value=width/height;if(!cinema&&i===4&&j===5){view(4,4,0);projection.copy(stars3[choice].position).project(camera);center.value.set(clamp(projection.x*.5+.5,.2,.8),clamp(projection.y*.5+.5,.18,.82));}else if(i!==4||j!==5)center.value.set(small?.56:.63,.5);r.render(composite,comCam);}
  else{r.setRenderTarget(null);r.render(f>.996?next:s,camera);}
  if([4,8,11].includes(act)){if(!cinema||bridge)view(act,act,0);markers.forEach((el,m)=>{projection.copy(stars3[m].position).project(camera);el.style.setProperty('--x',`${50+projection.x*50}%`);el.style.setProperty('--y',`${50-projection.y*50}%`);});}
  last=performance.now();
 }
 return {draw,dispose,get info(){return {...r.info.render,flow:field.energy,displacement:Math.max(...offsets.map(o=>o.length())),last};}};
}
