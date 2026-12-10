import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {particleCharacter,performer,type Joint} from './character';
import {environment} from './environment';
import {direct,envelope} from './camera';
import {systems,disposeTree} from './systems';
import {flowField} from './fluid';
import {cue,studies} from './direction';
export interface World{setScroll(v:number,form?:number):void;setAgent(i:number):void;setPath(n:number):void;setVoice(level:number):void;pulse():void;start():void;dispose():void}
/** Final grade: vignette, lifted blacks and a local refraction warp from the pointer flow field. No grain. */
const Grade={uniforms:{tDiffuse:{value:null},uTime:{value:0},uVignette:{value:1},uFlow:{value:null}},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse,uFlow;uniform float uTime,uVignette;varying vec2 v;
 void main(){vec4 f=texture2D(uFlow,v);vec2 w=v-f.xy*.006*min(f.z+.2,1.);
  vec4 c=texture2D(tDiffuse,w);c.rgb+=vec3(.9,.92,1.)*f.z*.018;
  vec2 q=v-.5;float vig=1.-dot(q,q)*1.0*uVignette;c.rgb*=vig;c.rgb=max(c.rgb,vec3(.008,.008,.010));gl_FragColor=c;}`};
export async function createWorld(canvas:HTMLCanvasElement,onLoss:()=>void,onProgress:(n:number)=>void=()=>{}):Promise<World>{
 const abort=new AbortController(),signal=abort.signal,timeout=window.setTimeout(()=>abort.abort(),12000);
 let loaded=0;const total=3;const tick=<V>(x:V)=>{onProgress(++loaded/total);return x;};
 const get=(path:string)=>fetch(path,{signal}).then(r=>{if(!r.ok)throw Error(`Missing ${path}`);return r;});
 const [bytes,joints,surface]=await Promise.all([get('/models/skin.bin').then(r=>r.arrayBuffer()).then(tick),get('/models/rig.json').then(r=>r.json() as Promise<Joint[]>).then(tick),get('/models/shell.bin').then(r=>r.arrayBuffer()).then(tick)]).finally(()=>clearTimeout(timeout));
 const font='400 210px Fraunces, Georgia, serif';await document.fonts.load(font).catch(()=>{});
 if(bytes.byteLength!==3024000||joints.length!==163)throw Error('Invalid character pack');
 const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
 renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.05;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.05,140),hall=environment(),rig=performer(joints),body=particleCharacter(new Int16Array(bytes),new Int16Array(surface),rig,font),sys=systems();
 scene.background=new T.Color(0x060708);scene.fog=hall.fog;scene.add(hall.stage,body.shell,body.points,body.filaments,sys.root);
 canvas.dataset.resonator='loading';
 void sys.load(signal).then(()=>{if(!stopped)canvas.dataset.resonator='loaded';}).catch(()=>{if(!stopped)canvas.dataset.resonator='procedural';});
 canvas.dataset.practical='loading';
 void hall.loadPractical().then(({scene:lamp})=>{if(stopped){disposeTree(lamp);return;}lamp.position.y=3.13;hall.bench.add(lamp);canvas.dataset.practical='loaded';}).catch(()=>{if(!stopped)canvas.dataset.practical='procedural';});
 let env:T.Texture|undefined;
 void new HDRLoader().loadAsync('/models/studio-small-09.hdr').then(t=>{if(stopped){t.dispose();return;}env=t;t.mapping=T.EquirectangularReflectionMapping;scene.environment=t;scene.environmentIntensity=.55;}).catch(()=>{});
 const params=new URLSearchParams(location.search),quality=params.get('quality'),profiler=params.has('profile'),mobile=()=>innerWidth<=760;
 const studyParam=params.get('study'),studyNumber=Number(studyParam);
 const study=studyParam!==null&&Number.isInteger(studyNumber)&&studies[studyNumber]?studyNumber:undefined;
 const looks:Record<string,[number,number,number]>={graphite:[0,0,1],filament:[.6,1,.55],veil:[1,1,.3]};const look0=looks[params.get('look')??'']??looks.filament;
 let level=quality==='low'?0:quality==='high'?2:mobile()?0:1;
 const counts=[54000,92000,108000],dprs=[1.5,2,2],bloom=[0,1,1],frameTimes:number[]=[];
 const composer=new EffectComposer(renderer,new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4}));composer.addPass(new RenderPass(scene,camera));
 const bloomPass=new UnrealBloomPass(new T.Vector2(256,256),.22,.4,.86);composer.addPass(bloomPass);
 const grade=new ShaderPass(Grade);composer.addPass(grade);composer.addPass(new OutputPass());
 const ndc=new T.Vector2(9,9),prevNdc=new T.Vector2(),look=new T.Vector2(),ray=new T.Raycaster(),hit=new T.Vector3(20,20,20),aim=new T.Vector3(),vel=new T.Vector3(),last3=new T.Vector3(),plane=new T.Plane(),floorHit=new T.Vector3(0,0,40),screen=new T.Vector3();
 let formTarget=1,formV=1,dragging=-1,force=0,hold=0,power=0,pressed=false,active=false,target=0,v=0,charge=0,time=0,raf=0,last=0,stopped=false,started=false,streak=0,sample=0,voice=0,voiceTarget=0,sel=-1,ripple=0;
 const born=performance.now(),root=document.documentElement;
 const submitted={pointer:[] as number[],scroll:[] as number[],render:[] as number[]};
 let pointerAt:number|undefined,scrollAt:number|undefined;
 const measure=(a:number[],n:number)=>{a.push(n);if(a.length>720)a.shift();};
 function scrollInput(e:Event){if(profiler&&scrollAt===undefined)scrollAt=e.timeStamp;}
 const flow=flowField(renderer);body.u.uFlow.value=flow.texture;grade.uniforms.uFlow.value=flow.texture;
 function fit(){if(mobile()&&!quality)level=0;const w=canvas.clientWidth,h=canvas.clientHeight;const dpr=Math.min(devicePixelRatio,dprs[level]);renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);composer.setPixelRatio(dpr);composer.setSize(w,h);bloomPass.enabled=bloom[level]>0;camera.aspect=w/Math.max(1,h);body.points.geometry.setDrawRange(0,counts[level]);body.u.uPixel.value=dpr;body.u.uLetterScale.value=Math.min(1,camera.aspect*.78);canvas.dataset.particles=String(counts[level]);}
 /** Projects a world point to CSS pixels and stores it as custom properties for DOM anchoring. */
 function anchor(name:string,p:T.Vector3){screen.copy(p).project(camera);const x=(screen.x*.5+.5)*innerWidth,y=(-screen.y*.5+.5)*innerHeight;root.style.setProperty(`--${name}-x`,`${x.toFixed(1)}px`);root.style.setProperty(`--${name}-y`,`${y.toFixed(1)}px`);}
 function update(now:number){
  raf=0;if(stopped||document.hidden)return;
  const elapsed=last?now-last:0;last=now;const dt=Math.min(.05,elapsed/1000||.016);time+=dt;
  if(elapsed){frameTimes.push(elapsed);if(frameTimes.length>1200)frameTimes.shift();}
  if(!sample)sample=now;
  if(!quality&&now-sample>2500&&frameTimes.length>60){const tail=frameTimes.slice(-60);if(tail.filter(x=>x>22).length>30){if(++streak>=2&&level>0){level--;fit();streak=0;}}else streak=0;sample=now;}
  // One light damping layer only (~60 ms time constant): direct, yet no stepping on coarse wheels.
  v=T.MathUtils.damp(v,target,16,dt);if(Math.abs(v-target)<.0003)v=target;
  look.lerp(active?ndc:zero,1-Math.exp(-dt*3));
  const shot=direct(camera,v,mobile(),look);camera.updateMatrixWorld();
  // Interaction plane: through the figure's chest, facing the camera.
  camera.getWorldDirection(aim);plane.setFromNormalAndCoplanarPoint(aim.negate(),rig.chest);
  if(active){ray.setFromCamera(ndc,camera);if(ray.ray.intersectPlane(plane,aim)){hit.lerp(aim,1-Math.exp(-dt*16));}
   const fl=new T.Plane(new T.Vector3(0,1,0),0);if(ray.ray.intersectPlane(fl,aim))floorHit.copy(aim);}
  else hit.lerp(outside,1-Math.exp(-dt*5));
  vel.copy(hit).sub(last3).multiplyScalar(1/Math.max(dt,.008)*.02).clampLength(0,.25);last3.copy(hit);
  power=T.MathUtils.damp(power,0,3.6,dt);force=T.MathUtils.damp(force,power,10,dt);hold=T.MathUtils.damp(hold,pressed?1:0,7,dt);charge=T.MathUtils.damp(charge,0,1.8,dt);ripple=T.MathUtils.damp(ripple,0,1.4,dt);
  voice=T.MathUtils.damp(voice,voiceTarget,12,dt);rig.pose(v,time,look,hold,voice);
  const u=body.u;u.uTime.value=time;formV=T.MathUtils.damp(formV,formTarget,9,dt);u.uForm.value=shot.form*formV;u.uPresence.value=shot.presence*(look0[2]+(1-look0[2])*(1-T.MathUtils.smoothstep(u.uForm.value,.9,1)));u.uMorph.value=shot.morph;
  const blink=(time+.75)%4.7;
  u.uBlink.value=T.MathUtils.smoothstep(blink,4.43,4.50)*(1-T.MathUtils.smoothstep(blink,4.51,4.63));
  u.uDissolve.value=envelope(v,2.5,.6)*.55;u.uSignal.value=.18+envelope(v,2)*.9+envelope(v,4)*.5+voice*.6+charge*.4;
  u.uLook.value=look0[0];u.uFil.value=look0[1];u.uHit.value.copy(hit);u.uVel.value.copy(vel);u.uHold.value=hold;u.uForce.value=force;u.uPulse.value=charge;
  const op=T.MathUtils.smoothstep(u.uForm.value,.85,1)*shot.presence*(1-shot.morph)*(1-u.uDissolve.value*.9);
  body.filaments.visible=op>.02&&look0[1]>0;body.shell.visible=op>.04;body.shellOpacity.value=op*.97;body.shell.material.depthWrite=op>.6;
  const wings=cue(v,hall.key.color,hall.rim.color,hall.practical,study);
  u.uKeyTone.value.copy(hall.key.color);u.uRimTone.value.copy(hall.rim.color);
  hall.dress(shot.hall,time,floorHit,ripple+force*.5,shot.morph*.8,ndc,force+hold,camera.aspect,renderer.getPixelRatio(),wings,0);
  if(dragging>=0&&active){ray.setFromCamera(ndc,camera);const dp=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(aim).negate(),sys.sats[dragging].position);if(ray.ray.intersectPlane(dp,aim))sys.hold(dragging,aim);}
  sys.update(time,dt,{minds:shot.systems,agents:Math.max(envelope(v,3,1.1),envelope(v,4,.9)*.9,envelope(v,6,.7)*.5),learning:envelope(v,7,.8),voice:envelope(v,1,.9)},sel,rig.chest,active?hit:undefined,force,voice,rig.head);
  flow.step(dt,ndc,active,hold,camera.aspect);body.u.uFlow.value=flow.texture;grade.uniforms.uFlow.value=flow.texture;
  grade.uniforms.uTime.value=time%10;
  anchor('hand',rig.hand);anchor('head',rig.head);anchor('chest',rig.chest);
  sys.sats.forEach((s,i)=>anchor(`agent${i}`,s.position));
  const renderAt=profiler?performance.now():0;
  composer.render();
  if(profiler){const end=performance.now();measure(submitted.render,end-renderAt);
   if(pointerAt!==undefined){measure(submitted.pointer,Math.max(0,end-pointerAt));pointerAt=undefined;}
   if(scrollAt!==undefined){measure(submitted.scroll,Math.max(0,end-scrollAt));scrollAt=undefined;}}
  if(profiler)(window as Window&{thozhaProfile?:object}).thozhaProfile={submitted,agents:sys.sats.map(s=>s.position.toArray()),flow:flow.energy,target,quality:level,frames:frameTimes,particles:counts[level],dpr:renderer.getPixelRatio(),draws:renderer.info.render.calls,points:renderer.info.render.points,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,msSinceWorldCreated:now-born,pose:v,hold,force,hand:rig.hand.toArray(),camera:camera.position.toArray(),hit:hit.toArray()};
  raf=requestAnimationFrame(update);
 }
 const zero=new T.Vector2(),outside=new T.Vector3(20,20,20);
 function pointer(e:PointerEvent){if(profiler&&pointerAt===undefined)pointerAt=e.timeStamp;const x=e.clientX/innerWidth*2-1,y=1-e.clientY/innerHeight*2;prevNdc.copy(ndc);power=Math.max(power,active?Math.min(1,.12+Math.hypot(x-prevNdc.x,y-prevNdc.y)*5):.15);ndc.set(x,y);active=true;}
 const ui=(e:Event)=>e.target instanceof Element&&!!e.target.closest('a,button,input,iframe,.index,dialog,.panel,pre');
 function move(e:PointerEvent){if(e.pointerType==='touch'&&!pressed)return;pointer(e);}
 function down(e:PointerEvent){if(e.button!==0||ui(e))return;pressed=true;pointer(e);ripple=1;
  // Agent satellites are pickable in delegation scenes.
  if(Math.abs(v-3)<.6||Math.abs(v-4)<.6){ray.setFromCamera(ndc,camera);const s=new T.Sphere();let best=-1,dist=Infinity;sys.sats.forEach((o,i)=>{s.set(o.position,.4);const p=ray.ray.intersectSphere(s,aim);if(p&&p.distanceTo(ray.ray.origin)<dist){dist=p.distanceTo(ray.ray.origin);best=i;}});if(best>=0){sel=best;charge=1;dragging=best;canvas.dataset.drag=String(best);dispatchEvent(new CustomEvent('world-agent',{detail:best}));}}
  if(Math.abs(v-7)<.6){ray.setFromCamera(ndc,camera);const s=new T.Sphere();sys.nodes.forEach((n,i)=>{s.set(n.position,.3);if(ray.ray.intersectsSphere(s))dispatchEvent(new CustomEvent('world-node',{detail:i}));});}
 }
 function up(e:PointerEvent){pressed=false;if(dragging>=0){sys.hold(-1);dragging=-1;canvas.dataset.drag='-1';}if(e.pointerType==='touch')active=false;}
 function leave(){pressed=false;active=false;pointerAt=scrollAt=undefined;if(dragging>=0){sys.hold(-1);dragging=-1;canvas.dataset.drag='-1';}}
 function visibility(){if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0;leave();}else if(started&&!raf&&!stopped)raf=requestAnimationFrame(update);}
 const events=new AbortController(),opt={passive:true,signal:events.signal};
 addEventListener('scroll',scrollInput,opt);addEventListener('resize',fit,opt);addEventListener('pointermove',move,opt);addEventListener('pointerdown',down,opt);addEventListener('pointerup',up,opt);addEventListener('pointercancel',up,opt);addEventListener('blur',leave,opt);document.documentElement.addEventListener('pointerleave',leave,opt);document.addEventListener('visibilitychange',visibility,opt);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();dispose();onLoss();},{signal:events.signal});
 function dispose(){if(stopped)return;stopped=true;events.abort();abort.abort();cancelAnimationFrame(raf);rig.dispose();disposeTree(scene);env?.dispose();composer.dispose();flow.dispose();renderer.dispose();}
 fit();
 return {setScroll(x,f=1){formTarget=f;target=T.MathUtils.clamp(x,0,9);if(!started)formV=f;if(!started)v=target;},setAgent(i){sel=i;},setPath:sys.setPath,setVoice(x){voiceTarget=x;},pulse(){charge=1;ripple=1;},start(){if(!started){started=true;if(!document.hidden)raf=requestAnimationFrame(update);}},dispose};
}
